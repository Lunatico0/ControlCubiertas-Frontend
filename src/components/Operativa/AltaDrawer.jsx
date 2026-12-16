import { useState, useContext, useRef } from "react"
import ApiContext from "@context/apiContext"
import { fmtKm } from "@utils/formatNumber"
import { showToast } from "@utils/toast"
import { buildCreateTirePrintData } from "@utils/print-data"
import usePrint from "@hooks/usePrint"
import { todayLocal, dateOnlyToLocalNoon } from "@utils/date"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import Button from "@components/common/Button"
import Drawer from "@components/common/Drawer"
import FloatingField from "@components/common/FloatingField"
import OrderNumberField from "@components/common/OrderNumberField"
import { normalizarTexto, sugerenciasDe } from "@utils/catalogoLibre"
import { mensajeDeAccion, esErrorSinRespuesta } from "@utils/apiError"

// Drawer de alta de cubierta nueva. Crea en depósito (status "Nueva"); la asignación
// a vehículo es una acción aparte. Reutiliza tires.create (refresca la lista sola).
// Espejo de KM_MAX en el backend (validators/tire.validator.js). Por encima de esto el número
// dejó de ser un dato y pasó a ser un dedazo. El backend igual lo rechaza; esto es para que el
// operario lo vea marcado en rojo en vez de comerse un error después de mandar el formulario.
const KM_MAX = 1_500_000

// Campos del formulario a los que puede apuntar el `field` de un 400/409 del backend.
const CAMPOS_DEL_FORM = ["code", "serialNumber", "brand", "size", "pattern", "kilometers", "createdAt", "orderNumber"]


