import { useState } from "react"
import { useTheme } from "@context/ThemeContext"
import { externalPageProps } from "@utils/isElectron"
import { showDanger } from "@utils/toast"
// Variantes Outlined: es el set lineal de un solo grosor de trazo que usa el resto de la app.
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined"
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined"
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined"
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined"
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined"
import MoreHorizOutlinedIcon from "@mui/icons-material/MoreHorizOutlined"
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined"

// Barra de navegación INFERIOR para mobile (< 768px). Reemplaza al sidebar, que a 390px se
// comía dos tercios del ancho y dejaba el inventario recortado sin scroll.
//
// Por qué abajo y no una hamburguesa arriba: la operativa tiene TRES secciones entre las que se
// salta todo el día, y quien las usa está en el pañol con una mano ocupada y a veces con guantes.
// El pulgar llega al borde inferior; al ángulo superior izquierdo no. Una hamburguesa además
// esconde la navegación detrás de un toque extra, y acá el costo se paga cientos de veces por día.
// El panel de administración usa el patrón OPUESTO (drawer lateral) y no es una inconsistencia:
// tiene seis secciones que no entran en una barra, y se visita de a ratos desde un escritorio.
//
// Props:
//   items    — [{ key, label, icon, active, onClick }] hasta 4; el quinto lugar es "Más"
//   user     — { name, roleLabel, initials, avatarBg, avatarColor }
//   extra    — nodo opcional dentro de la hoja "Más" (acceso al panel admin en la operativa)
//   help     — { onStartTour, guideHref, guideLabel } para la hoja "Más"
//   onLogout — cierre de sesión
const MobileNav = ({ items, user, extra, help, onLogout }) => {
  const { isDarkMode, toggleTheme } = useTheme()
  const [sheet, setSheet] = useState(false)

  const masActivo = sheet

  // t149: mismo diálogo destructivo que el pie del sidebar; en el teléfono el misclick es más
  // probable todavía, y cerrar sesión pierde lo tipeado.
  const confirmarLogout = async () => {
    const ok = await showDanger({
      title: "¿Cerrar sesión?",
      text: "Si tenés un formulario a medio llenar, lo que escribiste se pierde.",
      confirmButtonText: "Sí, cerrar sesión",
    })
    if (ok) onLogout()
  }
  return (
    <>
      {/* Hoja inferior "Más": lo que en desktop vive al pie del sidebar (perfil, tema, ayuda,
          salir). Se abre por encima de la barra pero por debajo de drawers y diálogos (z 50). */}
      {sheet && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end" style={{ background: "var(--veil)" }} onClick={() => setSheet(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Más opciones"
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col gap-1 rounded-t-[var(--r-lg)] p-3 pb-[calc(12px+env(safe-area-inset-bottom))]"
            style={{ background: "var(--card)", borderTop: "1px solid var(--bd-strong)", animation: "dlgSlideIn .22s cubic-bezier(.22,1,.36,1)" }}
          >
            {/* Agarradera: la señal de que la hoja se cierra tirando hacia abajo. */}
            <span className="mx-auto mb-2 h-1 w-10 flex-none rounded-full" style={{ background: "var(--bd-hover)" }} />

            <div className="flex items-center gap-3 px-2 pb-3" style={{ borderBottom: "1px solid var(--bd-soft)" }}>
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-[13px] font-bold" style={{ background: user.avatarBg, color: user.avatarColor, fontFamily: "var(--font-display)" }}>
                {user.initials}
              </span>
              <span className="min-w-0 flex-1" style={{ lineHeight: 1.3 }}>
                <span className="block truncate text-[14px] font-semibold" style={{ color: "var(--tx)" }}>{user.name}</span>
                <span className="block text-[12.5px]" style={{ color: "var(--tx-5)" }}>{user.roleLabel}</span>
              </span>
            </div>

            {extra && <div onClick={() => setSheet(false)}>{extra}</div>}

            <SheetItem onClick={toggleTheme} icon={isDarkMode ? <DarkModeOutlinedIcon sx={{ fontSize: 19 }} /> : <LightModeOutlinedIcon sx={{ fontSize: 20 }} />} label={isDarkMode ? "Tema oscuro" : "Tema claro"} />
            {help?.onStartTour && (
              <SheetItem onClick={() => { setSheet(false); help.onStartTour() }} icon={<PlayArrowOutlinedIcon sx={{ fontSize: 19 }} />} label="Ver guía interactiva" tone="var(--ink-lime)" />
            )}
            {help?.guideHref && (
              <a {...externalPageProps(help.guideHref)} onClick={() => setSheet(false)} className="flex items-center gap-3 rounded-[var(--r-md)] px-3 py-3" style={{ textDecoration: "none", minHeight: 48 }}>
                <span className="inline-flex h-6 w-6 flex-none items-center justify-center" style={{ color: "var(--ink-blue)" }}><MenuBookOutlinedIcon sx={{ fontSize: 19 }} /></span>
                <span className="text-[14px] font-medium" style={{ color: "var(--tx)" }}>{help.guideLabel || "Guía completa"}</span>
              </a>
            )}
            <SheetItem onClick={confirmarLogout} icon={<LogoutOutlinedIcon sx={{ fontSize: 19 }} />} label="Cerrar sesión" tone="var(--ink-red)" />
          </div>
        </div>
      )}

      {/* La barra. `env(safe-area-inset-bottom)` deja libre la franja del gesto de inicio del
          iPhone: sin eso, el último tab queda debajo de la barra del sistema y no se puede tocar. */}
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-30 flex pb-[env(safe-area-inset-bottom)]"
        style={{ background: "var(--sidebar)", borderTop: "1px solid var(--bd)" }}
      >
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            aria-current={item.active ? "page" : undefined}
            /* 56px de alto: por encima del mínimo de 44 que pide WCAG 2.5.5 para área táctil,
               con margen para el guante. */
            className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 transition-colors"
            style={{ color: item.active ? "var(--ink-lime)" : "var(--tx-5)" }}
          >
            <span className="inline-flex h-6 w-6 items-center justify-center">{item.icon}</span>
            <span className="text-[12.5px]" style={{ fontWeight: item.active ? 600 : 500 }}>{item.label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSheet((v) => !v)}
          aria-expanded={sheet}
          aria-label="Más opciones"
          className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 transition-colors"
          style={{ color: masActivo ? "var(--ink-lime)" : "var(--tx-5)" }}
        >
          <span className="inline-flex h-6 w-6 items-center justify-center"><MoreHorizOutlinedIcon sx={{ fontSize: 22 }} /></span>
          <span className="text-[12.5px]" style={{ fontWeight: masActivo ? 600 : 500 }}>Más</span>
        </button>
      </nav>
    </>
  )
}

const SheetItem = ({ onClick, icon, label, tone }) => (
  <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-[var(--r-md)] px-3 py-3 text-left" style={{ minHeight: 48 }}>
    <span className="inline-flex h-6 w-6 flex-none items-center justify-center" style={{ color: tone || "var(--tx-4)" }}>{icon}</span>
    <span className="text-[14px] font-medium" style={{ color: "var(--tx)" }}>{label}</span>
  </button>
)

// Acceso al panel administrativo dentro de la hoja "Más" (solo lo ve un tenant-admin).
export const MobileAdminLink = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex w-full items-center gap-3 rounded-[var(--r-md)] px-3 py-3 text-left text-[14px] font-semibold"
    style={{ minHeight: 48, border: "1px solid color-mix(in srgb, var(--ink-lime) 45%, transparent)", background: "color-mix(in srgb, var(--ink-lime) 8%, transparent)", color: "var(--ink-lime)" }}
  >
    <span className="inline-flex h-6 w-6 flex-none items-center justify-center"><AdminPanelSettingsOutlinedIcon sx={{ fontSize: 20 }} /></span>
    Panel administrativo
  </button>
)

export default MobileNav
