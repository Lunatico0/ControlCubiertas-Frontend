import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined"
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded"
import CheckRoundedIcon from "@mui/icons-material/CheckRounded"
import BuildOutlinedIcon from "@mui/icons-material/BuildOutlined"
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded"
import LocalPrintshopOutlinedIcon from "@mui/icons-material/LocalPrintshopOutlined"
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined"
import EditOutlinedIcon from "@mui/icons-material/EditOutlined"
import { tint } from "./status"

// Action buttons de la operativa, con el estilo de Claude Design (App Operativa.dc.html):
// label + ícono + color por tipo. Un solo lugar para que cards, drawer y tabla
// compartan exactamente el mismo look. `full` = flex:1 (barra), `square` = solo ícono.
const TONES = {
  lime: { bd: "var(--bd-strong)", bg: "var(--elev)", fg: "var(--ink-lime)", hover: "var(--ink-lime)" },
  neutral: { bd: "var(--bd-strong)", bg: "var(--elev)", fg: "var(--tx)", hover: "var(--bd-hover)" },
  muted: { bd: "var(--bd-strong)", bg: "var(--elev)", fg: "var(--tx-3)", hover: "var(--bd-hover)" },
  teal: { bd: tint("var(--ink-teal)", 40), bg: tint("var(--ink-teal)", 10), fg: "var(--ink-teal)", hover: "var(--ink-teal)" },
  red: { bd: tint("var(--ink-red)", 35), bg: tint("var(--ink-red)", 8), fg: "var(--ink-red)", hover: "var(--ink-red)" },
  orange: { bd: tint("var(--ink-orange)", 40), bg: tint("var(--ink-orange)", 10), fg: "var(--ink-orange)", hover: "var(--ink-orange)" },
}

const ACTIONS = {
  assign: { label: "Asignar", Icon: LocalShippingOutlinedIcon, tone: "lime" },
  unassign: { label: "Desasignar", Icon: RemoveRoundedIcon, tone: "neutral" },
  // "Enviar a recapar" (marcar como gastada) es la transición CENTRAL del ciclo, y no existía:
  // solo estaba "Recapado listo", que aparece cuando la cubierta YA está en rol recap. El único
  // camino era corregir una entrada del historial, un rodeo que además ensucia la trazabilidad.
  sendRecap: { label: "Enviar a recapar", short: "A recapar", Icon: BuildOutlinedIcon, tone: "orange" },
  recap: { label: "Recapado listo", short: "Recapado", Icon: CheckRoundedIcon, tone: "teal" },
  discard: { label: "Descartar", Icon: DeleteOutlineRoundedIcon, tone: "red" },
  print: { label: "Imprimir recibo", short: "Imprimir", Icon: LocalPrintshopOutlinedIcon, tone: "neutral" },
  // Los VEHÍCULOS ya tenían "Editar datos"; las cubiertas no, así que un error de tipeo en el
  // alta (la serie, sobre todo) quedaba para siempre o había que descartarla y darla de alta de
  // nuevo, rompiendo el historial.
  edit: { label: "Editar datos", short: "Editar", Icon: EditOutlinedIcon, tone: "neutral" },
  view: { label: "Ver detalle", Icon: VisibilityOutlinedIcon, tone: "muted" },
}

// `size` en null (el default) usa --h-control: 40px con mouse, 44px en pantalla táctil. Estaba
// fijo en 40 y los botones de acción de las tarjetas quedaban por debajo del mínimo de área
// táctil justamente en el dispositivo donde se tocan con el dedo. Un número explícito (la tabla
// pasa 36) sigue mandando, porque ahí la fila tiene su propio alto.
export const OpActionBtn = ({ type, onClick, disabled, full, square, size = null }) => {
  const a = ACTIONS[type]
  const T = TONES[a.tone]
  const label = square ? null : (full && a.short ? a.short : a.label)
  const alto = size ?? "var(--h-control)"
  // En botones `full` (barra de la tarjeta) el padding y el gap son ADAPTATIVOS: se
  // encogen con el ancho de la card (unidad cqi, requiere container en el contenedor)
  // entre un mínimo y un máximo, para que nunca desborden. minWidth:0 + ellipsis es la
  // red de seguridad final. En botones fijos/square el padding es constante.
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={a.label}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = T.hover; if (a.tone === "muted") e.currentTarget.style.color = "var(--tx)" }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = T.bd; if (a.tone === "muted") e.currentTarget.style.color = T.fg }}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        gap: label ? (full ? "clamp(4px, 2.2cqi, 7px)" : 7) : 0,
        height: alto, width: square ? alto : undefined, flex: full ? 1 : "none",
        minWidth: full ? 0 : undefined,
        padding: label ? (full ? "0 clamp(6px, 3.6cqi, 14px)" : "0 14px") : 0,
        border: `1px solid ${T.bd}`, background: T.bg, color: T.fg, borderRadius: "var(--radius-control)",
        fontSize: 13, fontWeight: 600, fontFamily: "'IBM Plex Sans'",
        cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.55 : 1, overflow: "hidden",
      }}
    >
      <a.Icon sx={{ fontSize: square ? 17 : 16, flexShrink: 0 }} />
      {label && <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{label}</span>}
    </button>
  )
}
