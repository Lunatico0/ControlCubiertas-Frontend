import SearchRoundedIcon from "@mui/icons-material/SearchRounded"
import AddRoundedIcon from "@mui/icons-material/AddRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import Button from "@components/common/Button"
import ViewToggle from "@components/common/ViewToggle"
import { useBreakpoint } from "@hooks/useBreakpoint"

// Atajo de teclado según plataforma (⌘K en Mac/iOS, Ctrl+K en el resto).
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "")
const SHORTCUT_LABEL = IS_MAC ? "⌘K" : "Ctrl K"

const inputStyle = { background: "var(--card)", border: "1.5px solid var(--bd)", color: "var(--tx)" }

// Header/toolbar superior común a las pantallas operativas (Cubiertas, Vehículos).
// Encapsula lo COMÚN (contenedor sticky, título, buscador con foco lima y la zona
// derecha: acción secundaria opcional + acción primaria lima + ViewToggle opcional)
// y deja lo específico como slots:
//   - search: { value, onChange, placeholder, showShortcut, inputRef, onClear }
//   - primaryAction: { label, shortLabel, onClick, icon, tour } → <Button variant="lime"> (AddRounded por default)
//   - secondaryAction: nodo opcional, va a la IZQUIERDA del primario
//   - viewToggle: { value, onChange, options, tour } → <ViewToggle> (en la fila 1, junto al primario)
//   - children: fila secundaria (tabs/filtros de Cubiertas, chips de Vehículos), con su propio espaciado
// El ancho del buscador (SEARCH_MAX) es FIJO para que el header se vea idéntico en todas las pantallas.
//
// ── CÓMO SE REACOMODA ──────────────────────────────────────────────────────────────────────
// Desktop/tablet: todo en una fila (título, conteo, buscador, acciones); el atajo solo desde lg.
// Mobile: DOS filas. Arriba título + acción primaria; abajo el buscador a ancho completo y, si hay,
//   el secundario en su propia fila. A 390px la fila única dejaba el buscador en 60px y cortaba el
//   botón primario contra el borde. El ViewToggle no se monta: la tabla (siete columnas) no entra,
//   así que en el teléfono manda la vista de tarjetas.
// `count` (t152): el conteo de resultados vivía SOLO adentro del panel de Filtros. Con el
// panel cerrado, buscando un código, no había ningún número que dijera cuántas quedaron.
// `onClear` (t148): la x del input, para no tener que borrar a mano lo tipeado.
const SEARCH_MAX = 460
const ScreenHeader = ({ title, count, search, primaryAction, secondaryAction, viewToggle, children }) => {
  const { value, onChange, placeholder, showShortcut = false, inputRef, onClear } = search || {}
  const { isMobile, isTablet, isCompact } = useBreakpoint()
  // En tablet vertical (768-1023) la fila no alcanza para título, buscador y acciones: el buscador baja.
  const buscadorAbajo = isMobile || isTablet

  const buscador = search && (
    <div className={`relative ${buscadorAbajo ? "w-full" : "ml-2 flex-1"}`} style={buscadorAbajo ? undefined : { maxWidth: SEARCH_MAX }}>
      <span className="absolute left-[15px] top-1/2 -translate-y-1/2" style={{ color: "var(--tx-7)" }}>
        <SearchRoundedIcon sx={{ fontSize: 18 }} />
      </span>
      <input
        ref={inputRef}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={placeholder || "Buscar"}
        className={`h-[var(--h-field)] w-full rounded-[var(--r-md)] pl-[42px] ${showShortcut ? "pr-4 lg:pr-[58px]" : "pr-4"} outline-none`}
        /* 16px en touch para que iOS no haga zoom al enfocar; en desktop queda en 14.5. */
        style={{ ...inputStyle, fontSize: isCompact ? 16 : 14.5 }}
        onFocus={(e) => (e.target.style.borderColor = "var(--ink-lime)")}
        onBlur={(e) => (e.target.style.borderColor = "var(--bd)")}
      />
      {/* t148: la x del buscador. Con un filtro de estado y un texto activos a la vez, el
          operario no siempre entiende qué le está escondiendo las cubiertas; borrar lo
          tipeado tenía que ser un gesto, no un viaje al input a apretar backspace. */}
      {onClear && value && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Limpiar la búsqueda"
          title="Limpiar la búsqueda"
          className={`absolute top-1/2 inline-flex h-[var(--h-control)] w-[var(--h-control)] -translate-y-1/2 items-center justify-center rounded-[var(--r-sm)] ${showShortcut ? "right-[2px] lg:right-[50px]" : "right-[2px]"}`}
          style={{ color: "var(--tx-5)", border: "none", background: "transparent" }}
        >
          <CloseRoundedIcon sx={{ fontSize: 16 }} />
        </button>
      )}
      {showShortcut && (
        // El badge del atajo se esconde por debajo de lg: ahí la barra ya está apretada y no hay
        // teclado físico en touch. El atajo sigue funcionando, sólo deja de anunciarse.
        <span className="absolute right-[13px] top-1/2 hidden -translate-y-1/2 rounded-[var(--r-sm)] px-[7px] py-[3px] text-[12.5px] lg:inline-block pointer-coarse:hidden!" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-5)", border: "1px solid var(--bd-strong)" }}>
          {SHORTCUT_LABEL}
        </span>
      )}
    </div>
  )

  return (
    <div className="sticky top-0 z-5 px-4 pb-4 pt-4 md:px-7 md:pt-5" style={{ background: "var(--bg)", borderBottom: "1px solid var(--bd-faint)" }}>
      <div className="flex items-center gap-3 md:gap-4">
        <h1 className="min-w-0 flex-none text-[21px] font-bold tracking-[-.02em] md:text-[24px]" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>{title}</h1>
        {count != null && !isMobile && (
          <span className="flex-none text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-5)" }}>
            {count} resultado{count === 1 ? "" : "s"}
          </span>
        )}
        {!buscadorAbajo && buscador}
        {/* En mobile el secundario NO va en esta fila: baja a una propia. Con título + secundario +
            primario, un texto largo empujaba al botón primario CONTRA EL BORDE de la pantalla. */}
        <div className="ml-auto flex min-w-0 flex-none items-center gap-2 md:gap-4">
          {!isMobile && secondaryAction}
          {primaryAction && (
            <Button
              variant="lime"
              data-tour={primaryAction.tour}
              onClick={primaryAction.onClick}
              /* En mobile el botón se queda con el ícono y un label corto si el caller lo da.
                 "Alta de cubierta" a 390px partía en dos líneas y se salía de la pantalla. */
              className="h-[var(--h-field)] flex-none text-[14.5px]"
              style={{ background: "var(--brand)", color: "var(--brand-ink)" }}
              aria-label={primaryAction.label}
              title={isMobile ? primaryAction.label : undefined}
            >
              {primaryAction.icon || <AddRoundedIcon sx={{ fontSize: 18 }} />}
              {/* En tablet vertical tampoco entra el label largo junto al secundario y el toggle. */}
              <span className={isMobile && !primaryAction.shortLabel ? "sr-only" : ""}>
                {isMobile || isTablet ? (primaryAction.shortLabel || primaryAction.label) : primaryAction.label}
              </span>
            </Button>
          )}
          {viewToggle && !isMobile && (
            <ViewToggle value={viewToggle.value} onChange={viewToggle.onChange} options={viewToggle.options} data-tour={viewToggle.tour} />
          )}
        </div>
      </div>
      {buscadorAbajo && buscador && <div className="mt-3">{buscador}</div>}
      {/* Conteo en mobile: bajo el buscador, para que no compita con título y acción en la fila 1. */}
      {isMobile && count != null && (
        <div className="mt-2 text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-5)" }}>
          {count} resultado{count === 1 ? "" : "s"}
        </div>
      )}
      {/* El secundario en mobile: fila propia, ancho completo. */}
      {isMobile && secondaryAction && <div className="mt-3 [&>*]:w-full">{secondaryAction}</div>}
      {children}
    </div>
  )
}

export default ScreenHeader
