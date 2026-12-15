import { forwardRef, useState, useId } from "react"
import FloatingField from "@components/common/FloatingField"
import { normalizeOrderNumber, isValidOrderNumberFormat } from "@utils/orderNumber"

// Campo de N° de orden. Es un FloatingField (misma API, mismo forwardRef: compatible con el
// `{...register()}` de react-hook-form) que, al SALIR del campo, muestra debajo cómo se va a
// registrar el número: "Se registra como 2026-001001".
//
// Es la misma normalización que aplica api/tires.js antes de mandar (normalizeOrderNumber), así
// que lo que se lee acá es literalmente lo que viaja. Un valor que no se puede normalizar
// (letras, cero) no muestra nada: el backend lo rechaza con `field: "orderNumber"` y el error
// se pinta en el campo.
const OrderNumberField = forwardRef(({ onBlur, error = false, ...rest }, ref) => {
  const hintId = useId()
  const [visto, setVisto] = useState(null) // valor tal como estaba al salir del campo

  const alSalir = (e) => {
    setVisto(e.target.value)
    onBlur?.(e)
  }

  // En uso controlado, si el valor cambió después de salir, el aviso quedó viejo: se oculta
  // hasta la próxima salida.
  const viejo = rest.value !== undefined && visto != null && String(rest.value) !== visto
  const canonico = visto != null && !viejo ? normalizeOrderNumber(visto) : null
  const aviso = canonico && isValidOrderNumberFormat(canonico) ? `Se registra como ${canonico}` : ""

  return (
    <div>
      <FloatingField ref={ref} error={error} onBlur={alSalir} {...(aviso && typeof error !== "string" ? { "aria-describedby": hintId } : {})} {...rest} />
      {/* Siempre montado y con su alto reservado: si apareciera recién al salir del campo,
          empujaría los botones de abajo durante el toque y en la tablet el primer toque a
          "Confirmar" se perdía. Con un error en texto, el mensaje lo pinta FloatingField. */}
      {typeof error !== "string" && (
        <div id={hintId} aria-live="polite" className="mt-1 px-1 text-[13px]" style={{ minHeight: "1.5em", color: "var(--tx-3)", fontFamily: "var(--font-mono)" }}>
          {aviso}
        </div>
      )}
    </div>
  )
})

OrderNumberField.displayName = "OrderNumberField"

export default OrderNumberField
