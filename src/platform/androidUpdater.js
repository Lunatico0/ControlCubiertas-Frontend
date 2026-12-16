import { TireOpsNative } from "@/platform/tireopsNative"

// Actualizador de la app Android. Devuelve la MISMA forma que window.electronAPI para que
// useUpdater y el modal se reusen tal cual. Las versiones salen de los releases de GitHub
// (los que traen un .apk) y la descarga/instalación las hace el plugin nativo.

const RELEASES_URL = "https://api.github.com/repos/Lunatico0/controlCubiertas/releases?per_page=30"
const PENDING_KEY = "tireops_apk_pending"

const MSG_PERMISO = "Habilitá 'Instalar apps desconocidas' para TireOps y tocá Instalar de nuevo"

// Mismo criterio de versiones que desktop/main.js (cmpVer): tolera tags con o sin "v".
const semverParts = (t) => {
  const m = String(t || "").match(/(\d+)\.(\d+)\.(\d+)/)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}
const cmpVer = (a, b) => {
  const A = semverParts(a) || [0, 0, 0]
  const B = semverParts(b) || [0, 0, 0]
  for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return A[i] - B[i]
  return 0
}

const getStorage = () => {
  try {
    return localStorage
  } catch {
    return null
  }
}

// Releases publicados (no draft, no prerelease, con tag semver) que traen un APK, ascendente.
// Un release sólo de escritorio no cuenta como update en Android.
const fetchApkReleases = async (fetchImpl) => {
  const res = await fetchImpl(RELEASES_URL, { headers: { Accept: "application/vnd.github+json" } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  return (Array.isArray(data) ? data : [])
    .filter((r) => !r.draft && !r.prerelease && semverParts(r.tag_name || r.name))
    .map((r) => {
      const apk = (r.assets || []).find((a) => /\.apk$/i.test(a.name || ""))
      return { r, apk }
    })
    .filter(({ apk }) => !!apk)
    .map(({ r, apk }) => ({
      version: semverParts(r.tag_name || r.name).join("."),
      name: r.name || r.tag_name,
      notes: r.body || "",
      date: r.published_at,
      size: apk.size || 0,
      url: apk.browser_download_url,
    }))
    .sort((a, b) => cmpVer(a.version, b.version))
}

const versionInstalada = async (native) => {
  const v = await native.getVersion()
  return v?.version || "0.0.0"
}

// Al arrancar: si quedó una instalación diferida y es más nueva que la instalada, la lanza;
// si no (ya se actualizó por otro lado), la borra. Nunca tira.
export const runPendingInstall = async ({ native = TireOpsNative, storage = getStorage() } = {}) => {
  try {
    const raw = storage?.getItem(PENDING_KEY)
    if (!raw) return
    const pending = JSON.parse(raw)
    const actual = await versionInstalada(native)
    if (pending?.path && cmpVer(pending.version, actual) > 0) {
      await native.installApk({ path: pending.path })
    } else {
      storage.removeItem(PENDING_KEY)
    }
  } catch (err) {
    console.warn("[Updater] instalación pendiente falló:", err?.message || err)
  }
}

export const createAndroidUpdater = ({ native = TireOpsNative, fetchImpl = (...a) => fetch(...a), storage = getStorage() } = {}) => {
  const listeners = {}
  const on = (ch) => (cb) => {
    ;(listeners[ch] ||= new Set()).add(cb)
  }
  // Como en Electron: el callback recibe (evento falso, payload).
  const emit = (ch, payload) => listeners[ch]?.forEach((cb) => cb({}, payload))

  let descargado = null // { version, path } del último APK bajado

  const getVersion = () => versionInstalada(native)

  const checkForUpdates = async () => {
    try {
      const [actual, rels] = await Promise.all([versionInstalada(native), fetchApkReleases(fetchImpl)])
      const ultima = rels[rels.length - 1]
      if (ultima && cmpVer(ultima.version, actual) > 0) emit("update:available", { version: ultima.version })
      else emit("update:not-available")
    } catch (err) {
      // El chequeo de fondo corre al abrir: sin internet no puede tirar un toast de error.
      console.warn("[Updater] chequeo falló:", err?.message || err)
      emit("update:not-available")
    }
  }

  const listReleases = async () => {
    try {
      const [actual, rels] = await Promise.all([versionInstalada(native), fetchApkReleases(fetchImpl)])
      return rels
        .filter((r) => cmpVer(r.version, actual) > 0)
        .map(({ version, name, notes, date, size }) => ({ version, name, notes, date, size }))
    } catch (err) {
      console.warn("[Updater] listReleases falló:", err?.message || err)
      return []
    }
  }

  const downloadUpdate = async () => {
    let handle
    try {
      const rels = await fetchApkReleases(fetchImpl)
      const ultima = rels[rels.length - 1]
      if (!ultima) throw new Error("No hay una versión para descargar")
      handle = await native.addListener("downloadProgress", (p) => emit("update:progress", { percent: p?.percent ?? 0 }))
      const { path } = await native.downloadApk({ url: ultima.url, version: ultima.version })
      descargado = { version: ultima.version, path }
      emit("update:downloaded", { version: ultima.version })
    } catch (err) {
      emit("update:error", err?.message || "Error desconocido")
    } finally {
      try {
        await handle?.remove()
      } catch {
        // El listener ya no existe: nada que limpiar.
      }
    }
  }

  const installUpdate = async () => {
    try {
      if (!descargado) throw new Error("Todavía no se descargó la actualización")
      const res = await native.installApk({ path: descargado.path })
      if (res?.needsPermission) emit("update:error", MSG_PERMISO)
      // Si sale bien, Android reemplaza la app y esto no vuelve. Si vuelve, no se instaló.
      else if (res?.cancelled) emit("update:error", "La instalación se canceló")
      else if (res?.failed) emit("update:error", "No se pudo instalar la actualización")
    } catch (err) {
      emit("update:error", err?.message || "Error desconocido")
    }
  }

  const installOnNextLaunch = async () => {
    try {
      if (descargado) storage?.setItem(PENDING_KEY, JSON.stringify(descargado))
    } catch (err) {
      console.warn("[Updater] no se pudo guardar la instalación pendiente:", err?.message || err)
    }
  }

  const removeListener = (ch, cb) => listeners[ch]?.delete(cb)

  return {
    getVersion,
    checkForUpdates,
    listReleases,
    downloadUpdate,
    installUpdate,
    installOnNextLaunch,
    onUpdateAvailable: on("update:available"),
    onUpdateNotAvailable: on("update:not-available"),
    onUpdateProgress: on("update:progress"),
    onUpdateDownloaded: on("update:downloaded"),
    onUpdateError: on("update:error"),
    removeListener,
  }
}

let singleton = null
export const getAndroidUpdater = () => {
  if (!singleton) {
    singleton = createAndroidUpdater()
    runPendingInstall()
  }
  return singleton
}
