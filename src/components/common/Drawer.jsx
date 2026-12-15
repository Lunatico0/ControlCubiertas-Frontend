import { createPortal } from "react-dom"
import { useModalEscape } from "@hooks/useModalStack.js"
import { useFocusTrap } from "@hooks/useFocusTrap"
import { useTheme } from "@context/ThemeContext"

// Shell común de los drawers laterales de la operativa (overlay + panel deslizante desde la
// derecha). Unifica el markup repetido de AltaDrawer / EditarVehiculo / TireDrawer /
// VehicleDrawer y centraliza el cierre por Escape en el hook stack-aware useModalEscape
// (solo cierra el drawer que está ARRIBA del stack, con stopImmediatePropagation).
//
// Props:
//   onClose    — cierra el drawer (backdrop + Escape). Cada caller decide la lógica: TireDrawer
//                pasa un cierre action-aware; VehicleDrawer uno guardado por !showReconfig.
//   background — color de fondo del panel (default var(--card); VehicleDrawer usa var(--elev)).
//   backdrop   — color del velo (default rgba(0,0,0,.45); VehicleDrawer usa rgba(4,5,6,.55)).
//   maxWidth   — ancho máximo del panel (default 460px; Editar 440px, Vehículo 480px).
//   onSubmit   — opcional: accion de envio. Con esto, Enter en un input del panel envia el
//                formulario. Los formularios de la operativa no son <form> (los campos viven en
//                divs), asi que sin esto Enter no hacia absolutamente nada y habia que ir al
//                boton con el mouse. Enter sobre un boton o dentro de un textarea no lo dispara.
//   z          — z-index del overlay (default 50; VehicleDrawer usa 40).
//   animation  — animación de entrada del panel (default opDrawerIn var(--t-fast) var(--t-ease)).
//   children   — contenido del panel (header + cuerpo; cada drawer arma el suyo).
const Drawer = ({
  onClose,
  onSubmit,
  background = "var(--card)",
  backdrop = "var(--veil)",
  maxWidth = "460px",
  z = 50,
  animation = "opDrawerIn var(--t-fast) var(--t-ease)",
  children,
}) => {
  useModalEscape(onClose)
  // Atrapa el foco en el panel: autofocus al primer campo, Tab circular y devolucion del foco
  // al cerrar. Antes el foco quedaba en el disparador y habia que tabular por todo el fondo.
  const panelRef = useFocusTrap()
  // Con `?.`: el tema se usa solo para re-declarar data-app-theme al salir del árbol del shell.
  // Si el componente se monta sin ThemeProvider (un test que prueba el focus trap y nada más),
  // no tiene por qué reventar por un detalle cosmético — omite el atributo y hereda.
  const tema = useTheme?.()

  const onKeyDown = (e) => {
    if (e.key !== "Enter" || !onSubmit) return
    if (e.target.tagName !== "INPUT") return // los botones ya responden a Enter y el textarea escribe
    e.preventDefault()
    onSubmit()
  }

  // PORTAL a <body>, no render en el árbol del shell. El drawer se montaba dentro del contenedor
  // de contenido, que lleva `relative z-[1]`: ese z-index crea un stacking context, así que el
  // z-50 del drawer solo competía DENTRO de él y no contra los hermanos de ese contenedor. En
  // mobile eso significaba que la barra superior (z-2) y la navegación inferior (z-30) se dibujaban
  // ENCIMA del drawer: el título de la cubierta quedaba tapado por el logo y la barra de tabs
  // seguía clickeable sobre un panel que es modal. Es el mismo motivo por el que common/Modal
  // tiene su prop `portal`.
  //
  // Al salir del shell se pierde el `data-app-theme`, que es lo que resuelve los tokens de tema,
  // así que se vuelve a declarar acá (igual que en common/Modal y DialogHost).
  return createPortal(
    <div
      data-app-theme={tema ? (tema.isDarkMode ? "dark" : "light") : undefined}
      className="fixed inset-0 flex justify-end"
      style={{ zIndex: z, background: backdrop, fontFamily: "var(--font-sans)" }}
      onClick={onClose}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
        /* `op-drawer` (index.css) suelta el maxWidth en mobile para que el panel tome la pantalla
           entera. Va por clase y no por `max-md:max-w-none` porque el maxWidth llega en el style
           inline de cada caller, y solo una regla con !important le gana a eso. */
        className="op-drawer flex h-full w-full flex-col"
        style={{ maxWidth, background, borderLeft: "1px solid var(--bd)", animation }}
      >
        {children}
      </aside>
    </div>,
    document.body,
  )
}

export default Drawer
