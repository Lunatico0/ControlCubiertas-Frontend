import { useState } from "react"
import { showToast } from "@utils/toast"
import Button from "@components/common/Button"
import KeyOutlinedIcon from "@mui/icons-material/KeyOutlined"
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined"

// Muestra un código de recuperación UNA sola vez. Lo usan /recuperar, el primer ingreso
// (ChangePassword) y la pantalla Cuenta.
//
// Es la única forma de recuperar la cuenta sin ayuda (no hay mail), y el backend no guarda el
// código en claro: si se pierde, no hay cómo volver a verlo. Por eso no se puede seguir hasta
// marcar "Ya lo guardé", y el padre lo descarta apenas se confirma.
//
// Props:
//   code         — el código (XXXX-XXXX-XXXX-XXXX).
//   onConfirm    — se llama al confirmar con el botón (que recién entonces se habilita).
//   confirmLabel — texto del botón de seguir.
//   title        — título del bloque.
const copiarAlPortapapeles = async (texto) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(texto)
    return
  }
  // Fallback para contextos sin Clipboard API (http, WebViews viejas).
  const ta = document.createElement("textarea")
  ta.value = texto
  ta.setAttribute("readonly", "")
  ta.style.position = "fixed"
  ta.style.opacity = "0"
  document.body.appendChild(ta)
  ta.select()
  const ok = document.execCommand?.("copy")
  document.body.removeChild(ta)
  if (!ok) throw new Error("No se pudo copiar")
}

const RecoveryCodeNotice = ({ code, onConfirm, confirmLabel = "Continuar", title = "Guardá tu código de recuperación" }) => {
  const [guardado, setGuardado] = useState(false)

  const copiar = async () => {
    try {
      await copiarAlPortapapeles(code)
      showToast("success", "Código copiado")
    } catch {
      showToast("error", "No pudimos copiarlo. Anotalo a mano.")
    }
  }

  return (
    <div>
      <div className="mb-[15px] inline-flex items-center gap-[7px] rounded-[var(--r-sm)] px-2.5 py-1 text-[12.5px] font-semibold" style={{ fontFamily: "var(--font-mono)", letterSpacing: ".05em", color: "var(--ink-lime)", background: "color-mix(in srgb, var(--ink-lime) 12%, transparent)" }}>
        <KeyOutlinedIcon sx={{ fontSize: 14 }} /> CÓDIGO DE RECUPERACIÓN
      </div>
      <h2 className="text-[19px] font-semibold" style={{ fontFamily: "var(--font-display)", letterSpacing: "-.01em", color: "var(--tx)" }}>{title}</h2>
      <p className="mb-4 mt-[7px] text-[14px]" style={{ color: "var(--tx-3)", lineHeight: 1.6 }}>
        Este código se muestra <b style={{ color: "var(--tx)" }}>una sola vez</b>. Anotalo en papel o guardalo en un lugar seguro: es la única forma de recuperar tu cuenta sin ayuda si olvidás la contraseña.
      </p>

      <div className="mb-3 rounded-[var(--r-md)] px-4 py-4 text-center" style={{ border: "1px dashed var(--ink-lime)", background: "var(--input)" }}>
        <span className="select-all break-all text-[20px] font-bold tracking-[.08em]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx)" }}>{code}</span>
      </div>

      <button
        type="button"
        onClick={copiar}
        className="mb-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--r-md)] px-4 text-[14px] font-semibold"
        style={{ border: "1px solid var(--bd-strong)", background: "transparent", color: "var(--tx-2)" }}
      >
        <ContentCopyOutlinedIcon sx={{ fontSize: 17 }} /> Copiar código
      </button>

      <label className="mb-4 flex min-h-[44px] cursor-pointer items-center gap-3 text-[14px]" style={{ color: "var(--tx-2)" }}>
        <input
          type="checkbox"
          checked={guardado}
          onChange={(e) => setGuardado(e.target.checked)}
          className="h-5 w-5 flex-none cursor-pointer"
          style={{ accentColor: "var(--brand)" }}
        />
        Ya lo guardé
      </label>

      <Button
        type="button"
        variant="lime"
        disabled={!guardado}
        onClick={onConfirm}
        className="min-h-[44px] w-full text-[15px]"
        style={{ background: "var(--brand)", color: "var(--brand-ink)" }}
      >
        {confirmLabel}
      </Button>
    </div>
  )
}

export default RecoveryCodeNotice
