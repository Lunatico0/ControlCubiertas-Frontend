import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { AxiosError } from "axios"

// Recuperación de contraseña por código personal (no hay mail). Dos cosas se prueban acá:
//
// 1. Los endpoints de @api/auth pegan donde dice el contrato del backend.
// 2. Los endpoints PÚBLICOS (recover / reset-password) no mandan Authorization aunque haya una
//    sesión vieja en el navegador, y un 4xx ahí no dispara el refresh ni el logout forzado: el
//    usuario que olvidó la clave, por definición, no tiene una sesión sana.

vi.mock("@sentry/react", () => ({ captureException: vi.fn() }))

describe("@api/auth · recuperación", () => {
  let fake
  beforeEach(() => {
    vi.resetModules()
    fake = { post: vi.fn().mockResolvedValue({ data: { ok: 1 } }), get: vi.fn().mockResolvedValue({ data: { ok: 2 } }) }
    vi.doMock("@api/client", () => ({ createAPI: () => fake }))
  })
  afterEach(() => vi.doUnmock("@api/client"))

  it("recoverRequest hace POST /recover con email y código, sin credenciales de sesión", async () => {
    const { recoverRequest } = await import("@api/auth")
    const data = await recoverRequest("a@b.com", "AAAA-BBBB-CCCC-DDDD")
    expect(fake.post).toHaveBeenCalledWith("/recover", { email: "a@b.com", recoveryCode: "AAAA-BBBB-CCCC-DDDD" }, { skipAuth: true })
    expect(data).toEqual({ ok: 1 })
  })

  it("resetPasswordRequest hace POST /reset-password con el token y la clave nueva", async () => {
    const { resetPasswordRequest } = await import("@api/auth")
    await resetPasswordRequest("tok", "nueva123")
    expect(fake.post).toHaveBeenCalledWith("/reset-password", { resetToken: "tok", newPassword: "nueva123" }, { skipAuth: true })
  })

  it("getRecoveryCodeStatus hace GET /recovery-code", async () => {
    const { getRecoveryCodeStatus } = await import("@api/auth")
    const data = await getRecoveryCodeStatus()
    expect(fake.get).toHaveBeenCalledWith("/recovery-code")
    expect(data).toEqual({ ok: 2 })
  })

  it("regenerateRecoveryCodeRequest hace POST /recovery-code con la clave actual", async () => {
    const { regenerateRecoveryCodeRequest } = await import("@api/auth")
    await regenerateRecoveryCodeRequest("actual")
    expect(fake.post).toHaveBeenCalledWith("/recovery-code", { currentPassword: "actual" })
  })
})

describe("interceptor · endpoints públicos de recuperación", () => {
  let loc
  beforeEach(() => {
    vi.resetModules()
    loc = { pathname: "/recuperar", hash: "", assign: vi.fn(), reload: vi.fn() }
    vi.stubGlobal("location", loc)
    vi.spyOn(console, "error").mockImplementation(() => {})
  })
  afterEach(() => vi.unstubAllGlobals())

  const clienteReal = async (status, data, capturar = {}) => {
    const { createAPI } = await import("@api/client")
    const client = createAPI("auth")
    client.defaults.adapter = async (config) => {
      capturar.config = config
      throw new AxiosError("Request failed", "ERR_BAD_REQUEST", config, null, { status, data, headers: {}, config })
    }
    return client
  }

  it("con skipAuth no manda Authorization aunque haya un access token guardado", async () => {
    const { setTokens } = await import("@api/tokenStore")
    setTokens({ accessToken: "viejo", refreshToken: "viejo-r" })
    const cap = {}
    const client = await clienteReal(400, { message: "Email o código de recuperación incorrectos" }, cap)

    await client.post("/recover", {}, { skipAuth: true }).catch(() => {})

    expect(cap.config.headers.Authorization).toBeUndefined()
  })

  it("sin skipAuth sigue mandando Authorization (control)", async () => {
    const { setTokens } = await import("@api/tokenStore")
    setTokens({ accessToken: "vigente", refreshToken: "r" })
    const cap = {}
    const client = await clienteReal(400, { message: "x" }, cap)

    await client.post("/change-password", {}).catch(() => {})

    expect(cap.config.headers.Authorization).toBe("Bearer vigente")
  })

  it("un 401 en /recover no intenta refrescar ni cierra la sesión", async () => {
    const { setTokens, getAccessToken } = await import("@api/tokenStore")
    setTokens({ accessToken: "a", refreshToken: "r" })
    const client = await clienteReal(401, { message: "No autorizado" })

    const err = await client.post("/recover", {}, { skipAuth: true }).catch((e) => e)

    expect(err.message).toBe("No autorizado")
    expect(loc.assign).not.toHaveBeenCalled()
    expect(getAccessToken()).toBe("a")
  })

  it("el mensaje del backend llega tal cual en un 400 y un 429", async () => {
    const c400 = await clienteReal(400, { message: "El pedido de recuperación venció o ya se usó. Empezá de nuevo." })
    const e400 = await c400.post("/reset-password", {}, { skipAuth: true }).catch((e) => e)
    expect(e400.status).toBe(400)
    expect(e400.message).toMatch(/venció o ya se usó/)

    const c429 = await clienteReal(429, { message: "Demasiados intentos. Probá más tarde." })
    const e429 = await c429.post("/recover", {}, { skipAuth: true }).catch((e) => e)
    expect(e429.status).toBe(429)
  })
})
