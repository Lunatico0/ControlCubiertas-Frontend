import { useState, useEffect, useCallback } from "react"

// Cortes de layout. Son los MISMOS números que las media queries de index.css, a propósito:
// el CSS decide qué se ve y este hook decide qué se monta, y si se despegan aparecen estados
// imposibles justo en el borde (el CSS esconde el sidebar y el JS sigue creyendo que está,
// así que nadie renderiza la navegación y la app queda sin menú a 767px).
//
//   <= 767   mobile   → sin sidebar; la navegación baja a una barra inferior
//   768-1023 tablet   → sidebar colapsado a íconos (64px)
//   >= 1024  desktop  → sidebar completo (256px)
export const BREAKPOINTS = { mobile: 767, tablet: 1023 }

const Q_MOBILE = `(max-width: ${BREAKPOINTS.mobile}px)`
const Q_TABLET = `(max-width: ${BREAKPOINTS.tablet}px)`

const soportado = () => typeof window !== "undefined" && typeof window.matchMedia === "function"

// Sin matchMedia (Electron viejo, jsdom sin mock, un render de servidor) se asume DESKTOP: es el
// layout que la app ya tenía y el único que no esconde nada. Fallar hacia mobile dejaría a un
// usuario de escritorio con la barra inferior y sin sidebar por un problema de detección.
const medir = () => {
  if (!soportado()) return { isMobile: false, isTablet: false }
  return {
    isMobile: window.matchMedia(Q_MOBILE).matches,
    isTablet: window.matchMedia(Q_TABLET).matches && !window.matchMedia(Q_MOBILE).matches,
  }
}

/**
 * Breakpoint actual, reactivo al resize y a rotar la tablet.
 *
 * Se usa SOLO cuando el layout cambia de estructura (qué componente se monta): la barra inferior
 * en vez del sidebar, una tabla que pasa a tarjetas, un drawer que se vuelve pantalla. Para lo
 * que es puro estilo — un padding, una grilla, un tamaño de fuente — va Tailwind (`md:`, `lg:`),
 * que no cuesta un render de React ni un listener.
 *
 * @returns {{isMobile:boolean, isTablet:boolean, isDesktop:boolean, isCompact:boolean}}
 *   isCompact = mobile o tablet, para el caso común de "hay poco espacio" sin distinguir cuál.
 */
export const useBreakpoint = () => {
  const [bp, setBp] = useState(medir)

  const revisar = useCallback(() => {
    // Se compara antes de setear: un resize horizontal dispara el listener en cada píxel, y sin
    // esto cada uno de esos píxeles sería un re-render del shell entero con todas sus pantallas.
    setBp((actual) => {
      const siguiente = medir()
      return actual.isMobile === siguiente.isMobile && actual.isTablet === siguiente.isTablet
        ? actual
        : siguiente
    })
  }, [])

  useEffect(() => {
    if (!soportado()) return
    const mqlMobile = window.matchMedia(Q_MOBILE)
    const mqlTablet = window.matchMedia(Q_TABLET)

    // addEventListener("change") es lo moderno; addListener es el fallback para WebKit viejo
    // (Safari < 14, que todavía aparece en tablets de taller que nadie actualiza).
    const suscribir = (mql) => {
      if (mql.addEventListener) { mql.addEventListener("change", revisar); return () => mql.removeEventListener("change", revisar) }
      mql.addListener(revisar)
      return () => mql.removeListener(revisar)
    }

    const limpiar = [suscribir(mqlMobile), suscribir(mqlTablet)]
    revisar() // el ancho pudo cambiar entre el primer render y el efecto
    return () => limpiar.forEach((fn) => fn())
  }, [revisar])

  const isDesktop = !bp.isMobile && !bp.isTablet
  return { ...bp, isDesktop, isCompact: bp.isMobile || bp.isTablet }
}

export default useBreakpoint
