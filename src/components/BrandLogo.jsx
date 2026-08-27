import { useTheme } from "@context/ThemeContext"
import tireOpsDark from "@/assets/TireOpsDark.svg"
import tireOpsLight from "@/assets/TireOpsLight.svg"
import tireOpsIconDark from "@/assets/TireOpsIconDark.svg"
import tireOpsIconLight from "@/assets/TireOpsIconLight.svg"

// Logo de marca TireOps (rueda + wordmark), theme-aware. El SVG "Dark" es para fondos
// oscuros (texto claro); el "Light" para fondos claros (texto oscuro) — el nombre = el
// tema donde se usa. variant fuerza uno ("dark"/"light"); "auto" (default) sigue el tema
// de la app. Los SVG se IMPORTAN (no se referencian por ruta absoluta): Vite resuelve la
// URL con el base correcto, así funciona en web (cualquier ruta) y en Electron (file://).
//
// iconOnly usa el isotipo sin wordmark: es lo que va en el sidebar colapsado de tablet y en la
// barra superior de mobile, donde el logo completo entraría a 64px de ancho y el texto quedaría
// ilegible. NO es un logo distinto — es el mismo, sin la parte que no se puede leer a ese tamaño.
const BrandLogo = ({ variant = "auto", height = 32, iconOnly = false, className, style, alt = "TireOps" }) => {
  const { isDarkMode } = useTheme()
  const dark = variant === "dark" || (variant === "auto" && isDarkMode)
  const src = iconOnly
    ? (dark ? tireOpsIconDark : tireOpsIconLight)
    : (dark ? tireOpsDark : tireOpsLight)
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={{ height, width: "auto", display: "block", ...style }}
    />
  )
}

export default BrandLogo
