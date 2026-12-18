import { useState, useEffect, useCallback } from "react"
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined"
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined"
import FileDownloadRoundedIcon from "@mui/icons-material/FileDownloadRounded"
import SearchRoundedIcon from "@mui/icons-material/SearchRounded"
import { getReceipts } from "@api/admin"
import { getCompanyCached } from "@api/company"
import { fmtKm } from "@utils/formatNumber"
import { generateReceiptHTML } from "@utils/receipt-html"
import { buildReprintData, vehiculoDeComprobante, COMPROBANTES_CSV_HEAD, comprobanteCsvRow } from "@utils/print-data"
import { formatPlate } from "@utils/plateFormat"
import { autorDeComprobante, SIN_REGISTRO } from "@utils/historialAutor"
import { useReprint } from "@hooks/useReprint"
import { useCan } from "@hooks/useCan"
import { showToast } from "@utils/toast"
import { downloadCSV } from "@utils/csv"
import Pager from "./Pager"
import { tituloPantalla } from "@utils/tokens"
import { mensajeDeError } from "@utils/apiError"
import { useBreakpoint } from "@hooks/useBreakpoint"

const COLS = "minmax(max-content,1.15fr) 0.85fr 0.75fr 1.35fr 0.9fr 0.75fr"
const LIMIT = 15
const FILTERS = [
  { label: "Todos", value: "" },
  { label: "Alta", value: "Alta" },
  { label: "Asignación", value: "Asignación" },
  { label: "Desasignación", value: "Desasignación" },
  // "Recapado" filtra los movimientos type "Estado" (un recapado es un cambio de estado).
  { label: "Recapado", value: "Estado" },
]

// Color por TIPO de movimiento (mismo criterio que el timeline del drawer: asignación y
// desasignación SIEMPRE se distinguen).
const typeColor = (t = "") => {
  if (/^correcc/i.test(t)) return "var(--ink-purple)"
  if (/^asign/i.test(t)) return "var(--ink-blue)"
  if (/^desasign/i.test(t)) return "var(--ink-orange)"
  if (/^alta/i.test(t)) return "var(--ink-lime)"
  return "var(--ink-teal)" // Estado y demás
}
const tint = (c, pct = 14) => `color-mix(in srgb, ${c} ${pct}%, transparent)`
const fmtDate = (d) => { try { return new Date(d).toLocaleDateString("es-AR") } catch { return "—" } }
// Iniciales del autor. Una entrada vieja sin autor no muestra "?": el círculo queda vacío y al
// lado dice "Sin registro".
const initialsOf = (c) => {
  const autor = autorDeComprobante(c)
  return autor === SIN_REGISTRO ? "" : autor.slice(0, 2).toUpperCase()
}

// Descripción legible del movimiento a partir de los datos del comprobante.
// En una Desasignación el vehículo es el del que se bajó la cubierta (fromVehicle).
const detalle = (c, plateSep = "") => {
  const parts = []
  const v = vehiculoDeComprobante(c)
  if (v?.mobile) parts.push(`Móvil ${v.mobile}`)
  if (v?.licensePlate) parts.push(formatPlate(v.licensePlate, plateSep))
  if (c.position) parts.push(c.position)
  if (c.km != null) parts.push(fmtKm(c.km))
  if (c.status) parts.push(c.status)
  return parts.join(" · ") || "—"
}

// item del endpoint → { entry, tire } que consume el motor de reimpresión (print-data).
const toTire = (c) => (c.cubierta ? { code: c.cubierta.code, serialNumber: c.cubierta.serialNumber, brand: c.cubierta.brand, size: c.cubierta.size, pattern: c.cubierta.pattern } : {})
const toEntry = (c) => ({
  receiptNumber: c.numero, type: c.tipo, km: c.km, kmAlta: c.kmAlta, kmBaja: c.kmBaja,
  status: c.status, orderNumber: c.orden,
  vehicle: c.vehicle || (c.fromVehicle ? null : vehiculoDeComprobante(c)),
  fromVehicle: c.fromVehicle || null, position: c.position || null,
  flag: c.flag, reason: c.reason, editedFields: c.editedFields,
  usuario: c.usuario, date: c.fecha,
})

