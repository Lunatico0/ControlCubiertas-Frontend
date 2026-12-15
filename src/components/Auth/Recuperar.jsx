import { useState } from "react"
import { useForm } from "react-hook-form"
import { useNavigate } from "react-router-dom"
import { useTheme } from "@context/ThemeContext"
import { recoverRequest, resetPasswordRequest } from "@api/auth"
import { mensajeDeError } from "@utils/apiError"
import BrandLogo from "@components/BrandLogo"
import Button from "@components/common/Button"
import FloatingField from "@components/common/FloatingField"
import RecoveryCodeNotice from "@components/common/RecoveryCodeNotice"

// Recuperar el acceso SIN mail: el usuario entra con su email y el código de recuperación
// personal que se le mostró al crear su contraseña. Pantalla pública (/recuperar).
//
//   1. email + código      → POST /recover        → resetToken
//   2. clave nueva x2      → POST /reset-password → recoveryCode NUEVO (el anterior queda inválido)
//   3. mostrar el código nuevo una sola vez; recién al confirmar "Ya lo guardé" va al login.
//
// Los mensajes de error son los genéricos del backend, tal cual: no distinguen "email que no
// existe" de "código incorrecto" a propósito, y la pantalla no debe agregar esa distinción.
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const Alerta = ({ children }) => (
  <div role="alert" className="mb-4 rounded-[var(--r-md)] px-4 py-3 text-[13px]" style={{ border: "1px solid color-mix(in srgb, var(--ink-red) 40%, transparent)", background: "color-mix(in srgb, var(--ink-red) 10%, transparent)", color: "var(--ink-red)" }}>
    {children}
  </div>
)

const botonSecundario = "mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center text-center text-[14px]"
const estiloSecundario = { color: "var(--tx-4)", background: "none", border: "none" }

