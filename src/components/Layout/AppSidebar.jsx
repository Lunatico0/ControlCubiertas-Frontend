import { useState } from "react"
import { useTheme } from "@context/ThemeContext"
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
//               en operativa; chip "Cuenta PRÓXIMAMENTE" en admin). Puede ser null.
//   upd       — objeto de useUpdater() (isDesktop, current, bip, open, phase, list, dl,
//               installingV + handlers openModal/closeModal/recheck/download/installNow/…)
//   user      — { name, roleLabel, initials, avatarBg, avatarColor } para la fila de perfil
//   help      — { dataTour, onStartTour, guideHref, guideLabel, guideSubtitle }
//   onLogout  — handler de cierre de sesión
// `compact` = tablet (768-1023px): el sidebar se queda pero solo con íconos, y devuelve 192px de
// los 768 al contenido, que es donde vive el inventario. La navegación sigue a UN toque; una
// hamburguesa la habría puesto a dos.
//
// `drawer` = el sidebar se renderiza SIEMPRE (sin el `hidden md:flex`) porque el caller lo montó
// dentro de un panel deslizante. Lo usa el panel de administración en mobile: sus seis secciones
// no entran en una barra inferior, así que ahí el patrón correcto es hamburguesa + drawer. La
// operativa, con tres secciones de uso diario, usa <MobileNav/> y no pasa por acá.
const AppSidebar = ({ nav, belowNav, upd, user, help, onLogout, compact = false, drawer = false }) => {
  const { isDarkMode, toggleTheme } = useTheme()
  const [helpMenu, setHelpMenu] = useState(false) // popover de ayuda en el perfil

  return (
    <aside
      className={`flex-none flex-col ${drawer ? "flex h-full" : "hidden md:flex"} ${compact ? "w-16 items-center" : "w-64"}`}
      style={{ background: "var(--sidebar)", borderRight: "1px solid var(--bd-faint)" }}
    >
      {/* Logo. Colapsado se muestra solo el isotipo: el wordmark a 64px de ancho quedaría
          ilegible o recortado. */}
      <div className={`flex items-center ${compact ? "justify-center px-0 pb-4 pt-4" : "px-5 pb-5 pt-[22px]"}`}>
        <BrandLogo height={compact ? 34 : 65} iconOnly={compact} />
      </div>

      {/* Navegación
          Los ítems son <button> y no <div>: son controles reales, así que tienen que entrar en
          el orden de tabulación y responder a Enter/Espacio. Antes eran divs clicables y el
          cursor pointer era su única señal de que se podían tocar.
          El hover cambia fondo y color: la transición ya estaba declarada, pero no había ningún
          estado que animar, así que pasar el mouse por encima no producía absolutamente nada. */}
      <nav className={`flex flex-col gap-1 pt-2 ${compact ? "w-full items-center px-2" : "px-3"}`} aria-label="Navegación principal">
        {nav.map((item) => (
          <button
            key={item.key}
            type="button"
            data-tour={item.dataTour}
            onClick={item.onClick}
            aria-current={item.active ? "page" : undefined}
            /* Colapsado el label desaparece de la pantalla pero NO del árbol de accesibilidad:
               sigue como aria-label, así que un lector de pantalla lee "Cubiertas" y no "botón". */
            aria-label={compact ? item.label : undefined}
            title={compact ? item.label : undefined}
            className={`flex cursor-pointer items-center rounded-control text-left text-body transition-colors ${compact ? "h-11 w-11 justify-center" : "w-full gap-[13px] px-[13px] py-[11px]"}`}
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
            {!compact && <span>{item.label}</span>}
          </button>
        ))}
      </nav>

      {/* Contenido opcional debajo del nav (acceso admin / chip de cuenta). Colapsado se oculta:
          son controles con texto largo que a 64px quedarían recortados. En tablet el acceso al
          panel sigue disponible desde la barra superior. */}
      {belowNav && !compact && <div className="px-3">{belowNav}</div>}

      {/* Updater (solo desktop) + toggle de tema, pegados al fondo */}
      <div className={`mt-auto flex flex-col gap-2 pt-2 pb-3 ${compact ? "w-full items-center px-2" : "px-3"}`}>
        {upd.isDesktop && !compact && <UpdaterButton current={upd.current} bip={upd.bip} onClick={upd.openModal} />}
        <button
          onClick={toggleTheme}
          aria-label={isDarkMode ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
          title={compact ? (isDarkMode ? "Tema oscuro" : "Tema claro") : undefined}
          className={`flex items-center rounded-control border ${compact ? "h-11 w-11 justify-center" : "w-full gap-[11px] px-3 py-[10px]"}`}
          style={{ borderColor: "var(--bd)", background: "var(--elev)" }}
        >
          <span className="inline-flex h-5 w-5 flex-none items-center justify-center" style={{ color: "var(--ink-lime)" }}>
            {isDarkMode ? <DarkModeOutlinedIcon sx={{ fontSize: 18 }} /> : <LightModeOutlinedIcon sx={{ fontSize: 19 }} />}
          </span>
          {!compact && (
            <span className="text-label font-medium" style={{ color: "var(--tx-2)" }}>
              {isDarkMode ? "Tema oscuro" : "Tema claro"}
            </span>
          )}
        </button>
      </div>

      {/* Perfil + ayuda + logout. Colapsado se apila en vertical: tres controles de 44px no entran
          en fila en 64px de ancho. */}
      <div className={`relative flex p-3 ${compact ? "flex-col items-center gap-2" : "items-center gap-[11px]"}`} style={{ borderTop: "1px solid var(--bd-faint)" }}>
        <div
          className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-meta font-bold"
          style={{ background: user.avatarBg, color: user.avatarColor, fontFamily: "'Space Grotesk'" }}
          title={compact ? `${user.name} · ${user.roleLabel}` : undefined}
        >
          {user.initials}
        </div>
        {!compact && (
          <div className="min-w-0 flex-1" style={{ lineHeight: 1.3 }}>
            <div className="truncate text-label font-semibold" style={{ color: "var(--tx)" }}>{user.name}</div>
            <div className="text-[11px]" style={{ color: "var(--tx-5)" }}>{user.roleLabel}</div>
          </div>
        )}
        <button
          data-tour={help.dataTour}
          title="Ayuda"
          aria-label="Ayuda"
          onClick={() => setHelpMenu((v) => !v)}
          className="inline-flex cursor-pointer items-center justify-center rounded-chip p-[7px]"
          style={{ color: helpMenu ? "var(--ink-lime)" : "var(--tx-6)", background: helpMenu ? "color-mix(in srgb, var(--ink-lime) 12%, transparent)" : "transparent" }}
        >
          <HelpOutlineRoundedIcon sx={{ fontSize: 17 }} />
        </button>
        <button
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          onClick={onLogout}
          className="inline-flex cursor-pointer items-center justify-center rounded-chip p-[7px]"
          style={{ color: "var(--tx-6)" }}
        >
          <LogoutOutlinedIcon sx={{ fontSize: 17 }} />
        </button>

        {helpMenu && (
          <>
            <div className="fixed inset-0 z-35" onClick={() => setHelpMenu(false)} />
            {/* Colapsado el popover sale HACIA LA DERECHA, fuera del sidebar: anclado a los
                bordes de una columna de 64px quedaría de 40px de ancho y el texto ilegible. */}
            <div
              className="absolute z-40 overflow-hidden rounded-panel"
              style={compact
                ? { bottom: 8, left: "calc(100% + 8px)", width: 260, background: "var(--card)", border: "1px solid var(--bd-strong)", boxShadow: "var(--elev-1)" }
                : { bottom: 58, right: 12, left: 12, background: "var(--card)", border: "1px solid var(--bd-strong)", boxShadow: "var(--elev-1)" }}
            >
              <div className="px-3.5 py-[11px] text-[10px] tracking-[.08em]" style={{ fontFamily: "'IBM Plex Mono'", color: "var(--tx-6)", borderBottom: "1px solid var(--bd-soft)" }}>AYUDA</div>
              <button onClick={() => { setHelpMenu(false); help.onStartTour() }} className="flex w-full items-center gap-[11px] px-3.5 py-3 text-left">
                <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--ink-lime) 13%, transparent)", color: "var(--ink-lime)" }}><PlayArrowOutlinedIcon sx={{ fontSize: 16 }} /></span>
                <span style={{ lineHeight: 1.25 }}>
                  <span className="block text-[13px] font-semibold" style={{ color: "var(--tx)" }}>Ver guía interactiva</span>
                  <span className="block text-[11px]" style={{ color: "var(--tx-5)" }}>Tour rápido por la app</span>
                </span>
              </button>
              <a {...externalPageProps(help.guideHref)} onClick={() => setHelpMenu(false)} className="flex items-center gap-[11px] px-3.5 py-3" style={{ textDecoration: "none", borderTop: "1px solid var(--bd-soft)" }}>
                <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--ink-blue) 16%, transparent)", color: "var(--ink-blue)" }}><MenuBookOutlinedIcon sx={{ fontSize: 16 }} /></span>
                <span style={{ lineHeight: 1.25 }}>
                  <span className="block text-[13px] font-semibold" style={{ color: "var(--tx)" }}>{help.guideLabel}</span>
                  <span className="block text-[11px]" style={{ color: "var(--tx-5)" }}>{help.guideSubtitle}</span>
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
