import { useState } from "react"
import { useTheme } from "@context/ThemeContext"
import { showDanger } from "@utils/toast"
import { externalPageProps } from "@utils/isElectron"
import BrandLogo from "@components/BrandLogo"
import UpdaterButton from "@components/Updater/UpdaterButton"
import UpdaterModal from "@components/Updater/UpdaterModal"
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined"
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined"
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded"
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined"
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined"
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined"

// Shell compartido del sidebar (aside) — usado por la app operativa (OperativaLayout)
// y el panel del tenant-admin (AdminLayout). Unifica ancho (w-64), navegación, updater,
// toggle de tema, perfil y popover de ayuda. El look sale del design system de tokens
// (var(--x)) + data-app-theme; el markup es el que ya existía, homogeneizado entre ambos.
//
// Props:
//   nav       — [{ key, label, icon, active, onClick, dataTour? }] ítems de navegación
//   belowNav  — nodo opcional renderizado DESPUÉS del <nav> (botón "Panel administrativo"
//               en operativa). Puede ser null.
//   upd       — objeto de useUpdater() (isDesktop, current, bip, open, phase, list, dl,
//               installingV + handlers openModal/closeModal/recheck/download/installNow/…)
//   user      — { name, roleLabel, initials, avatarBg, avatarColor } para la fila de perfil
//   help      — { dataTour, onStartTour, guideHref, guideLabel, guideSubtitle }
//   onLogout  — handler de cierre de sesión
//   onAccount — opcional: si viene, el avatar y el nombre del perfil son un botón "Mi cuenta"
//               (la operativa lo usa para llegar a /cuenta; el panel tiene Cuenta en el nav).
//   drawer    — true cuando el caller lo monta dentro de un panel deslizante (el panel de
//               administración en mobile: sus seis secciones no entran en una barra inferior, asi
//               que ahi el patron es hamburguesa + drawer). Se renderiza SIEMPRE, a 256px y con
//               labels, sin el rail ni el `hidden` de mobile. La operativa, con tres secciones de
//               uso diario, usa <MobileNav/> y no pasa por aca.
// Responsive: < 768px el aside no se muestra (la navegacion baja a la barra inferior o al drawer);
// 768-1023px es un rail de 80px solo con iconos; desde 1024px, completo.
const AppSidebar = ({ nav, belowNav, upd, user, help, onLogout, onAccount, drawer = false }) => {
  const { isDarkMode, toggleTheme } = useTheme()
  const [helpMenu, setHelpMenu] = useState(false) // popover de ayuda en el perfil

  // t149: cerrar sesión es irreversible dentro de la sesión (hay que volver a loguearse y lo
  // tipeado se pierde), y el botón está pegado al de Ayuda. Va por el diálogo destructivo.
  const confirmarLogout = async () => {
    const ok = await showDanger({
      title: "¿Cerrar sesión?",
      text: "Si tenés un formulario a medio llenar, lo que escribiste se pierde.",
      confirmButtonText: "Sí, cerrar sesión",
    })
    if (ok) onLogout()
  }

  return (
    // RAIL bajo lg (1024px). Con 256px fijos, a 768px quedaban 512px de contenido y las
    // pantallas anchas (Reportes, Editor de comprobante) se recortaban SIN scroll: había
    // elementos con right > 768 a los que el usuario no podía llegar de ninguna manera.
    // Colapsado quedan iconos con su `title` como etiqueta accesible.
    <aside className={`flex flex-none flex-col ${drawer ? "h-full w-64" : "group/rail hidden w-20 md:flex lg:w-64"}`} style={{ background: "var(--sidebar)", borderRight: "1px solid var(--bd-faint)" }}>
      {/* Zona scrolleable: con el teclado abierto (tablet Android) la ventana se achica y, sin esto,
          los hijos se comprimían y se pisaban con "Actualizar". El perfil queda fijo abajo, afuera. */}
      <div data-sidebar-scroll className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {/* Logo — completo con el sidebar abierto, sólo la ilustración (la rueda) en el rail.

          La visibilidad va en un <span> que ENVUELVE al logo y no en el propio <img>: BrandLogo
          fija `display: block` por style inline, y un style inline le gana a la clase `hidden`
          de Tailwind, así que puestas ahí las dos versiones se veían a la vez. */}
      <div className={`flex shrink-0 items-center pb-5 pt-[22px] ${drawer ? "px-5" : "justify-center px-2 lg:justify-start lg:px-5"}`}>
        {drawer ? (
          <BrandLogo height={65} />
        ) : (
          <>
            <span className="hidden lg:block">
              <BrandLogo height={65} />
            </span>
            <span className="block lg:hidden">
              <BrandLogo height={34} wheel />
            </span>
          </>
        )}
      </div>

      {/* Navegación
          Los ítems son <button> y no <div>: son controles reales, así que tienen que entrar en
          el orden de tabulación y responder a Enter/Espacio. Antes eran divs clicables y el
          cursor pointer era su única señal de que se podían tocar.
          El hover cambia fondo y color: la transición ya estaba declarada, pero no había ningún
          estado que animar, así que pasar el mouse por encima no producía absolutamente nada. */}
      <nav className="flex shrink-0 flex-col gap-1 px-2 pt-2 lg:px-3">
        {nav.map((item) => (
          <button
            key={item.key}
            type="button"
            data-tour={item.dataTour}
            onClick={item.onClick}
            aria-current={item.active ? "page" : undefined}
            title={item.label}
            /* En el rail el label desaparece de la pantalla pero NO del arbol de accesibilidad. */
            aria-label={drawer ? undefined : item.label}
            className={`flex min-h-[var(--h-control)] w-full cursor-pointer items-center gap-[13px] rounded-[var(--r-md)] px-[13px] py-[11px] text-left text-[14px] transition-colors ${drawer ? "" : "justify-center lg:justify-start"}`}
            style={{
              fontWeight: item.active ? 600 : 500,
              color: item.active ? "var(--ink-lime)" : "var(--tx-4)",
              // El tint subió de 12% a 16% al sacar la barra lateral: el fondo más el texto lima
              // alcanzan para marcar la sección activa. La barra era un left-accent, que
              // ART-DIRECTION prohíbe explícitamente (sección 2, lista no negociable), y encima
              // era el único box-shadow de toda la pantalla del panel.
              background: item.active ? "color-mix(in srgb, var(--ink-lime) 16%, transparent)" : "transparent",
              border: "none",
            }}
            onMouseEnter={(e) => {
              if (item.active) return // el activo ya tiene su tratamiento
              e.currentTarget.style.background = "var(--hover)"
              e.currentTarget.style.color = "var(--tx-2)"
            }}
            onMouseLeave={(e) => {
              if (item.active) return
              e.currentTarget.style.background = "transparent"
              e.currentTarget.style.color = "var(--tx-4)"
            }}
          >
            <span className="inline-flex h-5 w-5 flex-none items-center justify-center">{item.icon}</span>
            <span className={drawer ? undefined : "hidden lg:inline"}>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Contenido opcional debajo del nav (acceso admin / chip de cuenta) */}
      {belowNav && <div className={drawer ? "shrink-0 px-3" : "hidden shrink-0 px-3 lg:block"}>{belowNav}</div>}

      {/* Updater (solo desktop) + toggle de tema, pegados al fondo */}
      <div className="mt-auto flex shrink-0 flex-col gap-2 px-2 pt-2 pb-3 lg:px-3">
        {upd.isDesktop && <UpdaterButton current={upd.current} bip={upd.bip} onClick={upd.openModal} compact={!drawer} />}
        <button
          onClick={toggleTheme}
          title={isDarkMode ? "Tema oscuro" : "Tema claro"}
          aria-label={isDarkMode ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
          className={`flex min-h-[var(--h-control)] w-full items-center gap-[11px] rounded-[var(--r-md)] border px-3 py-[10px] ${drawer ? "" : "justify-center lg:justify-start"}`}
          style={{ borderColor: "var(--bd)", background: "var(--elev)" }}
        >
          <span className="inline-flex h-5 w-5 flex-none items-center" style={{ color: "var(--ink-lime)" }}>
            {isDarkMode ? <DarkModeOutlinedIcon sx={{ fontSize: 18 }} /> : <LightModeOutlinedIcon sx={{ fontSize: 19 }} />}
          </span>
          <span className={`text-[13px] font-medium ${drawer ? "" : "hidden lg:inline"}`} style={{ color: "var(--tx-2)" }}>
            {isDarkMode ? "Tema oscuro" : "Tema claro"}
          </span>
        </button>
      </div>

      </div>

      {/* Perfil + ayuda + logout */}
      <div className={`relative flex flex-none gap-[11px] p-3 ${drawer ? "items-center" : "flex-col items-center lg:flex-row"}`} style={{ borderTop: "1px solid var(--bd-faint)" }}>
        {/* Con onAccount, avatar y nombre son UN botón (alto táctil 44px mínimo). */}
        {(() => {
          const contenido = (
            <>
              <span
                className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-[12.5px] font-bold"
                style={{ background: user.avatarBg, color: user.avatarColor, fontFamily: "var(--font-display)" }}
              >
                {user.initials}
              </span>
              <span className={`min-w-0 flex-1 ${drawer ? "" : "hidden lg:block"}`} style={{ lineHeight: 1.3 }}>
                <span className="block truncate text-[13px] font-semibold" style={{ color: "var(--tx)" }}>{user.name}</span>
                <span className="block text-[12.5px]" style={{ color: "var(--tx-5)" }}>{user.roleLabel}</span>
              </span>
            </>
          )
          const layout = drawer ? "flex-1" : "flex-col lg:flex-1 lg:flex-row"
          return onAccount ? (
            <button type="button" onClick={onAccount} aria-label="Mi cuenta" title="Mi cuenta" className={`flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-[11px] rounded-[var(--r-sm)] text-left ${layout}`}>
              {contenido}
            </button>
          ) : (
            <div className={`flex min-w-0 items-center gap-[11px] ${layout}`}>{contenido}</div>
          )
        })()}
        <button
          data-tour={help.dataTour}
          title="Ayuda"
          aria-label="Ayuda"
          onClick={() => setHelpMenu((v) => !v)}
          className="inline-flex h-[var(--h-control)] w-[var(--h-control)] cursor-pointer items-center justify-center rounded-[var(--r-sm)]"
          style={{ color: helpMenu ? "var(--ink-lime)" : "var(--tx-6)", background: helpMenu ? "color-mix(in srgb, var(--ink-lime) 12%, transparent)" : "transparent" }}
        >
          <HelpOutlineRoundedIcon sx={{ fontSize: 17 }} />
        </button>
        {/* t149: era un ícono sin etiqueta, del mismo tamaño y a centímetros del de Ayuda, y un
            solo clic cerraba la sesión al instante. Con guantes o en pantalla táctil, un
            misclick cuesta volver a loguearse y perder lo que estabas tipeando. Ahora confirma
            (variante destructiva) y tiene nombre accesible. */}
        <button
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          onClick={confirmarLogout}
          className="inline-flex h-[var(--h-control)] w-[var(--h-control)] cursor-pointer items-center justify-center rounded-[var(--r-sm)]"
          style={{ color: "var(--tx-6)" }}
        >
          <LogoutOutlinedIcon sx={{ fontSize: 17 }} />
        </button>

        {helpMenu && (
          <>
            <div className="fixed inset-0 z-35" onClick={() => setHelpMenu(false)} />
            {/* En el rail el popover sale HACIA LA DERECHA, fuera del sidebar: anclado a los bordes de una
                columna de 64px quedaria de 40px de ancho y el texto ilegible. Desde lg (y en el
                drawer) va anclado a los bordes, como siempre. */}
            <div className={`absolute z-40 overflow-hidden rounded-[var(--r-lg)] ${drawer ? "bottom-[58px] left-3 right-3" : "bottom-2 left-[calc(100%+8px)] w-[260px] lg:bottom-[58px] lg:left-3 lg:right-3 lg:w-auto"}`} style={{ background: "var(--card)", border: "1px solid var(--bd-strong)", boxShadow: "var(--elev-1)" }}>
              <div className="px-3.5 py-[11px] text-[12.5px] tracking-[.08em]" style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)", borderBottom: "1px solid var(--bd-soft)" }}>AYUDA</div>
              <button onClick={() => { setHelpMenu(false); help.onStartTour() }} className="flex w-full items-center gap-[11px] px-3.5 py-3 text-left">
                <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-[var(--r-md)]" style={{ background: "color-mix(in srgb, var(--ink-lime) 13%, transparent)", color: "var(--ink-lime)" }}><PlayArrowOutlinedIcon sx={{ fontSize: 16 }} /></span>
                <span style={{ lineHeight: 1.25 }}>
                  <span className="block text-[13px] font-semibold" style={{ color: "var(--tx)" }}>Ver guía interactiva</span>
                  <span className="block text-[12.5px]" style={{ color: "var(--tx-5)" }}>Tour rápido por la app</span>
                </span>
              </button>
              <a {...externalPageProps(help.guideHref)} onClick={() => setHelpMenu(false)} className="flex items-center gap-[11px] px-3.5 py-3" style={{ textDecoration: "none", borderTop: "1px solid var(--bd-soft)" }}>
                <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-[var(--r-md)]" style={{ background: "color-mix(in srgb, var(--ink-blue) 16%, transparent)", color: "var(--ink-blue)" }}><MenuBookOutlinedIcon sx={{ fontSize: 16 }} /></span>
                <span style={{ lineHeight: 1.25 }}>
                  <span className="block text-[13px] font-semibold" style={{ color: "var(--tx)" }}>{help.guideLabel}</span>
                  <span className="block text-[12.5px]" style={{ color: "var(--tx-5)" }}>{help.guideSubtitle}</span>
                </span>
              </a>
            </div>
          </>
        )}
      </div>

      {upd.open && (
        <UpdaterModal
          current={upd.current}
          phase={upd.phase}
          list={upd.list}
          dl={upd.dl}
          installingV={upd.installingV}
          onClose={upd.closeModal}
          onRecheck={upd.recheck}
          onDownload={upd.download}
          onInstallNow={upd.installNow}
          onInstallLater={upd.installLater}
        />
      )}
    </aside>
  )
}

export default AppSidebar
