import { createAPI } from "./client"

// Cliente del control plane (auth). baseURL → ${VITE_API_URL}/api/auth
const authClient = createAPI("auth")

export const loginRequest = (email, password) =>
  authClient.post("/login", { email, password }).then((r) => r.data)

export const refreshRequest = (refreshToken) =>
  authClient.post("/refresh", { refreshToken }).then((r) => r.data)

export const changePasswordRequest = (currentPassword, newPassword) =>
  authClient.post("/change-password", { currentPassword, newPassword }).then((r) => r.data)

// Recuperación por código personal (no hay mail). recover y reset son PÚBLICOS: skipAuth evita
// mandar una sesión vieja y que un 401 dispare el refresh o el logout forzado.
export const recoverRequest = (email, recoveryCode) =>
  authClient.post("/recover", { email, recoveryCode }, { skipAuth: true }).then((r) => r.data)

export const resetPasswordRequest = (resetToken, newPassword) =>
  authClient.post("/reset-password", { resetToken, newPassword }, { skipAuth: true }).then((r) => r.data)

export const getRecoveryCodeStatus = () => authClient.get("/recovery-code").then((r) => r.data)

export const regenerateRecoveryCodeRequest = (currentPassword) =>
  authClient.post("/recovery-code", { currentPassword }).then((r) => r.data)

// Usuario fresco con sus permisos efectivos. El JWT no es la fuente de permisos: se leen de la
// base en cada request, así que el front los vuelve a pedir al abrir sesión y al refrescar.
export const meRequest = () => authClient.get("/me").then((r) => r.data?.user ?? r.data)
