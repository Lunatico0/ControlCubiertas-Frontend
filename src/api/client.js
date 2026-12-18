import axios from "axios"
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from "./tokenStore"
import isElectron from "@utils/isElectron"
import * as Sentry from '@sentry/react'

const BASE_URL = import.meta.env.VITE_API_URL

// Mismo nombre que escucha AuthContext (duplicado a propósito: importarlo acá sería circular).
const ES_ME = /\/me$/
const PERMISSIONS_STALE_EVENT = "cc:permissions-stale"

// Refresh compartido entre TODOS los clients (tires, vehicles, admin, auth): si varios
// requests dan 401 a la vez, se hace UN solo POST /refresh y todos esperan esa promesa.
let refreshing = null

async function refreshAccessToken() {
  const rt = getRefreshToken()
  if (!rt) throw new Error("Sin refresh token")
  // axios crudo (no createAPI) para no pasar por este interceptor ni crear import circular.
  const { data } = await axios.post(`${BASE_URL}/api/auth/refresh`, { refreshToken: rt })
  setTokens({ accessToken: data.accessToken })
  // Los permisos se leen de la base: tras refrescar pueden haber cambiado.
  window.dispatchEvent(new Event(PERMISSIONS_STALE_EVENT))
  return data.accessToken
}

const forceLogout = (message) => {
  clearTokens()
  // Mensaje opcional para mostrar en el login tras un cierre forzado (sobrevive el reload de
  // window.location vía sessionStorage; el Login lo lee y lo limpia).
  if (message) { try { sessionStorage.setItem("cc_logout_msg", message) } catch { /* sin sessionStorage: se pierde el detalle, igual cierra sesión */ } }
  // El destino depende del router, que NO es el mismo en los dos targets: la web usa
  // BrowserRouter (rutas por path) y la app instalable HashRouter, porque carga por file://
  // y ahí "/login" es una ruta del FILESYSTEM, no del router. Mandar a "/login" en Electron
  // dejaba la app en pantalla blanca sin forma de volver ante cualquier 401 no recuperable.
  if (isElectron()) {
    if (window.location.hash === "#/login") return
    window.location.hash = "#/login"
    // Cambiar el hash no recarga el documento, y el reload es parte de lo que este cierre
    // forzado necesita: resetea el estado de React y las caches a nivel módulo.
    window.location.reload()
    return
  }
  if (window.location.pathname !== "/login") window.location.assign("/login")
}

// Clave temporal sin cambiar: el backend responde 403 PASSWORD_CHANGE_REQUIRED en toda la API
// salvo el cambio de contraseña. NO es un cierre de sesión: el token de la temporal es justo
// el que autoriza el cambio, así que los tokens quedan. Mismo criterio de destino que
// forceLogout (hash en Electron, path en la web) y mismo reload, que además hace que el
// AuthContext se reconstruya. Si ya está en la pantalla del cambio no navega: los fetch de
// fondo de esa pantalla también reciben el 403, y sin el guard sería un bucle de recargas.
const goToChangePassword = () => {
  if (isElectron()) {
    if (window.location.hash === "#/cambiar-password") return
    window.location.hash = "#/cambiar-password"
    window.location.reload()
    return
  }
  if (window.location.pathname !== "/cambiar-password") window.location.assign("/cambiar-password")
}

