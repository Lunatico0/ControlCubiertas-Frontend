import { useState, useEffect, useCallback } from "react"
import { useForm } from "react-hook-form"
import { useAuth } from "@context/AuthContext"
import { getRecoveryCodeStatus, regenerateRecoveryCodeRequest } from "@api/auth"
import { mensajeDeError } from "@utils/apiError"
import { etiquetaDePermisos } from "@utils/permissions"
import { effectivePermissions } from "@constants/permissions"
import { formatDateOnly } from "@utils/date"
import { showToast } from "@utils/toast"
import { tituloPantalla } from "@utils/tokens"
import Button from "@components/common/Button"
import FloatingField from "@components/common/FloatingField"
import RecoveryCodeNotice from "@components/common/RecoveryCodeNotice"
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined"

// Pantalla Cuenta: la MISMA para el admin (dentro de /admin, ruta /admin/cuenta) y para el
// operario (dentro de la operativa, ruta /cuenta). El shell que la monta ya trae su padding en
// el panel; en la operativa no, por eso `padded`.
//
// Tres bloques: datos del usuario, cambio de contraseña y código de recuperación. El código
// sólo se ve una vez (al generarlo o al fijar la primera contraseña): mientras hay uno a la
// vista, la pantalla muestra SOLO eso, para que no se pueda pasar de largo.
const Tarjeta = ({ titulo, children, ...rest }) => (
  <section className="mb-4 rounded-[var(--r-lg)] p-4 md:p-6" style={{ background: "var(--card)", border: "1px solid var(--bd)" }} {...rest}>
    <h2 className="mb-4 text-[16px] font-semibold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>{titulo}</h2>
    {children}
  </section>
)

const Alerta = ({ children }) => (
  <div role="alert" className="mb-4 rounded-[var(--r-md)] px-4 py-3 text-[13px]" style={{ border: "1px solid color-mix(in srgb, var(--ink-red) 40%, transparent)", background: "color-mix(in srgb, var(--ink-red) 10%, transparent)", color: "var(--ink-red)" }}>
    {children}
  </div>
)

const dato = (etiqueta, valor) => (
  <div className="min-w-0">
    <dt className="text-[12.5px]" style={{ fontFamily: "var(--font-mono)", letterSpacing: ".05em", color: "var(--tx-5)" }}>{etiqueta}</dt>
    <dd className="mt-1 break-words text-[14.5px] font-medium" style={{ color: "var(--tx)" }}>{valor}</dd>
  </div>
)

// ISO → dd/mm/aaaa en zona local (por @utils/date, no con toLocaleDateString).
const fechaCorta = (iso) => {
  const [y, m, d] = formatDateOnly(iso).split("-")
  return y ? `${d}/${m}/${y}` : ""
}

const botonSecundario = "inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[var(--r-md)] px-4 text-[14px] font-semibold"
const estiloSecundario = { border: "1px solid var(--bd-strong)", background: "transparent", color: "var(--tx-2)" }
const estiloLima = { background: "var(--brand)", color: "var(--brand-ink)" }