const AltaDrawer = ({ onClose, onCreated }) => {
  const { tires, data, utils } = useContext(ApiContext)
  const { print } = usePrint()
  const initialStatus = data?.initialStatus || "Nueva" // estado de alta configurable del tenant
  const [form, setForm] = useState({
    code: data?.suggestedCode || "",
    serialNumber: "",
    brand: "",
    size: "",
    pattern: "",
    kilometers: "",
    createdAt: todayLocal(),
    orderNumber: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const serieRef = useRef(null)
  const [errors, setErrors] = useState({})
  // Al editar un campo se limpia su marca de error (border rojo).
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    setErrors((p) => (p[k] ? { ...p, [k]: false } : p))
  }

  // t137: marca, rodado y dibujo eran texto libre puro y el catálogo se llenaba de variantes
  // del mismo valor ("michelin" y "Michelin" como dos marcas en el filtro). Dos medidas que
  // se complementan: el <datalist> con lo YA cargado en el tenant (elegir en vez de tipear)
  // y la normalización al salir del campo (trim + capitalización), que absorbe lo tipeado.
  const catalogo = data?.tires || []
  const sugerencias = {
    brand: sugerenciasDe(catalogo, "brand"),
    size: sugerenciasDe(catalogo, "size"),
    pattern: sugerenciasDe(catalogo, "pattern"),
  }
  const normalizarAlSalir = (k) => () => setForm((f) => ({ ...f, [k]: normalizarTexto(f[k]) }))

  const submit = async (cargarOtra = false) => {
    // Validación por campo: en vez de un toast genérico, marcamos en rojo los faltantes.
    const e = {}
    if (!String(form.code ?? "").trim()) e.code = true
    if (!form.serialNumber?.trim()) e.serialNumber = true
    if (!form.brand?.trim()) e.brand = true
    if (!form.size?.trim()) e.size = true
    if (!form.pattern?.trim()) e.pattern = true
    if (!form.createdAt) e.createdAt = true
    if (!form.orderNumber?.trim()) e.orderNumber = true
    if (Object.keys(e).length) { setErrors(e); showToast("warning", "Completá los campos obligatorios"); return }

    // Reglas de valor. Van aparte de las de "campo vacío" porque el mensaje tiene que decir QUÉ
    // está mal: un km negativo se imprimía tal cual en el comprobante y arrastraba a todos los
    // cálculos de rendimiento.
    const km = Number(form.kilometers || 0)
    if (!Number.isFinite(km) || km < 0) { setErrors({ kilometers: true }); showToast("warning", "El kilometraje no puede ser negativo"); return }
    if (km > KM_MAX) { setErrors({ kilometers: true }); showToast("warning", `El kilometraje no puede superar los ${fmtKm(KM_MAX)}`); return }
    if (form.createdAt > todayLocal()) { setErrors({ createdAt: true }); showToast("warning", "La fecha de alta no puede ser futura"); return }

    setErrors({})
    setSubmitting(true)
    try {
      // Bug 2: el día suelto se ancla a mediodía LOCAL (ver @utils/date) para que no se
      // corra al serializar a UTC.
      const createdAt = dateOnlyToLocalNoon(form.createdAt) || dateOnlyToLocalNoon(todayLocal())
      // El N° de comprobante lo reserva el BACKEND dentro del alta y vuelve en la respuesta.
      // Pedirlo antes quemaba el número cuando el alta se rechazaba (código duplicado, estado
      // inválido), y dejaba huecos inexplicables en el correlativo.
      const created = await tires.create({
        status: initialStatus,
        code: Number(form.code), // el input es editable (string) pero el code se guarda como Number
        serialNumber: form.serialNumber,
        brand: normalizarTexto(form.brand),
        size: normalizarTexto(form.size),
        pattern: normalizarTexto(form.pattern),
        kilometers: Number(form.kilometers) || 0,
        createdAt,
        orderNumber: form.orderNumber,
        vehicle: null,
      })
      const receipt = created?.receiptNumber || "0000-00000000"
      // Imprimir el comprobante de alta (mismo layout unificado que el resto de las acciones).
      try {
        const printData = buildCreateTirePrintData({
          code: form.code || created?.code || created?.tire?.code || "",
          serialNumber: form.serialNumber,
          brand: normalizarTexto(form.brand),
          size: normalizarTexto(form.size),
          pattern: normalizarTexto(form.pattern),
          kilometers: Number(form.kilometers) || 0,
          status: initialStatus,
          orderNumber: form.orderNumber,
          vehicle: null,
        }, receipt)
        await print(printData)
      } catch (printErr) {
        console.error("Error al imprimir el comprobante de alta:", printErr)
        showToast("warning", "La cubierta se creó, pero hubo un problema al imprimir el comprobante")
      }
      onCreated?.()
      if (cargarOtra) {
        // Q6: el drawer sigue abierto para cargar la siguiente del mismo lote. Se conserva lo
        // que se repite (marca, rodado, dibujo, km, fecha, orden); la serie se limpia y el
        // código pasa al siguiente. `suggestedCode` del contexto puede estar viejo (la lista
        // todavía no se refrescó), por eso se toma el mayor.
        const siguiente = Math.max(Number(form.code) + 1, Number(data?.suggestedCode) || 0)
        setForm((f) => ({ ...f, serialNumber: "", code: String(siguiente) }))
        setErrors({})
        showToast("success", `Cubierta ${form.code} cargada. Podés cargar la siguiente.`)
        serieRef.current?.focus()
      } else {
        showToast("success", "Cubierta creada con éxito")
        onClose()
      }
    } catch (e) {
      // Un 400/409 con `field` se pinta en el campo del formulario, no en un toast que se va.
      if (e?.field && CAMPOS_DEL_FORM.includes(e.field) && e.message) {
        setErrors({ [e.field]: e.message })
      } else {
        showToast("error", mensajeDeAccion(e, "No se pudo dar de alta"))
      }
      // S5: sin status HTTP no sabemos si el servidor llegó a crearla; se refresca la lista.
      if (esErrorSinRespuesta(e)) utils?.triggerGlobalRefresh?.()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer onClose={onClose} onSubmit={() => !submitting && submit()}>
        <div className="flex items-center justify-between gap-3 p-5" style={{ borderBottom: "1px solid var(--bd-soft)" }}>
          <h2 className="text-[20px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>Nueva cubierta</h2>
          <button onClick={onClose} className="rounded-[var(--r-sm)] p-2 pointer-coarse:p-3" style={{ color: "var(--tx-5)" }} title="Cerrar">
            <CloseRoundedIcon sx={{ fontSize: 20 }} />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5">
          <div className="flex flex-col gap-3.5">
            <div className="grid grid-cols-2 gap-3">
              {/* Código interno: se SUGIERE el siguiente del tenant (último + 1) pero es EDITABLE.
                  El code va termofundido en el caucho de la cubierta (inmutable físicamente); al
                  reingresar/dar de alta una cubierta que ya tiene su código grabado, hay que poder
                  tipear ESE código, no el sugerido. */}
              <FloatingField label="Código interno" type="number" min="1" required error={errors.code} value={form.code} onChange={set("code")} />
              <FloatingField ref={serieRef} label="N° de serie" required error={errors.serialNumber} value={form.serialNumber} onChange={set("serialNumber")} />
            </div>
            <FloatingField label="Marca" required error={errors.brand} value={form.brand} onChange={set("brand")} onBlur={normalizarAlSalir("brand")} suggestions={sugerencias.brand} />
            <div className="grid grid-cols-2 gap-3">
              <FloatingField label="Rodado" required error={errors.size} value={form.size} onChange={set("size")} onBlur={normalizarAlSalir("size")} suggestions={sugerencias.size} />
              <FloatingField label="Dibujo" required error={errors.pattern} value={form.pattern} onChange={set("pattern")} onBlur={normalizarAlSalir("pattern")} suggestions={sugerencias.pattern} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FloatingField label="Kilómetros" type="number" min="0" max={KM_MAX} error={errors.kilometers} value={form.kilometers} onChange={set("kilometers")} />
              <FloatingField label="Fecha de alta" type="date" required max={todayLocal()} error={errors.createdAt} value={form.createdAt} onChange={set("createdAt")} />
            </div>
            <OrderNumberField label="N° de orden" required error={errors.orderNumber} value={form.orderNumber} onChange={set("orderNumber")} />
          </div>

          <div className="mt-5 flex gap-3">
            <button onClick={onClose} className="h-[var(--h-control)] flex-1 rounded-[var(--r-md)] text-[13px] font-semibold" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-2)" }}>Cancelar</button>
            <Button variant="lime" onClick={() => submit()} disabled={submitting} className="flex-1 text-[13px]" style={{ background: "var(--brand)", color: "var(--brand-ink)", opacity: submitting ? 0.6 : 1 }}>
              {submitting ? "Creando…" : "Crear cubierta"}
            </Button>
          </div>
          {/* Q6: crea y deja el formulario abierto para cargar otra del mismo lote. */}
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={submitting}
            className="mt-3 h-[var(--h-control)] w-full rounded-[var(--r-md)] text-[13px] font-semibold"
            style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--ink-lime)", opacity: submitting ? 0.6 : 1 }}
          >
            Guardar y cargar otra
          </button>
        </div>
    </Drawer>
  )
}

export default AltaDrawer