export const createAPI = (path) => {
  const client = axios.create({
    baseURL: `${BASE_URL}/api/${path}`,
    timeout: 10000,
    headers: { "Content-Type": "application/json" },
  })

  // Request: inyecta el access token en cada llamada si hay sesión.
  client.interceptors.request.use((config) => {
    const token = getAccessToken()
    // skipAuth: endpoints públicos (recuperar / resetear contraseña). Una sesión vieja del
    // navegador no debe viajar ahí: quien olvidó la clave no tiene una sesión sana.
    if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`
    return config
  })

  client.interceptors.response.use(
    (res) => res,
    async (error) => {
      const status = error.response?.status
      const original = error.config
      const url = original?.url || ""

      // Tenant eliminado/suspendido (el backend valida el tenant en cada request). Refrescar el
      // token NO lo arregla → avisamos y cerramos sesión, sin dejar seguir navegando con datos vacíos.
      if (error.response?.data?.code === "TENANT_INACTIVE") {
        const msg = error.response.data.message || "Tu empresa ya no está disponible."
        forceLogout(msg)
        return Promise.reject(new Error(msg))
      }

      // Usuario desactivado o borrado con el token todavía vivo: igual que TENANT_INACTIVE.
      if (error.response?.data?.code === "USER_INACTIVE") {
        const msg = error.response.data.message || "Tu usuario ya no está activo."
        forceLogout(msg)
        return Promise.reject(new Error(msg))
      }

      if (error.response?.data?.code === "PASSWORD_CHANGE_REQUIRED") {
        const msg = error.response.data.message || "Tenés que cambiar tu contraseña antes de seguir."
        goToChangePassword()
        const err = new Error(msg)
        err.status = status
        err.code = "PASSWORD_CHANGE_REQUIRED"
        return Promise.reject(err)
      }

      // Access expirado → refresh transparente (una sola vez por request). No se intenta
      // para /login ni /refresh (esos 401 son credenciales o refresh inválido, no expiración).
      if (status === 401 && original && !original._retry && !original.skipAuth && !/\/(login|refresh)$/.test(url)) {
        original._retry = true
        try {
          refreshing = refreshing || refreshAccessToken().finally(() => { refreshing = null })
          const newToken = await refreshing
          original.headers.Authorization = `Bearer ${newToken}`
          return client(original) // reintenta el request original con el token nuevo
        } catch {
          forceLogout()
          return Promise.reject(new Error("Tu sesión expiró. Volvé a iniciar sesión."))
        }
      }

      // 401 sin posibilidad de refresh (o refresh ya falló) → logout, salvo el propio login.
      if (status === 401 && !original?.skipAuth && !/\/login$/.test(url)) forceLogout()

      console.error(`❌ Error en ${path} API:`, error)
      const data = error.response?.data
      const message = data?.message || error.message || "Error desconocido"
      // Re-lanzamos un Error plano (la UI consume .message), pero preservamos datos útiles:
      // `field` (qué campo marcar en rojo) y `status` (código HTTP) para el manejo en el componente.
      //
      // El `.message` que viaja acá es el CRUDO. La UI no lo muestra tal cual: pasa por
      // mensajeDeError (@utils/apiError), que sólo deja pasar los 4xx (mensajes de negocio) y
      // reemplaza el resto por un texto por status. Sin eso, un 5xx le mostraba al operario el
      // texto de axios ("Request failed with status code 500") o estructura interna de Mongo.
      const err = new Error(message)
      if (data?.field) err.field = data.field
      if (status) err.status = status
      if (data?.code) err.code = data.code
      // 403 de permiso: la UI no se rompe (el caller muestra el message), y los permisos
      // guardados están viejos, así que AuthContext vuelve a pedir /me. Sin bucle: el propio /me
      // no dispara el evento.
      if (data?.code === "FORBIDDEN" && !ES_ME.test(url)) window.dispatchEvent(new Event(PERMISSIONS_STALE_EVENT))

      // Los 5xx y los errores de red son fallas reales: van a Sentry con el detalle técnico
      // completo, que es justamente lo que NO se le muestra al operario. Los 4xx no: son
      // errores de negocio esperados y ensuciarían el proyecto.
      if (!status || status >= 500) {
        Sentry.captureException(error, {
          tags: { api: path, http_status: status || 'network' },
          extra: { url, method: original?.method, backendMessage: data?.message },
        })
      }

      return Promise.reject(err)
    },
  )

  return client
}