const FormCambioClave = ({ onCodigo }) => {
  const { changePassword } = useAuth()
  const [serverError, setServerError] = useState("")
  const { register, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = useForm()
  const nueva = watch("newPassword")

  const onSubmit = async ({ currentPassword, newPassword }) => {
    setServerError("")
    try {
      const res = await changePassword(currentPassword, newPassword)
      reset()
      showToast("success", "Contraseña actualizada")
      if (res?.recoveryCode) onCodigo(res.recoveryCode)
    } catch (err) {
      setServerError(mensajeDeError(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-[440px] flex-col gap-[14px]">
      {serverError && <Alerta>{serverError}</Alerta>}
      <FloatingField
        label="Contraseña actual"
        type="password"
        autoComplete="current-password"
        required
        error={errors.currentPassword?.message}
        {...register("currentPassword", { required: "Ingresá tu contraseña actual" })}
      />
      <FloatingField
        label="Nueva contraseña"
        type="password"
        autoComplete="new-password"
        required
        error={errors.newPassword?.message}
        {...register("newPassword", { required: "Ingresá una contraseña nueva", minLength: { value: 6, message: "Mínimo 6 caracteres" } })}
      />
      <FloatingField
        label="Repetir contraseña"
        type="password"
        autoComplete="new-password"
        required
        error={errors.confirmPassword?.message}
        {...register("confirmPassword", { required: "Repetí la contraseña", validate: (v) => v === nueva || "Las contraseñas no coinciden" })}
      />
      <Button type="submit" variant="lime" disabled={isSubmitting} className="min-h-[44px] w-full text-[15px] sm:w-auto" style={{ ...estiloLima, opacity: isSubmitting ? 0.6 : 1 }}>
        {isSubmitting ? "Guardando…" : "Cambiar contraseña"}
      </Button>
    </form>
  )
}

const FormGenerarCodigo = ({ onCodigo, onCancelar }) => {
  const [serverError, setServerError] = useState("")
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()

  const onSubmit = async ({ currentPassword }) => {
    setServerError("")
    try {
      const { recoveryCode } = await regenerateRecoveryCodeRequest(currentPassword)
      onCodigo(recoveryCode)
    } catch (err) {
      setServerError(mensajeDeError(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-[440px] flex-col gap-[14px]">
      <p className="text-[13.5px]" style={{ color: "var(--tx-4)", lineHeight: 1.6 }}>
        Al generar uno nuevo, el anterior deja de servir. Confirmá con tu contraseña para ver el código nuevo.
      </p>
      {serverError && <Alerta>{serverError}</Alerta>}
      <FloatingField
        label="Confirmá con tu contraseña"
        type="password"
        autoComplete="current-password"
        required
        error={errors.currentPassword?.message}
        {...register("currentPassword", { required: "Ingresá tu contraseña" })}
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" variant="lime" disabled={isSubmitting} className="min-h-[44px] text-[15px]" style={{ ...estiloLima, opacity: isSubmitting ? 0.6 : 1 }}>
          {isSubmitting ? "Generando…" : "Generar y mostrar"}
        </Button>
        <button type="button" onClick={onCancelar} className={botonSecundario} style={estiloSecundario}>Cancelar</button>
      </div>
    </form>
  )
}

const Cuenta = ({ padded = false }) => {
  const { user } = useAuth()
  const [estado, setEstado] = useState(null) // null cargando | { hasRecoveryCode, createdAt } | "error"
  const [codigo, setCodigo] = useState("") // código a la vista (una sola vez)
  const [generando, setGenerando] = useState(false)

  const cargar = useCallback(() => {
    getRecoveryCodeStatus().then(setEstado).catch(() => setEstado("error"))
  }, [])
  useEffect(() => { cargar() }, [cargar])

  const confirmarCodigo = () => {
    setCodigo("")
    setGenerando(false)
    setEstado(null)
    cargar()
  }

  const name = user?.name || user?.email?.split("@")[0] || ""

  return (
    <div className={`mx-auto w-full max-w-[760px] text-left ${padded ? "p-4 md:p-7" : ""}`}>
      <h1 className={`${tituloPantalla} mb-5`} style={{ color: "var(--tx)" }}>Cuenta</h1>

      {codigo ? (
        <Tarjeta titulo="Tu código de recuperación" data-testid="codigo-visible">
          <RecoveryCodeNotice code={codigo} onConfirm={confirmarCodigo} confirmLabel="Listo" />
        </Tarjeta>
      ) : (
        <>
          <Tarjeta titulo="Tus datos">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {dato("NOMBRE", name)}
              {dato("EMAIL", user?.email)}
              {dato("PERMISOS", user ? etiquetaDePermisos(effectivePermissions(user)) : "")}
            </dl>
          </Tarjeta>

          <Tarjeta titulo="Cambiar contraseña">
            <FormCambioClave onCodigo={setCodigo} />
          </Tarjeta>

          <Tarjeta titulo="Código de recuperación">
            {estado === null && <p className="text-[13.5px]" style={{ color: "var(--tx-5)" }} role="status">Cargando…</p>}
            {estado === "error" && (
              <div>
                <p className="mb-3 text-[13.5px]" style={{ color: "var(--tx-3)" }}>No pudimos consultar el estado de tu código.</p>
                <button type="button" onClick={() => { setEstado(null); cargar() }} className={botonSecundario} style={estiloSecundario}>Reintentar</button>
              </div>
            )}
            {estado && estado !== "error" && (
              <div>
                {estado.hasRecoveryCode ? (
                  <div className="mb-4">
                    <p className="text-[14px] font-medium" style={{ color: "var(--tx)" }}>Tenés un código de recuperación activo.</p>
                    {estado.createdAt && <p className="mt-1 text-[13.5px]" style={{ color: "var(--tx-4)" }}>Generado el {fechaCorta(estado.createdAt)}</p>}
                    <p className="mt-2 text-[13.5px]" style={{ color: "var(--tx-4)", lineHeight: 1.6 }}>Si lo perdiste o lo viste alguien más, generá uno nuevo. El anterior deja de servir.</p>
                  </div>
                ) : (
                  <div data-testid="aviso-sin-codigo" role="status" className="mb-4 flex gap-[11px] rounded-[var(--r-md)] px-4 py-3.5" style={{ border: "1px solid color-mix(in srgb, var(--ink-orange) 45%, transparent)", background: "color-mix(in srgb, var(--ink-orange) 9%, transparent)" }}>
                    <span className="inline-flex flex-none" style={{ color: "var(--ink-orange)" }}><WarningAmberOutlinedIcon sx={{ fontSize: 19 }} /></span>
                    <div className="text-[13.5px]" style={{ color: "var(--tx-2)", lineHeight: 1.6 }}>
                      <p className="font-semibold">Todavía no tenés un código de recuperación.</p>
                      <p>Sin él, si olvidás la contraseña vas a depender de que el administrador te la resetee. Generalo ahora y guardalo.</p>
                    </div>
                  </div>
                )}
                {generando ? (
                  <FormGenerarCodigo onCodigo={setCodigo} onCancelar={() => setGenerando(false)} />
                ) : (
                  <Button type="button" variant="lime" onClick={() => setGenerando(true)} className="min-h-[44px] w-full text-[15px] sm:w-auto" style={estiloLima}>
                    Generar código nuevo
                  </Button>
                )}
              </div>
            )}
          </Tarjeta>
        </>
      )}
    </div>
  )
}

export default Cuenta
