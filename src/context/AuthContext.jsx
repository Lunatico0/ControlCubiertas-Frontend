import { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from "react"
import { loginRequest, changePasswordRequest, meRequest } from "../api/auth"
import { effectivePermissions, KEY_PERMISSION } from "@constants/permissions"
import { setTokens, clearTokens, getAccessToken } from "../api/tokenStore"
import { resetClientCaches } from "../api/sessionCache"

const USER_KEY = "cc_user"
const AuthContext = createContext(null)

// Persistimos el user junto al token para reconstruir la sesión tras un refresh del navegador
// (los permisos se refrescan después con /me). La sesión vale solo si hay AMBOS.
// Evento que client.js dispara ante un 403 FORBIDDEN o tras refrescar el token: los permisos
// guardados pueden estar viejos.
export const PERMISSIONS_STALE_EVENT = "cc:permissions-stale"
const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => (getAccessToken() ? readStoredUser() : null))

  // Trae los permisos frescos. Si /me falla (red, 5xx) se conservan los últimos conocidos: la UI
  // solo oculta, el backend es quien decide. Un 401 USER_INACTIVE lo cierra client.js.
  const pidiendoMe = useRef(false)
  const refreshMe = useCallback(async () => {
    if (pidiendoMe.current) return
    pidiendoMe.current = true
    try {
      const fresh = await meRequest()
      if (!fresh || !Array.isArray(fresh.permissions)) return
      setUser((prev) => {
        if (!prev) return prev
        const next = { ...prev, ...fresh }
        localStorage.setItem(USER_KEY, JSON.stringify(next))
        return next
      })
    } catch {
      /* se conservan los permisos previos */
    } finally {
      pidiendoMe.current = false
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await loginRequest(email, password)
    // Antes de tocar nada: las caches a nivel módulo son del tenant anterior.
    resetClientCaches()
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken })
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    clearTokens()
    localStorage.removeItem(USER_KEY)
    // Cerrar sesión NO recarga la página (es navegación del router), así que las caches a
    // nivel módulo sobreviven. Sin esto el próximo usuario hereda los datos del anterior.
    resetClientCaches()
    setUser(null)
  }, [])

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    // El backend invalida todos los refresh tokens vivos del usuario al cambiar la contraseña
    // (incluido el de esta sesión) y devuelve el par nuevo. Sin guardarlo, el propio usuario
    // que acaba de cambiarla quedaría deslogueado al vencer su access token.
    const data = await changePasswordRequest(currentPassword, newPassword)
    setTokens({ accessToken: data?.accessToken, refreshToken: data?.refreshToken })
    setUser((prev) => {
      if (!prev) return prev
      const next = { ...prev, mustChangePassword: false }
      localStorage.setItem(USER_KEY, JSON.stringify(next))
      return next
    })
    // Si el usuario no tenía código de recuperación, el backend lo devuelve acá y es la única
    // vez que se ve: la pantalla tiene que poder mostrarlo.
    return { recoveryCode: data?.recoveryCode }
  }, [])

  const userId = user?.id ?? user?.email
  const debeCambiar = !!user?.mustChangePassword
  useEffect(() => {
    if (!userId || debeCambiar) return undefined
    refreshMe()
    const alVencer = () => refreshMe()
    window.addEventListener(PERMISSIONS_STALE_EVENT, alVencer)
    return () => window.removeEventListener(PERMISSIONS_STALE_EVENT, alVencer)
  }, [userId, debeCambiar, refreshMe])

  const permissions = useMemo(() => (user ? effectivePermissions(user) : []), [user])
  const can = useCallback((key) => permissions.includes(key), [permissions])
  const canAny = useCallback((...keys) => keys.some((k) => permissions.includes(k)), [permissions])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      permissions,
      can,
      canAny,
      // Alias de compatibilidad: ninguna pantalla nueva lo usa, se decide por permiso.
      isAdmin: permissions.includes(KEY_PERMISSION),
      refreshMe,
      mustChangePassword: !!user?.mustChangePassword,
      login,
      logout,
      changePassword,
    }),
    [user, permissions, can, canAny, refreshMe, login, logout, changePassword],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>")
  return ctx
}

export default AuthContext
