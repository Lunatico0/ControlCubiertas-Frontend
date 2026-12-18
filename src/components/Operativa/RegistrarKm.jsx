import { useState, useContext } from "react"
import ApiContext from "@context/apiContext"
import { useCan } from "@hooks/useCan"
import { updateVehicleKilometers } from "@api/vehicles"
import { showToast } from "@utils/toast"
import Button from "@components/common/Button"
import FloatingField from "@components/common/FloatingField"
import MonoLabel from "@components/common/MonoLabel"

// Registrar km del vehículo (Q4). Subir: cualquiera. Bajar: solo admin y con motivo. El backend
// es la autoridad (403 field kilometers / 400 field reason); acá se valida igual para no gastar
// un round-trip y para que el aviso llegue AL LADO del campo.
const RegistrarKm = ({ vehicle, onSaved }) => {
  const { utils } = useContext(ApiContext)
  const can = useCan()
  const puedeBajar = can("vehicles.kmDown")
  const actual = Number(vehicle?.kilometers ?? 0)
  const [km, setKm] = useState(String(actual))
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const nuevo = km === "" ? NaN : Number(km)
  const baja = Number.isFinite(nuevo) && nuevo < actual

  const submit = async () => {
    if (!Number.isFinite(nuevo) || nuevo < 0) { setErrors({ kilometers: "Ingresá un km válido." }); return }
    if (baja && !puedeBajar) { setErrors({ kilometers: "No tenés permiso para bajar los km." }); return }
    if (baja && !reason.trim()) { setErrors({ reason: "Indicá el motivo de la baja de km." }); return }
    setErrors({})
    setSaving(true)
    try {
      const body = baja ? { kilometers: nuevo, reason: reason.trim() } : { kilometers: nuevo }
      const actualizado = await updateVehicleKilometers(vehicle._id, body)
      utils?.replaceVehicleInList?.(actualizado)
      setReason("")
      showToast("success", `Km de ${vehicle.mobile} actualizados`)
      onSaved?.(actualizado)
    } catch (e) {
      if (e?.field === "kilometers" || e?.field === "reason") setErrors({ [e.field]: e.message })
      else showToast("error", e?.message || "No se pudieron registrar los km")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-5" aria-label="Registrar km" data-no-autofocus>
      <MonoLabel className="mb-3 text-[12.5px] tracking-[.06em]" style={{ color: "var(--tx-6)" }}>REGISTRAR KM</MonoLabel>
      <div className="flex flex-col gap-3">
        <FloatingField
          label="Kilómetros"
          type="number"
          inputMode="numeric"
          min="0"
          value={km}
          error={errors.kilometers || false}
          onChange={(e) => { setKm(e.target.value); setErrors((p) => (p.kilometers ? { ...p, kilometers: false } : p)) }}
        />
        {baja && puedeBajar && (
          <FloatingField
            label="Motivo"
            required
            value={reason}
            error={errors.reason || false}
            onChange={(e) => { setReason(e.target.value); setErrors((p) => (p.reason ? { ...p, reason: false } : p)) }}
          />
        )}
        <Button variant="lime" onClick={submit} disabled={saving} className="h-11 w-full text-[13px]" style={{ background: "var(--brand)", color: "var(--brand-ink)", opacity: saving ? 0.6 : 1 }}>
          {saving ? "Guardando…" : "Registrar km"}
        </Button>
      </div>
    </section>
  )
}

export default RegistrarKm