const Comprobantes = () => {
  const can = useCan()
  // Mobile y tablet vertical (800px de pantalla con sidebar) no tienen lugar para seis columnas:
  // ahí cada fila es una tarjeta, y los textos largos pasan a otra línea en vez de cortarse con "…".
  const { isCompact: isMobile } = useBreakpoint()
  const reprint = useReprint()
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState("")
  const [type, setType] = useState("")
  const [page, setPage] = useState(1)
  const [preview, setPreview] = useState(null) // html del comprobante para el modal "Ver"
  const [plateSep, setPlateSep] = useState("") // separador de patente del tenant (solo display)

  useEffect(() => {
    let vivo = true
    getCompanyCached().then((c) => { if (vivo) setPlateSep(c?.plateSeparator || "") }).catch(() => {})
    return () => { vivo = false }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getReceipts({ q, type, page, limit: LIMIT })
      setRows(data.items || [])
      setTotal(data.total || 0)
    } catch (err) {
      showToast("error", mensajeDeError(err, "No se pudieron cargar los comprobantes"))
    } finally {
      setLoading(false)
    }
  }, [q, type, page])

  // Debounce del buscador para no pegarle al endpoint en cada tecla.
  useEffect(() => {
    const id = setTimeout(load, 250)
    return () => clearTimeout(id)
  }, [load])

  const onFilter = (v) => { setType(v); setPage(1) }
  const onSearch = (v) => { setQ(v); setPage(1) }

  const openView = async (c) => {
    try {
      const company = await getCompanyCached()
      const layoutMode = localStorage.getItem("receiptLayout") || "dynamic"
      setPreview(generateReceiptHTML(buildReprintData(toEntry(c), toTire(c)), layoutMode, company?.receiptDesign, company))
    } catch {
      showToast("error", "No se pudo generar la vista previa")
    }
  }

  const exportCSV = async () => {
    try {
      const { items } = await getReceipts({ q, type, limit: 100000 })
      const body = items.map((c) => comprobanteCsvRow(c, { plateSep }))
      downloadCSV("comprobantes.csv", COMPROBANTES_CSV_HEAD, body)
    } catch {
      showToast("error", "No se pudo exportar")
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / LIMIT))
  const desde = total === 0 ? 0 : (page - 1) * LIMIT + 1
  const hasta = Math.min(page * LIMIT, total)

  return (
    <div style={{ maxWidth: 1120 }}>
      {/* Header */}
      <div className="mb-[22px] flex flex-col items-start gap-3 sm:flex-row sm:gap-5">
        <div>
          <h1 className={tituloPantalla} style={{ color: "var(--tx)" }}>Comprobantes</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--tx-4)" }}>Histórico de comprobantes emitidos por cada movimiento de cubierta</p>
        </div>
        <button onClick={exportCSV} className="inline-flex h-[var(--h-control)] w-full items-center justify-center gap-2 rounded-[var(--r-md)] px-[17px] text-[13px] font-semibold sm:ml-auto sm:w-auto"
          style={{ background: "var(--elev)", border: "1px solid var(--bd-strong)", color: "var(--tx-2)" }}>
          <FileDownloadRoundedIcon sx={{ fontSize: 17 }} /> Exportar CSV
        </button>
      </div>

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative max-w-[340px] flex-1">
          <SearchRoundedIcon sx={{ fontSize: 17 }} style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "var(--tx-7)" }} />
          <input value={q} onChange={(e) => onSearch(e.target.value)} placeholder="Buscar N°, cubierta, patente…" aria-label="Buscar comprobante por número, cubierta o patente"
            className="h-[var(--h-field)] w-full rounded-[var(--r-md)] pl-[38px] pr-3 text-[13px] outline-none"
            style={{ background: "var(--input)", border: "1px solid var(--bd)", color: "var(--tx)" }}
            onFocus={(e) => (e.target.style.borderColor = "var(--ink-lime)")} onBlur={(e) => (e.target.style.borderColor = "var(--bd)")} />
        </div>
        <div className="flex flex-wrap gap-[7px]">
          {FILTERS.map((f) => {
            const on = type === f.value
            return (
              <button key={f.value} onClick={() => onFilter(f.value)} className="h-[var(--h-control)] flex-none rounded-[var(--r-md)] px-[14px] text-[12.5px] font-semibold"
                style={{ border: `1px solid ${on ? "var(--ink-lime)" : "var(--bd)"}`, background: on ? tint("var(--ink-lime)", 12) : "var(--elev)", color: on ? "var(--ink-lime)" : "var(--tx-4)" }}>
                {f.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-[var(--r-lg)]" style={{ background: "var(--card)", border: "1px solid var(--bd)" }}>
        {!isMobile && (
          <div className="grid gap-3 px-5 py-3 text-[12.5px] font-semibold uppercase tracking-wider" style={{ gridTemplateColumns: COLS, background: "var(--elev)", borderBottom: "1px solid var(--bd)", fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>
            <div>N° / Fecha</div><div>Tipo</div><div>Cubierta</div><div>Detalle</div><div>Usuario</div><div className="text-right">Acción</div>
          </div>
        )}

        {loading ? (
          <p className="px-5 py-8 text-sm" style={{ color: "var(--tx-5)" }}>Cargando comprobantes…</p>
        ) : rows.length === 0 ? (
          <p className="px-5 py-8 text-sm" style={{ color: "var(--tx-5)" }}>{q || type ? "No hay comprobantes que coincidan con el filtro." : "Todavía no hay comprobantes emitidos."}</p>
        ) : (
          rows.map((c) => {
            const col = typeColor(c.tipo)
            const acciones = (
              <>
                {can("receipts.reprint") && <button onClick={() => reprint.execute({ entry: toEntry(c), tire: toTire(c) })} disabled={reprint.isPrinting} title="Reimprimir" aria-label={`Reimprimir comprobante ${c.numero}`}
                  className="inline-flex h-[var(--h-control)] w-[var(--h-control)] items-center justify-center rounded-[var(--r-sm)] pointer-fine:h-[34px] pointer-fine:w-[34px]" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-3)" }}>
                  <PrintOutlinedIcon sx={{ fontSize: 15 }} />
                </button>}
                <button onClick={() => openView(c)} title="Ver" aria-label={`Ver comprobante ${c.numero}`}
                  className="inline-flex h-[var(--h-control)] w-[var(--h-control)] items-center justify-center rounded-[var(--r-sm)] pointer-fine:h-[34px] pointer-fine:w-[34px]" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-3)" }}>
                  <VisibilityOutlinedIcon sx={{ fontSize: 15 }} />
                </button>
              </>
            )
            const badgeTipo = (
              <span className="inline-flex flex-none items-center gap-[6px] rounded-full px-[10px] py-[3px] text-[12.5px] font-semibold" style={{ color: col, background: tint(col, 14) }}>
                <span className="rounded-full" style={{ width: 6, height: 6, background: col }} />{c.tipo}
              </span>
            )

            // Mobile: cada fila es una tarjeta (seis columnas no entran a 390px).
            if (isMobile) {
              return (
                <div key={c.id} className="flex flex-col gap-2.5 px-4 py-3.5" style={{ borderBottom: "1px solid var(--bd-faint)" }}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="whitespace-nowrap text-[13px] font-semibold" style={{ fontFamily: "var(--font-mono)", color: "var(--tx)" }}>{c.numero}</div>
                      <div className="text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>{fmtDate(c.fecha)}</div>
                    </div>
                    {badgeTipo}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[14px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>{c.cubierta ? `#${c.cubierta.code}` : "—"}</span>
                    <span className="min-w-0 flex-1 break-words text-[12.5px]" style={{ color: "var(--tx-3)" }}>{detalle(c, plateSep)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex flex-none items-center justify-center rounded-full text-[12.5px] font-bold" style={{ width: 24, height: 24, background: "var(--bd-strong)", color: "var(--tx-2)", fontFamily: "var(--font-display)" }}>{initialsOf(c)}</span>
                    <span className="min-w-0 flex-1 break-words text-[12.5px]" style={{ color: "var(--tx-2)" }}>{autorDeComprobante(c)}</span>
                    <div className="flex flex-none items-center gap-1.5">{acciones}</div>
                  </div>
                </div>
              )
            }

            return (
              <div key={c.id} className="grid items-center gap-3 px-5 py-[13px]" style={{ gridTemplateColumns: COLS, borderBottom: "1px solid var(--bd-faint)" }}>
                <div>
                  <div className="whitespace-nowrap text-[13px] font-semibold" style={{ fontFamily: "var(--font-mono)", color: "var(--tx)" }}>{c.numero}</div>
                  <div className="text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>{fmtDate(c.fecha)}</div>
                </div>
                <div>{badgeTipo}</div>
                <div className="font-display text-[14px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>{c.cubierta ? `#${c.cubierta.code}` : "—"}</div>
                <div className="min-w-0 break-words text-[12.5px]" style={{ color: "var(--tx-3)" }} title={detalle(c, plateSep)}>{detalle(c, plateSep)}</div>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex flex-none items-center justify-center rounded-full text-[12.5px] font-bold" style={{ width: 24, height: 24, background: "var(--bd-strong)", color: "var(--tx-2)", fontFamily: "var(--font-display)" }}>{initialsOf(c)}</span>
                  <span className="min-w-0 break-words text-[12.5px]" style={{ color: "var(--tx-2)" }}>{autorDeComprobante(c)}</span>
                </div>
                <div className="flex items-center justify-end gap-1.5">{acciones}</div>
              </div>
            )
          })
        )}

        {/* Footer / paginación */}
        {!loading && total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 px-4 py-3 sm:flex-row md:px-5 md:py-[13px]" style={{ background: "var(--elev)" }}>
            <span className="text-[12.5px]" style={{ color: "var(--tx-6)" }}>Mostrando {desde}–{hasta} de {total}</span>
            <Pager page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        )}
      </div>

      {/* Modal Ver: preview del comprobante (mismo generador que la impresión) */}
      {preview && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,.55)", backdropFilter: "blur(2px)" }} onClick={() => setPreview(null)}>
          <div className="max-h-[90dvh] w-full overflow-auto rounded-[var(--r-md)]" style={{ maxWidth: 560, background: "#fff", boxShadow: "var(--elev-3)" }} onClick={(e) => e.stopPropagation()} dangerouslySetInnerHTML={{ __html: preview }} />
        </div>
      )}
    </div>
  )
}

export default Comprobantes
