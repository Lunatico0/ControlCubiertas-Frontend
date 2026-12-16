import { describe, it, expect, vi, beforeEach } from "vitest"
import { createAndroidUpdater, runPendingInstall } from "@/platform/androidUpdater"

// Actualizador de la app Android: misma forma que window.electronAPI, pero la fuente de
// versiones es la API de releases de GitHub y la descarga/instalación va por el plugin nativo.

const rel = (tag, over = {}) => ({
  tag_name: tag,
  name: `TireOps ${tag}`,
  body: `notas ${tag}`,
  draft: false,
  prerelease: false,
  published_at: "2026-12-01T10:00:00Z",
  assets: [
    { name: `TireOps-${tag}.apk`, size: 5000, browser_download_url: `https://dl/${tag}.apk` },
    { name: `TireOps-Setup-${tag}.exe`, size: 99999, browser_download_url: `https://dl/${tag}.exe` },
  ],
  ...over,
})

const sinApk = (tag) => rel(tag, { assets: [{ name: `Setup-${tag}.exe`, size: 1, browser_download_url: "x" }] })

const mkFetch = (releases) => vi.fn(async () => ({ ok: true, json: async () => releases }))

const mkNative = (over = {}) => {
  const listeners = {}
  return {
    getVersion: vi.fn(async () => ({ version: "2.5.0", versionCode: 20500 })),
    downloadApk: vi.fn(async () => ({ path: "/data/tireops.apk" })),
    installApk: vi.fn(async () => ({ started: true })),
    addListener: vi.fn(async (ev, cb) => {
      listeners[ev] = cb
      return { remove: vi.fn() }
    }),
    _emit: (ev, p) => listeners[ev]?.(p),
    ...over,
  }
}

const mkStorage = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}

