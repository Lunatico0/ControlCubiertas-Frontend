import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined"
import AddOutlinedIcon from "@mui/icons-material/AddOutlined"
import Button from "@components/UI/Button"
import ViewToggle from "@components/UI/ViewToggle"
import { useBreakpoint } from "@hooks/useBreakpoint"

// Atajo de teclado según plataforma (⌘K en Mac, Ctrl+K en el resto).
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "")
const SHORTCUT_LABEL = IS_MAC ? "⌘K" : "Ctrl K"

const inputStyle = { background: "var(--card)", border: "1.5px solid var(--bd)", color: "var(--tx)" }

// Header/toolbar superior común a las pantallas operativas (Cubiertas, Vehículos).
// Encapsula lo COMÚN — contenedor sticky, título, buscador con foco lima y la zona derecha
// (acción secundaria opcional + acción primaria lima + ViewToggle opcional) — y deja lo
// específico como slots:
//   - search: { value, onChange, placeholder, showShortcut, inputRef }
//   - primaryAction: { label, shortLabel, onClick, icon, tour } → <Button variant="lime">
//   - secondaryAction: nodo opcional, va a la IZQUIERDA del primario
//   - viewToggle: { value, onChange, options, tour } → <ViewToggle>
//   - children: fila secundaria (tabs/filtros), con su propio espaciado
//
// ── CÓMO SE REACOMODA ──────────────────────────────────────────────────────────────────────
// Desktop: todo en una fila (título · buscador · acciones).
// Tablet:  igual, con el buscador más angosto y sin el chip del atajo.
// Mobile:  DOS filas — arriba título + acción; abajo el buscador a ancho completo.
//          A 390px la fila única dejaba el buscador en 60px (o sea, solo el chip "Ctrl K", que
//          además no tiene sentido sin teclado físico) y cortaba el botón primario por el borde
//          de la pantalla. El ViewToggle no se monta: la vista de tabla son siete columnas que
//          no entran, así que en el teléfono manda la vista de tarjetas.
const SEARCH_MAX = 460
const ScreenHeader = ({ title, search, primaryAction, secondaryAction, viewToggle, children }) => {
  const { value, onChange, placeholder, showShortcut = false, inputRef } = search || {}
  const { isMobile, isCompact } = useBreakpoint()

  // El atajo solo se anuncia donde existe un teclado que lo dispare.
  const conAtajo = showShortcut && !isCompact

  const buscador = search && (
    <div className={`relative ${isMobile ? "w-full" : "ml-2 flex-1"}`} style={isMobile ? undefined : { maxWidth: SEARCH_MAX }}>
      <span className="absolute left-[15px] top-1/2 -translate-y-1/2" style={{ color: "var(--tx-7)" }}>
        <SearchOutlinedIcon sx={{ fontSize: 18 }} />
      </span>
      <input
        ref={inputRef}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={placeholder || "Buscar"}
        className={`h-[var(--h-field)] w-full rounded-control pl-[42px] ${conAtajo ? "pr-[58px]" : "pr-4"} outline-none`}
        /* 16px en touch para que iOS no haga zoom al enfocar; en desktop queda en 15. */
        style={{ ...inputStyle, fontSize: isCompact ? 16 : 15 }}
        onFocus={(e) => (e.target.style.borderColor = "var(--ink-lime)")}
        onBlur={(e) => (e.target.style.borderColor = "var(--bd)")}
      />
      {conAtajo && (
        <span className="absolute right-[13px] top-1/2 -translate-y-1/2 rounded-[5px] px-[7px] py-[3px] text-[11px]" style={{ fontFamily: "'IBM Plex Mono'", color: "var(--tx-5)", border: "1px solid var(--bd-strong)" }}>
          {SHORTCUT_LABEL}
        </span>
      )}
    </div>
  )

  return (
    <div className="sticky top-0 z-5 px-4 pb-4 pt-4 md:px-7 md:pt-5" style={{ background: "var(--bg)", borderBottom: "1px solid var(--bd-faint)" }}>
      <div className="flex items-center gap-3 md:gap-4">
        <h1 className="min-w-0 flex-none text-[21px] font-bold tracking-[-.02em] md:text-[24px]" style={{ fontFamily: "'Space Grotesk'", color: "var(--tx)" }}>{title}</h1>
        {!isMobile && buscador}
        {/* En mobile el secundario NO va en esta fila: baja a una propia (más abajo). Con título +
            secundario + primario, un texto largo como "Configurar ejes (14)" empujaba al botón
            primario CONTRA EL BORDE de la pantalla y lo dejaba inalcanzable. La fila de arriba
            queda con dos elementos como máximo, así que siempre entra. */}
        <div className="ml-auto flex min-w-0 flex-none items-center gap-2 md:gap-4">
          {!isMobile && secondaryAction}
          {primaryAction && (
            <Button
              variant="lime"
              data-tour={primaryAction.tour}
              onClick={primaryAction.onClick}
              /* En mobile el botón se queda con el ícono y un label corto si el caller lo da.
                 "Alta de cubierta" a 390px partía en dos líneas y se salía de la pantalla. */
              className="h-[var(--h-field)] flex-none md:text-[14.5px]"
              aria-label={primaryAction.label}
              title={isMobile ? primaryAction.label : undefined}
            >
              {primaryAction.icon || <AddOutlinedIcon sx={{ fontSize: 18 }} />}
              <span className={isMobile && !primaryAction.shortLabel ? "sr-only" : ""}>
                {isMobile ? (primaryAction.shortLabel || primaryAction.label) : primaryAction.label}
              </span>
            </Button>
          )}
          {viewToggle && !isMobile && (
            <ViewToggle value={viewToggle.value} onChange={viewToggle.onChange} options={viewToggle.options} data-tour={viewToggle.tour} />
          )}
        </div>
      </div>
      {isMobile && buscador && <div className="mt-3">{buscador}</div>}
      {/* El secundario en mobile: fila propia, ancho completo. Es una acción con texto largo
          (un aviso accionable, no un botón de barra), así que a ancho completo se lee mejor que
          comprimida al lado del primario. */}
      {isMobile && secondaryAction && <div className="mt-3 [&>*]:w-full">{secondaryAction}</div>}
      {children}
    </div>
  )
}

export default ScreenHeader