const PasoCredenciales = ({ onToken, onVolver }) => {
  const [serverError, setServerError] = useState("")
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()

  const onSubmit = async ({ email, code }) => {
    setServerError("")
    try {
      const { resetToken } = await recoverRequest(email.trim().toLowerCase(), code.trim())
      onToken(resetToken)
    } catch (err) {
      setServerError(mensajeDeError(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <h1 className="text-[21px] font-semibold" style={{ fontFamily: "var(--font-display)", letterSpacing: "-.01em", color: "var(--tx)" }}>Recuperar acceso</h1>
      <p className="mb-[18px] mt-[7px] text-[14px]" style={{ color: "var(--tx-3)", lineHeight: 1.6 }}>
        Ingresá tu email y el código de recuperación que se te mostró al crear tu contraseña. Si no lo tenés, pedile al administrador de tu empresa que te resetee la contraseña.
      </p>

      {serverError && <Alerta>{serverError}</Alerta>}

      <div className="mb-[14px]">
        <FloatingField
          label="Email"
          type="email"
          autoComplete="username"
          required
          error={errors.email?.message}
          {...register("email", { required: "Ingresá tu email.", validate: (v) => EMAIL_RE.test(v.trim()) || "Ese email no parece válido." })}
        />
      </div>
      <div className="mb-[22px]">
        <FloatingField
          label="Código de recuperación"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          error={errors.code?.message}
          {...register("code", { required: "Ingresá tu código de recuperación." })}
        />
      </div>

      <Button type="submit" variant="lime" disabled={isSubmitting} className="min-h-[44px] w-full text-[15px]" style={{ background: "var(--brand)", color: "var(--brand-ink)", opacity: isSubmitting ? 0.6 : 1 }}>
        {isSubmitting ? "Verificando…" : "Continuar"}
      </Button>
      <button type="button" onClick={onVolver} className={botonSecundario} style={estiloSecundario}>Volver a iniciar sesión</button>
    </form>
  )
}

const PasoClaveNueva = ({ resetToken, onListo, onReiniciar }) => {
  const [serverError, setServerError] = useState("")
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm()
  const nueva = watch("newPassword")

  const onSubmit = async ({ newPassword }) => {
    setServerError("")
    try {
      const data = await resetPasswordRequest(resetToken, newPassword)
      onListo(data?.recoveryCode)
    } catch (err) {
      setServerError(mensajeDeError(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <h1 className="text-[21px] font-semibold" style={{ fontFamily: "var(--font-display)", letterSpacing: "-.01em", color: "var(--tx)" }}>Elegí una contraseña nueva</h1>
      <p className="mb-[18px] mt-[7px] text-[14px]" style={{ color: "var(--tx-3)", lineHeight: 1.6 }}>Con esta contraseña vas a entrar de ahora en más. Mínimo 6 caracteres.</p>

      {serverError && <Alerta>{serverError}</Alerta>}

      <div className="mb-[14px]">
        <FloatingField
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          required
          error={errors.newPassword?.message}
          {...register("newPassword", { required: "Ingresá una contraseña nueva", minLength: { value: 6, message: "Mínimo 6 caracteres" } })}
        />
      </div>
      <div className="mb-[22px]">
        <FloatingField
          label="Repetir contraseña"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register("confirmPassword", { required: "Repetí la contraseña", validate: (v) => v === nueva || "Las contraseñas no coinciden" })}
        />
      </div>

      <Button type="submit" variant="lime" disabled={isSubmitting} className="min-h-[44px] w-full text-[15px]" style={{ background: "var(--brand)", color: "var(--brand-ink)", opacity: isSubmitting ? 0.6 : 1 }}>
        {isSubmitting ? "Guardando…" : "Guardar contraseña"}
      </Button>
      <button type="button" onClick={onReiniciar} className={botonSecundario} style={estiloSecundario}>Empezar de nuevo</button>
    </form>
  )
}

const Recuperar = () => {
  const { isDarkMode } = useTheme()
  const navigate = useNavigate()
  const [paso, setPaso] = useState(1)
  const [resetToken, setResetToken] = useState("")
  const [codigoNuevo, setCodigoNuevo] = useState("")

  const irAlLogin = () => navigate("/login", { replace: true })

  return (
    <div data-app-theme={isDarkMode ? "dark" : "light"} className="flex h-full justify-center overflow-y-auto p-4 md:p-6" style={{ background: "var(--sidebar)", color: "var(--tx)", fontFamily: "var(--font-sans)" }}>
      <div className="my-auto w-full" style={{ maxWidth: 440 }}>
        <div className="mb-6 flex items-center justify-center">
          <BrandLogo height={38} />
        </div>

        <div className="rounded-[var(--r-lg)] p-5 md:p-8" style={{ background: "var(--card)", border: "1px solid var(--bd)", boxShadow: "var(--elev-2)" }}>
          {paso === 1 && <PasoCredenciales onToken={(t) => { setResetToken(t); setPaso(2) }} onVolver={irAlLogin} />}
          {paso === 2 && <PasoClaveNueva resetToken={resetToken} onListo={(c) => { setCodigoNuevo(c || ""); setPaso(3) }} onReiniciar={() => { setResetToken(""); setPaso(1) }} />}
          {paso === 3 && (
            codigoNuevo ? (
              <RecoveryCodeNotice code={codigoNuevo} onConfirm={irAlLogin} confirmLabel="Ir a iniciar sesión" title="Tu contraseña ya cambió. Guardá tu código nuevo" />
            ) : (
              <div>
                <h1 className="text-[21px] font-semibold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>Contraseña actualizada</h1>
                <p className="mb-5 mt-[7px] text-[14px]" style={{ color: "var(--tx-3)" }}>Ya podés iniciar sesión con tu contraseña nueva.</p>
                <Button type="button" variant="lime" onClick={irAlLogin} className="min-h-[44px] w-full text-[15px]" style={{ background: "var(--brand)", color: "var(--brand-ink)" }}>Ir a iniciar sesión</Button>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}

export default Recuperar