let native
let storage
beforeEach(() => {
  native = mkNative()
  storage = mkStorage()
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

const make = (releases) => createAndroidUpdater({ native, fetchImpl: mkFetch(releases), storage })

describe("getVersion", () => {
  it("devuelve el string de versión del plugin", async () => {
    expect(await make([]).getVersion()).toBe("2.5.0")
  })
})

describe("listReleases", () => {
  it("filtra draft, prerelease, sin apk y versiones viejas o iguales, ordena ascendente", async () => {
    const api = make([
      rel("2.7.0"),
      rel("2.6.0"),
      rel("2.9.0", { draft: true }),
      rel("2.8.0", { prerelease: true }),
      sinApk("3.0.0"),
      rel("2.5.0"),
      rel("2.4.0"),
      rel("v2.5.1"),
    ])
    const out = await api.listReleases()
    expect(out.map((r) => r.version)).toEqual(["2.5.1", "2.6.0", "2.7.0"])
  })

  it("tiene la forma de Electron y size es el del apk", async () => {
    const out = await make([rel("2.6.0")]).listReleases()
    expect(out).toEqual([
      { version: "2.6.0", name: "TireOps 2.6.0", notes: "notas 2.6.0", date: "2026-12-01T10:00:00Z", size: 5000 },
    ])
  })

  it("si falla la red devuelve lista vacía", async () => {
    const api = createAndroidUpdater({ native, fetchImpl: vi.fn(async () => { throw new Error("offline") }), storage })
    expect(await api.listReleases()).toEqual([])
  })
})

describe("checkForUpdates", () => {
  it("emite update:available con la versión cuando hay una más nueva con apk", async () => {
    const api = make([rel("2.6.0"), sinApk("2.7.0")])
    const cb = vi.fn()
    api.onUpdateAvailable(cb)
    await api.checkForUpdates()
    expect(cb).toHaveBeenCalledWith(expect.anything(), { version: "2.6.0" })
  })

  it("emite update:not-available si la última con apk es la instalada", async () => {
    const api = make([rel("2.5.0"), sinApk("2.9.0")])
    const ok = vi.fn()
    const no = vi.fn()
    api.onUpdateAvailable(ok)
    api.onUpdateNotAvailable(no)
    await api.checkForUpdates()
    expect(ok).not.toHaveBeenCalled()
    expect(no).toHaveBeenCalled()
  })

  it("con error de red emite not-available, no error, y no tira", async () => {
    const api = createAndroidUpdater({ native, fetchImpl: vi.fn(async () => { throw new Error("offline") }), storage })
    const no = vi.fn()
    const err = vi.fn()
    api.onUpdateNotAvailable(no)
    api.onUpdateError(err)
    await expect(api.checkForUpdates()).resolves.not.toThrow()
    expect(no).toHaveBeenCalled()
    expect(err).not.toHaveBeenCalled()
    expect(console.warn).toHaveBeenCalled()
  })

  it("un HTTP no ok tampoco tira", async () => {
    const api = createAndroidUpdater({ native, fetchImpl: vi.fn(async () => ({ ok: false, status: 403 })), storage })
    const no = vi.fn()
    api.onUpdateNotAvailable(no)
    await api.checkForUpdates()
    expect(no).toHaveBeenCalled()
  })

  it("removeListener deja de avisar", async () => {
    const api = make([rel("2.6.0")])
    const cb = vi.fn()
    api.onUpdateAvailable(cb)
    api.removeListener("update:available", cb)
    await api.checkForUpdates()
    expect(cb).not.toHaveBeenCalled()
  })
})

describe("downloadUpdate", () => {
  it("baja el apk de la última versión, reenvía el progreso y emite downloaded", async () => {
    native.downloadApk = vi.fn(async () => {
      native._emit("downloadProgress", { percent: 42, transferred: 21, total: 50 })
      return { path: "/data/tireops.apk" }
    })
    const api = make([rel("2.6.0"), rel("2.7.0")])
    const prog = vi.fn()
    const done = vi.fn()
    api.onUpdateProgress(prog)
    api.onUpdateDownloaded(done)
    await api.downloadUpdate()
    expect(native.downloadApk).toHaveBeenCalledWith({ url: "https://dl/2.7.0.apk", version: "2.7.0" })
    expect(prog).toHaveBeenCalledWith(expect.anything(), { percent: 42 })
    expect(done).toHaveBeenCalledWith(expect.anything(), { version: "2.7.0" })
  })

  it("si el nativo falla emite update:error con el mensaje", async () => {
    native.downloadApk = vi.fn(async () => { throw new Error("sin espacio") })
    const api = make([rel("2.6.0")])
    const err = vi.fn()
    const done = vi.fn()
    api.onUpdateError(err)
    api.onUpdateDownloaded(done)
    await api.downloadUpdate()
    expect(err).toHaveBeenCalledWith(expect.anything(), expect.stringContaining("sin espacio"))
    expect(done).not.toHaveBeenCalled()
  })
})

describe("installUpdate", () => {
  it("llama installApk con el path descargado", async () => {
    const api = make([rel("2.6.0")])
    await api.downloadUpdate()
    await api.installUpdate()
    expect(native.installApk).toHaveBeenCalledWith({ path: "/data/tireops.apk" })
  })

  it("needsPermission emite update:error con un mensaje claro", async () => {
    native.installApk = vi.fn(async () => ({ started: false, needsPermission: true }))
    const api = make([rel("2.6.0")])
    const err = vi.fn()
    api.onUpdateError(err)
    await api.downloadUpdate()
    await api.installUpdate()
    const msg = err.mock.calls[0][1]
    expect(msg).toMatch(/Instalar apps desconocidas/)
    expect(msg).not.toMatch(/[–—]/)
  })

  it("si el usuario cancela el instalador, emite update:error (el modal sale de Instalando)", async () => {
    native.installApk = vi.fn(async () => ({ started: true, cancelled: true }))
    const api = make([rel("2.6.0")])
    const err = vi.fn()
    api.onUpdateError(err)
    await api.downloadUpdate()
    await api.installUpdate()
    expect(err).toHaveBeenCalledTimes(1)
    expect(err.mock.calls[0][1]).toMatch(/cancel/i)
  })

  it("si la instalación falla, emite update:error", async () => {
    native.installApk = vi.fn(async () => ({ started: true, failed: true }))
    const api = make([rel("2.6.0")])
    const err = vi.fn()
    api.onUpdateError(err)
    await api.downloadUpdate()
    await api.installUpdate()
    expect(err).toHaveBeenCalledTimes(1)
    expect(err.mock.calls[0][1]).toMatch(/no se pudo instalar/i)
  })
})

describe("instalar en el próximo inicio", () => {
  it("installOnNextLaunch guarda versión y path", async () => {
    const api = make([rel("2.6.0")])
    await api.downloadUpdate()
    await api.installOnNextLaunch()
    expect(JSON.parse(storage.getItem("tireops_apk_pending"))).toEqual({ version: "2.6.0", path: "/data/tireops.apk" })
  })

  it("al arrancar instala si la pendiente es más nueva", async () => {
    storage.setItem("tireops_apk_pending", JSON.stringify({ version: "2.6.0", path: "/p.apk" }))
    await runPendingInstall({ native, storage })
    expect(native.installApk).toHaveBeenCalledWith({ path: "/p.apk" })
  })

  it("al arrancar borra la pendiente si no es más nueva y no instala", async () => {
    storage.setItem("tireops_apk_pending", JSON.stringify({ version: "2.5.0", path: "/p.apk" }))
    await runPendingInstall({ native, storage })
    expect(native.installApk).not.toHaveBeenCalled()
    expect(storage.getItem("tireops_apk_pending")).toBeNull()
  })

  it("nunca tira si el storage falla", async () => {
    const boom = () => { throw new Error("x") }
    const roto = { getItem: boom, setItem: boom, removeItem: boom }
    await expect(runPendingInstall({ native, storage: roto })).resolves.not.toThrow()
    const api = createAndroidUpdater({ native, fetchImpl: mkFetch([rel("2.6.0")]), storage: roto })
    await api.downloadUpdate()
    await expect(api.installOnNextLaunch()).resolves.not.toThrow()
  })
})
