import { useEffect, useState } from "react"
import { fetchVehicleHistory } from "@api/vehicles"
import { textoDeAutor } from "@utils/historialAutor"
import { fmtDate, tint } from "./status"
import MonoLabel from "@components/common/MonoLabel"

// Nombres de campo en castellano para las entradas del historial del vehículo.
const CAMPOS = {
  licensePlate: "Patente",
  mobile: "Móvil",
  brand: "Marca",
  type: "Tipo",
  kilometers: "Km",
  axles: "Ejes",
  outOfService: "Servicio",
  servicio: "Servicio",
}

const COLOR_POR_TIPO = {
  Alta: "var(--ink-teal)",
  Edición: "var(--ink-blue)",
  Ejes: "var(--ink-purple)",
  Servicio: "var(--ink-orange)",
  Km: "var(--ink-lime)",
}

const valor = (x) => {
  if (x === null || x === undefined || x === "") return "Sin dato"
  if (typeof x === "boolean") return x ? "Fuera de servicio" : "En servicio"
  if (Array.isArray(x)) return x.length ? x.map(valor).join(", ") : "Sin dato"
  if (typeof x === "object") return x.code || x.name || JSON.stringify(x)
  return String(x)
}

export const textoDeCambio = (c) => `${CAMPOS[c?.field] || c?.field || "Campo"}: ${valor(c?.antes)} → ${valor(c?.despues)}`

// Timeline del vehículo (Q5). `reloadKey` cambia cuando algo del vehículo se modificó desde el
// drawer (p. ej. registrar km) y hay que volver a pedirlo.
const HistorialVehiculo = ({ vehicleId, reloadKey = 0 }) => {
  const [estado, setEstado] = useState({ cargando: true, error: false, items: [] })

  useEffect(() => {
    let vivo = true
    fetchVehicleHistory(vehicleId)
      .then((items) => { if (vivo) setEstado({ cargando: false, error: false, items: Array.isArray(items) ? items : [] }) })
      .catch(() => { if (vivo) setEstado({ cargando: false, error: true, items: [] }) })
    return () => { vivo = false }
  }, [vehicleId, reloadKey])

  const { cargando, error, items } = estado

  return (
    <section className="mt-7" aria-label="Historial del vehículo">
      <div className="mb-3 flex items-center justify-between">
        <MonoLabel className="text-[12.5px] tracking-[.06em]" style={{ color: "var(--tx-6)" }}>HISTORIAL DEL VEHÍCULO</MonoLabel>
        {!cargando && !error && (
          <span className="rounded-full px-2.5 py-[3px] text-[12.5px] font-semibold" style={{ fontFamily: "var(--font-mono)", background: "var(--bd-soft)", color: "var(--tx-4)" }}>{items.length}</span>
        )}
      </div>
      {cargando ? (
        <p role="status" className="text-[13px]" style={{ color: "var(--tx-5)" }}>Cargando historial…</p>
      ) : error ? (
        <p role="alert" className="text-[13px]" style={{ color: "var(--ink-orange)" }}>No se pudo cargar el historial. Cerrá y volvé a abrir el vehículo para reintentar.</p>
      ) : items.length === 0 ? (
        <p className="text-[13px]" style={{ color: "var(--tx-5)" }}>Sin movimientos registrados todavía</p>
      ) : (
        <div>
          {items.map((h, i) => {
            const color = COLOR_POR_TIPO[h.type] || "var(--tx-4)"
            const last = i === items.length - 1
            return (
              <div key={h._id || i} className="flex gap-[14px]">
                <div className="flex flex-none flex-col items-center" style={{ width: 26 }}>
                  <div className="flex items-center justify-center" style={{ width: 26, height: 26, borderRadius: "50%", background: tint(color, 15) }}>
                    <span style={{ width: 9, height: 9, borderRadius: "50%", background: color }} />
                  </div>
                  {!last && <div style={{ flex: 1, width: 2, background: "var(--bd)", margin: "2px 0", minHeight: 12 }} />}
                </div>
                <div className="min-w-0 flex-1 pb-[18px]">
                  <div className="flex items-baseline justify-between gap-2.5">
                    <span className="text-[14px] font-semibold" style={{ color, fontFamily: "var(--font-display)" }}>{h.type || "Movimiento"}</span>
                    <span className="flex-none text-[12.5px]" style={{ color: "var(--tx-6)", fontFamily: "var(--font-mono)" }}>{fmtDate(h.date)}</span>
                  </div>
                  {(h.changes || []).map((c, ci) => (
                    <div key={ci} className="mt-[3px] text-[12.5px]" style={{ color: "var(--tx-4)" }}>{textoDeCambio(c)}</div>
                  ))}
                  {h.reason && <div className="mt-[3px] text-[12.5px]" style={{ color: "var(--tx-4)" }}>Motivo: {h.reason}</div>}
                  <div className="mt-[2px] text-[12.5px]" style={{ color: "var(--tx-6)" }}>{textoDeAutor(h)}</div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default HistorialVehiculo
