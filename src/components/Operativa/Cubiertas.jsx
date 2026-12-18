import { useState, useEffect, useMemo, useContext } from "react"
import ApiContext from "@context/apiContext"
import { useHotkeyFocus } from "@hooks/useHotkeyFocus"
import { usePersistedState } from "@hooks/usePersistedState"
import { useCan } from "@hooks/useCan"
import { useBreakpoint } from "@hooks/useBreakpoint"
import AddRoundedIcon from "@mui/icons-material/AddRounded"
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded"
import TuneRoundedIcon from "@mui/icons-material/TuneRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import { formatTireCode } from "@utils/tireCode"
import { clickable } from "@utils/clickable"
import { metaOf, tint, fmtKm, fmtDate, StateBadge, Pips, useStatusCatalog, ubicacionDe, enDeposito } from "./status"
import { usePagination } from "@hooks/usePagination"
import Paginador from "@components/common/Paginador"
import { OpActionBtn } from "./opActions"
import TireDrawer from "./TireDrawer"
import AltaDrawer from "./AltaDrawer"
import ScreenHeader from "@components/common/ScreenHeader"
import Pill from "@components/common/Pill"
import { useOutletContext, useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom"
import { intentDesdeQuery, rutaDeCubierta, rutaDeSeccion } from "@utils/opRoutes"
import { SkeletonCards, SkeletonRows } from "@components/common/Skeleton"

// "Listas para montar" va antes que "En depósito" a propósito: es lo que el operario busca
// primero (las que puede montar ahora), no el total del depósito.
//
// t147: antes se llamaban "Disponibles" y "En stock", y nada explicaba la diferencia. "En
// stock" es TODA cubierta sin vehículo, descartadas incluidas; "Disponibles" son las que
// realmente se pueden montar. El operario que buscaba una para montar tocaba "En stock", que
// es el nombre más obvio, y le aparecían cubiertas dadas de baja. Las CLAVES no cambian:
// viajan en la URL y en los intents del Inicio, y renombrarlas rompería los links compartidos.
const TABS = [
  { key: "todas", label: "Todas", hint: "Todo el inventario, en cualquier estado." },
  { key: "disponibles", label: "Listas para montar", hint: "Sin vehículo y en un estado que permite montarlas." },
  { key: "stock", label: "En depósito", hint: "Todas las que no están montadas ni en la recapadora, incluidas las dadas de baja." },
  { key: "circulacion", label: "En circulación", hint: "Montadas hoy en un vehículo." },
  { key: "recapar", label: "A recapar", hint: "Marcadas para mandar a recapar." },
]

// Rank de estado para ordenar de forma significativa (no alfabética): escalera por nivel,
// luego a-recapar, luego baja. Deriva del catálogo del tenant vía metaOf (rol + nivel).
const statusRank = (status) => {
  const m = metaOf(status)
  const base = { initial: 0, stock: 0, recap: 1000, discard: 2000 }[m.role] ?? 0
  return base + (m.level || 0)
}

// Columnas de la tabla. `sort` define el criterio; null = no ordenable.
const COLUMNS = [
  { key: "code", label: "Código", sort: (a, b) => (a.code ?? 0) - (b.code ?? 0) },
  { key: "status", label: "Estado", sort: (a, b) => statusRank(a.status) - statusRank(b.status) },
  { key: "brand", label: "Marca / Rodado", sort: (a, b) => (a.brand || "").localeCompare(b.brand || "") },
  { key: "location", label: "Ubicación", sort: (a, b) => (a.vehicle?.mobile || "~").localeCompare(b.vehicle?.mobile || "~") },
  { key: "km", label: "Km", align: "right", sort: (a, b) => (a.kilometers || 0) - (b.kilometers || 0) },
  { key: "updatedAt", label: "Actualizada", align: "right", sort: (a, b) => new Date(a.updatedAt || 0) - new Date(b.updatedAt || 0) },
  { key: "actions", label: "Acciones", align: "right", sort: null },
]
const GRID_COLS = "0.8fr 1fr 1.2fr 0.9fr 0.6fr 0.8fr 1.1fr"

const Cubiertas = () => {
  // La sección es su propia ruta: `onNavigate` llega por el contexto del Outlet, el intent
  // (búsqueda, pestaña, alta, montaje dirigido) por la QUERY y la cubierta abierta por el
  // parámetro :code de la ruta anidada. Con todo en la URL, un F5 o un link compartido
  // reconstruyen la pantalla exacta. Ver @utils/opRoutes.
  const { onNavigate } = useOutletContext()
  const { code: codeEnRuta } = useParams()
  const irA = useNavigate()
  const [searchParams] = useSearchParams()
  const { search } = useLocation() // se conserva al abrir/cerrar el drawer: filtros y búsqueda no se pierden
  const intent = useMemo(() => intentDesdeQuery(searchParams), [searchParams])
  const { data, ui } = useContext(ApiContext)
  const tires = data?.tires || []
  const loading = ui?.loading
  const tireCodePrefix = data?.tireCodePrefix || "" // prefijo configurable (solo display)

  const [query, setQuery] = useState("")
  const [tab, setTab] = useState("todas")
  const [view, setView] = usePersistedState("op_tireview", "grid")
  const [pendingAction, setPendingAction] = useState(null)
  const can = useCan()
  const [showAlta, setShowAlta] = useState(false)
  const [assignTo, setAssignTo] = useState(null) // montaje dirigido desde una posición de vehículo: { vehicleId, mobile, position }
  const [sortBy, setSortBy] = useState("code")
  const [sortDir, setSortDir] = useState("asc")
  // Filtros avanzados (panel desplegable)
  const [showFilters, setShowFilters] = useState(false)
  const [fBrand, setFBrand] = useState("")
  const [fStatus, setFStatus] = useState("")
  const [fKmMin, setFKmMin] = useState("")
  const [fKmMax, setFKmMax] = useState("")
  const searchRef = useHotkeyFocus()

  // La cubierta abierta sale de la RUTA (:code), no de un estado: es lo que hace que el link
  // se pueda compartir y que Atrás cierre el drawer. Se resuelve a _id contra la lista cargada.
  const selectedId = useMemo(() => {
    if (!codeEnRuta) return null
    const t = tires.find((x) => String(x.code) === String(codeEnRuta))
    return t?._id || null
  }, [codeEnRuta, tires])

  const brands = useMemo(() => [...new Set(tires.map((t) => t.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), [tires])
  const activeFilters = (fBrand ? 1 : 0) + (fStatus ? 1 : 0) + (fKmMin || fKmMax ? 1 : 0)
  const clearFilters = () => { setFBrand(""); setFStatus(""); setFKmMin(""); setFKmMax("") }

  // t148: qué le está escondiendo las cubiertas, en castellano, y un botón que lo desarma todo
  // de una — incluidos la pestaña y el texto tipeado, que clearFilters no tocaba.
  const escondidoPor = [
    query.trim() && `la búsqueda “${query.trim()}”`,
    tab !== "todas" && `la pestaña “${TABS.find((t) => t.key === tab)?.label}”`,
    activeFilters > 0 && (activeFilters === 1 ? "un filtro avanzado" : `${activeFilters} filtros avanzados`),
  ].filter(Boolean)
  const limpiarTodo = () => { setQuery(""); setTab("todas"); clearFilters() }

  // Aplica la intención de navegación que llega desde Inicio (búsqueda o filtro).
  useEffect(() => {
    if (!intent) return
    if (intent.query != null) setQuery(intent.query)
    if (intent.tab) setTab(intent.tab)
    if (intent.alta) setShowAlta(true)
    if (intent.assignTo) setAssignTo(intent.assignTo)
  }, [intent])

  // El catálogo de estados llega async y puede pintar DESPUÉS de las cubiertas; va en las deps
  // porque los conteos por rol (ej. "A recapar") se derivan de él con metaOf.
  const catalogo = useStatusCatalog()

  const counts = useMemo(
    () => ({
      todas: tires.length,
      stock: tires.filter(enDeposito).length,
      disponibles: tires.filter((t) => !t.vehicle && !["discard", "recap"].includes(metaOf(t.status).role)).length,
      circulacion: tires.filter((t) => t.vehicle).length,
      recapar: tires.filter((t) => metaOf(t.status).role === "recap").length,
    }),
    [tires, catalogo],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const kmMin = fKmMin !== "" ? Number(fKmMin) : null
    const kmMax = fKmMax !== "" ? Number(fKmMax) : null
    const base = tires.filter((t) => {
      if (tab === "stock" && t.vehicle) return false
      if (tab === "stock" && !enDeposito(t)) return false
      if (tab === "disponibles" && (t.vehicle || ["discard", "recap"].includes(metaOf(t.status).role))) return false
      if (tab === "circulacion" && !t.vehicle) return false
      if (tab === "recapar" && metaOf(t.status).role !== "recap") return false
      if (fBrand && t.brand !== fBrand) return false
      if (fStatus && t.status !== fStatus) return false
      if (kmMin != null && (t.kilometers || 0) < kmMin) return false
      if (kmMax != null && (t.kilometers || 0) > kmMax) return false
      if (!q) return true
      return (
        String(t.code ?? "").includes(q) ||
        t.serialNumber?.toLowerCase().includes(q) ||
        t.brand?.toLowerCase().includes(q) ||
        t.vehicle?.mobile?.toLowerCase().includes(q)
      )
    })
    const col = COLUMNS.find((c) => c.key === sortBy)
    if (!col?.sort) return base
    const sorted = [...base].sort(col.sort)
    return sortDir === "desc" ? sorted.reverse() : sorted
  }, [tires, query, tab, sortBy, sortDir, fBrand, fStatus, fKmMin, fKmMax])

  // Paginación: antes se montaba el inventario ENTERO. Cada tarjeta son ~15 nodos con estilos
  // inline, así que una flota de 2.000 cubiertas eran decenas de miles de nodos por render, y
  // `filtered` se recalcula con cada tecla del buscador.
  const pag = usePagination(filtered, 24)

  const toggleSort = (key) => {
    if (sortBy === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    else { setSortBy(key); setSortDir("asc") }
  }

  // Abrir y cerrar el drawer es NAVEGAR: el botón Atrás lo cierra, que es lo que el usuario
  // espera, y la cubierta abierta se puede compartir por link.
  const openDrawer = (id, action = null) => () => {
    const t = tires.find((x) => String(x._id) === String(id))
    setPendingAction(action)
    irA(rutaDeCubierta(t?.code ?? id) + search)
  }
  const closeDrawer = () => {
    setPendingAction(null)
    irA(rutaDeSeccion("cubiertas") + search)
  }

  const inputStyle = { background: "var(--card)", border: "1.5px solid var(--bd)", color: "var(--tx)" }

  const { isMobile } = useBreakpoint()
  // En mobile SIEMPRE tarjetas: la tabla son siete columnas de ancho fijo y no entra a 390px. El
  // ViewToggle no se monta en el teléfono, así que una vista "tabla" persistida desde el escritorio
  // (localStorage) dejaría la app ilegible y sin control para salir.
  const vista = isMobile ? "grid" : view

  return (
    <div>
      {/* Toolbar sticky */}
      <ScreenHeader
        title="Cubiertas"
        count={filtered.length}
        search={{
          value: query,
          onChange: (e) => setQuery(e.target.value),
          placeholder: "Buscar código, marca, N° de serie…",
          showShortcut: true,
          inputRef: searchRef,
          onClear: () => setQuery(""),
        }}
        primaryAction={can("tires.create") ? { label: "Alta de cubierta", shortLabel: "Alta", onClick: () => setShowAlta(true), tour: "cub-alta" } : undefined}
        viewToggle={{ value: view, onChange: setView, tour: "cub-viewtoggle" }}
      >
        {/* Tabs en UNA fila con scroll horizontal en mobile (envueltos ocupaban cinco filas a 390px).
            `Filtros` queda fuera del área que scrollea, siempre visible a la derecha. */}
        <div className="mt-4 flex items-center gap-2 md:gap-[14px]">
          <div data-tour="cub-filters" className="op-chips flex min-w-0 flex-1 gap-2 overflow-x-auto md:flex-wrap md:overflow-visible">
            {TABS.map((f) => {
              const on = tab === f.key
              return (
                <button key={f.key} onClick={() => setTab(f.key)} title={f.hint} className="inline-flex h-[var(--h-control)] flex-none items-center gap-2 rounded-[var(--r-md)] px-[15px] text-[13.5px] font-semibold"
                  style={{ border: `1px solid ${on ? "var(--ink-lime)" : "var(--bd)"}`, background: on ? tint("var(--ink-lime)", 12) : "var(--card)", color: on ? "var(--tx)" : "var(--tx-3)" }}>
                  {f.label}
                  <Pill className="px-[7px] py-px text-[12.5px]" style={{ fontFamily: "var(--font-mono)", background: "var(--elev)", color: "var(--tx-5)" }}>{counts[f.key]}</Pill>
                </button>
              )
            })}
          </div>
          <button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} aria-label="Filtros avanzados" className="inline-flex h-[var(--h-control)] min-w-[var(--h-control)] flex-none items-center justify-center gap-2 rounded-[var(--r-md)] px-3 text-[13.5px] font-semibold md:px-[14px]"
            style={{ border: `1px solid ${showFilters || activeFilters ? "var(--ink-lime)" : "var(--bd)"}`, background: showFilters || activeFilters ? tint("var(--ink-lime)", 12) : "var(--card)", color: showFilters || activeFilters ? "var(--tx)" : "var(--tx-3)" }}>
            <TuneRoundedIcon sx={{ fontSize: 16 }} />
            <span className="hidden sm:inline">Filtros</span>
            {activeFilters > 0 && <Pill className="px-[7px] py-px text-[12.5px]" style={{ fontFamily: "var(--font-mono)", background: "var(--ink-lime)", color: "var(--bg)" }}>{activeFilters}</Pill>}
          </button>
        </div>

        {showFilters && (
          <div className="mt-3 flex flex-wrap items-end gap-3.5 rounded-[var(--r-md)] p-3.5" style={{ border: "1px solid var(--bd)", background: "var(--card)" }}>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold" style={{ color: "var(--tx-4)" }}>Marca</span>
              <select value={fBrand} onChange={(e) => setFBrand(e.target.value)} className="h-[var(--h-control)] min-w-[150px] rounded-[var(--r-md)] px-2.5 text-[13px] outline-none" style={inputStyle}>
                <option value="">Todas</option>
                {brands.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold" style={{ color: "var(--tx-4)" }}>Estado</span>
              <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="h-[var(--h-control)] min-w-[150px] rounded-[var(--r-md)] px-2.5 text-[13px] outline-none" style={inputStyle}>
                <option value="">Todos</option>
                {(data?.stateOrder || []).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold" style={{ color: "var(--tx-4)" }}>Km desde</span>
              <input type="number" min="0" value={fKmMin} onChange={(e) => setFKmMin(e.target.value)} placeholder="0" className="h-[var(--h-control)] w-[120px] rounded-[var(--r-md)] px-2.5 text-[13px] outline-none" style={{ ...inputStyle, fontFamily: "var(--font-mono)" }} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-semibold" style={{ color: "var(--tx-4)" }}>Km hasta</span>
              <input type="number" min="0" value={fKmMax} onChange={(e) => setFKmMax(e.target.value)} placeholder="—" className="h-[var(--h-control)] w-[120px] rounded-[var(--r-md)] px-2.5 text-[13px] outline-none" style={{ ...inputStyle, fontFamily: "var(--font-mono)" }} />
            </label>
            {activeFilters > 0 && (
              <button onClick={clearFilters} className="inline-flex h-[var(--h-control)] items-center gap-1.5 rounded-[var(--r-md)] px-3 text-[12.5px] font-semibold" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-3)" }}>
                <CloseRoundedIcon sx={{ fontSize: 15 }} /> Limpiar
              </button>
            )}
          </div>
        )}
      </ScreenHeader>

      <div className="px-4 pb-8 pt-5 md:px-7">
        {assignTo && (
          <div className="mb-4 flex items-center gap-3 rounded-[var(--r-md)] px-4 py-3" style={{ border: `1px solid ${tint("var(--ink-lime)", 40)}`, background: tint("var(--ink-lime)", 8) }}>
            <span className="inline-flex flex-none" style={{ color: "var(--ink-lime)" }}><AddRoundedIcon sx={{ fontSize: 18 }} /></span>
            <span className="flex-1 text-[13px]" style={{ color: "var(--tx-2)" }}>
              Montando en <b style={{ color: "var(--tx)" }}>{assignTo.mobile}</b> · posición <b style={{ color: "var(--tx)", fontFamily: "var(--font-mono)" }}>{assignTo.position}</b> — elegí una cubierta disponible y tocá <b>Asignar</b>.
            </span>
            <button onClick={() => setAssignTo(null)} className="inline-flex h-[var(--h-control)] flex-none items-center gap-1 rounded-[var(--r-md)] px-2.5 text-[12.5px] font-semibold" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-3)" }}>
              <CloseRoundedIcon sx={{ fontSize: 14 }} /> Cancelar montaje
            </button>
          </div>
        )}
        {loading ? (
          // t143: el skeleton copia la silueta de la vista activa, así el contenido real entra
          // sin que la página salte.
          vista === "grid"
            ? <SkeletonCards count={8} label="Cargando cubiertas…" />
            : <SkeletonRows count={8} cols={COLUMNS.length} label="Cargando cubiertas…" />
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <div className="text-[17px] font-semibold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>Sin resultados</div>
            <div className="mt-1.5 text-[13px]" style={{ color: "var(--tx-5)" }}>
              {/* t148: el estado vacío decía QUÉ pasaba pero no QUÉ lo estaba causando. Con un
                  filtro de estado y un texto activos a la vez, el operario no tiene forma de
                  saber cuál de los dos le esconde la cubierta que sabe que existe. */}
              {escondidoPor.length
                ? <>Está filtrado por {escondidoPor.join(" y ")}.</>
                : <>No hay cubiertas que coincidan con tu búsqueda o filtro.</>}
            </div>
            {escondidoPor.length > 0 && (
              <button
                onClick={limpiarTodo}
                className="mt-4 inline-flex h-[var(--h-control)] items-center gap-1.5 rounded-[var(--r-md)] px-[15px] text-[13px] font-semibold"
                style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-2)" }}
              >
                <CloseRoundedIcon sx={{ fontSize: 15 }} /> Limpiar búsqueda y filtros
              </button>
            )}
          </div>
        ) : vista === "grid" ? (
          /* ---------- GRID ---------- */
          <div className="grid gap-[14px]" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,240px),1fr))" }}>
            {pag.currentItems.map((t) => {
              const m = metaOf(t.status)
              return (
                <div key={t._id} {...clickable(openDrawer(t._id))} aria-label={`Cubierta ${formatTireCode(t.code, tireCodePrefix)}`} className="flex cursor-pointer flex-col gap-[13px] rounded-[var(--r-lg)] p-4" style={{ border: "1px solid var(--bd)", background: "var(--card)" }}>
                  <div className="flex items-start justify-between gap-2.5">
                    <div>
                      <div className="text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>{t.serialNumber || "—"}</div>
                      <div className="text-[22px] font-bold leading-[1.05]" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>#{formatTireCode(t.code, tireCodePrefix)}</div>
                    </div>
                    <StateBadge status={t.status} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] tracking-wider" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>RECAPADOS</span>
                    <Pips level={t.recapLevel ?? m.level} />
                  </div>
                  <div className="flex flex-col gap-[5px] text-[12.5px]">
                    <Row label="Marca" value={t.brand} />
                    <Row label="Rodado" value={t.size} mono />
                    <Row label="Ubicación" value={ubicacionDe(t).label} valueColor={ubicacionDe(t).color} />
                    <Row label="Km" value={fmtKm(t.kilometers)} mono strong />
                    <Row label="Actualizada" value={fmtDate(t.updatedAt)} mono />
                  </div>
                  <div className="flex border-t pt-[11px]" style={{ borderColor: "var(--bd-soft)", gap: "clamp(5px, 2.5cqi, 8px)", containerType: "inline-size" }} onClick={(e) => e.stopPropagation()}>
                    {can("tires.mount") && !t.vehicle && !["discard", "recap"].includes(metaOf(t.status).role) && <OpActionBtn type="assign" full onClick={openDrawer(t._id, "assign")} />}
                    {can("tires.mount") && t.vehicle && <OpActionBtn type="unassign" full onClick={openDrawer(t._id, "unassign")} />}
                    {can("tires.recap") && metaOf(t.status).role === "recap" && <OpActionBtn type="recap" full onClick={openDrawer(t._id, "recap")} />}
                    <OpActionBtn type="view" square onClick={openDrawer(t._id)} />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* ---------- TABLA ---------- */
          <div className="overflow-hidden rounded-[var(--r-lg)]" style={{ border: "1px solid var(--bd)", background: "var(--card)" }}>
            <div className="grid gap-3 px-[18px] py-3 text-[12.5px] font-semibold uppercase tracking-wider" style={{ gridTemplateColumns: GRID_COLS, fontFamily: "var(--font-mono)", background: "var(--elev)", borderBottom: "1px solid var(--bd)", color: "var(--tx-6)" }}>
              {COLUMNS.map((c) => {
                const active = sortBy === c.key
                return (
                  <div
                    key={c.key}
                    onClick={c.sort ? () => toggleSort(c.key) : undefined}
                    className={`flex items-center gap-1 ${c.align === "right" ? "justify-end" : ""}`}
                    style={{ cursor: c.sort ? "pointer" : "default", color: active ? "var(--ink-lime)" : "var(--tx-6)" }}
                  >
                    {c.label}
                    {active && (
                      <ArrowUpwardRoundedIcon sx={{ fontSize: 13, transform: sortDir === "desc" ? "rotate(180deg)" : "none" }} />
                    )}
                  </div>
                )
              })}
            </div>
            {pag.currentItems.map((t) => {
              const m = metaOf(t.status)
              return (
                <div key={t._id} className="grid items-center gap-3 py-3 pl-[14px] pr-[18px]" style={{ gridTemplateColumns: GRID_COLS, borderLeft: `4px solid ${m.color}`, borderBottom: "1px solid var(--bd-faint)" }}>
                  <div className="cursor-pointer" {...clickable(openDrawer(t._id))} aria-label={`Cubierta ${formatTireCode(t.code, tireCodePrefix)}`}>
                    <div className="text-[15px] font-bold" style={{ fontFamily: "var(--font-display)", color: "var(--tx)" }}>#{formatTireCode(t.code, tireCodePrefix)}</div>
                    <div className="text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>{t.serialNumber || "—"}</div>
                  </div>
                  <div className="min-w-0"><StateBadge status={t.status} small truncate /></div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium" style={{ color: "var(--tx-2)" }}>{t.brand}</div>
                    <div className="text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-5)" }}>{t.size}{t.pattern ? ` · ${t.pattern}` : ""}</div>
                  </div>
                  <div className="text-[12.5px] font-medium" style={{ color: ubicacionDe(t).color }}>{ubicacionDe(t).label}</div>
                  <div className="text-right text-[13px] font-semibold" style={{ fontFamily: "var(--font-mono)", color: "var(--tx)" }}>{fmtKm(t.kilometers)}</div>
                  <div className="text-right text-[12.5px]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-5)" }}>{fmtDate(t.updatedAt)}</div>
                  <div className="flex items-center justify-end gap-1.5">
                    {can("tires.mount") && !t.vehicle && !["discard", "recap"].includes(metaOf(t.status).role) && <OpActionBtn type="assign" square size={36} onClick={openDrawer(t._id, "assign")} />}
                    {can("tires.mount") && t.vehicle && <OpActionBtn type="unassign" square size={36} onClick={openDrawer(t._id, "unassign")} />}
                    {can("tires.recap") && metaOf(t.status).role === "recap" && <OpActionBtn type="recap" square size={36} onClick={openDrawer(t._id, "recap")} />}
                    {can("tires.discard") && !t.vehicle && metaOf(t.status).role !== "discard" && <OpActionBtn type="discard" square size={36} onClick={openDrawer(t._id, "discard")} />}
                    <OpActionBtn type="view" square size={36} onClick={openDrawer(t._id)} />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <Paginador {...pag} total={filtered.length} mostrados={pag.currentItems.length} />
      </div>

      {selectedId && (
        <TireDrawer
          tireId={selectedId}
          initialAction={pendingAction}
          initialAssign={pendingAction === "assign" ? assignTo : null}
          onAssigned={() => {
            const target = assignTo
            setAssignTo(null) // el montaje terminó → se va el banner
            closeDrawer()
            if (target) onNavigate?.("vehiculos", { openVehicle: target.vehicleId }) // volver al vehículo que inició el flujo
          }}
          onClose={closeDrawer}
        />
      )}
      {showAlta && can("tires.create") && <AltaDrawer onClose={() => setShowAlta(false)} />}
    </div>
  )
}

const Row = ({ label, value, valueColor, mono, strong }) => (
  <div className="flex justify-between">
    <span style={{ color: "var(--tx-5)" }}>{label}</span>
    <span style={{ color: valueColor || "var(--tx-2)", fontWeight: strong ? 600 : 500, fontFamily: mono ? "var(--font-mono)" : undefined }}>{value}</span>
  </div>
)

export default Cubiertas
