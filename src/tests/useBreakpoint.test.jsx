import { renderHook, act } from "@testing-library/react"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { useBreakpoint, BREAKPOINTS } from "@hooks/useBreakpoint"

// matchMedia controlable. El de setup.js devuelve `matches:false` a todo, así que no sirve para
// probar breakpoints: con él los tres tamaños darían el mismo resultado y el test pasaría en verde
// sin haber probado nada. Este evalúa de verdad `(max-width: Npx)` / `(min-width: Npx)` contra un
// ancho que el test mueve, y notifica a los listeners como lo hace el navegador en un resize.
const instalarMatchMedia = () => {
  let ancho = 1440
  const listeners = new Set()

  const evaluar = (query) => {
    const max = query.match(/max-width:\s*(\d+)px/)
    const min = query.match(/min-width:\s*(\d+)px/)
    if (max) return ancho <= Number(max[1])
    if (min) return ancho >= Number(min[1])
    return false
  }

  window.matchMedia = (query) => {
    const mql = {
      media: query,
      get matches() { return evaluar(query) },
      addEventListener: (_evt, cb) => { listeners.add({ cb, mql }) },
      removeEventListener: (_evt, cb) => { [...listeners].forEach((l) => l.cb === cb && listeners.delete(l)) },
      addListener: (cb) => { listeners.add({ cb, mql }) },
      removeListener: (cb) => { [...listeners].forEach((l) => l.cb === cb && listeners.delete(l)) },
      dispatchEvent: () => false,
      onchange: null,
    }
    return mql
  }

  return {
    setAncho(px) {
      ancho = px
      listeners.forEach(({ cb, mql }) => cb({ matches: mql.matches, media: mql.media }))
    },
    cantidadDeListeners: () => listeners.size,
  }
}

describe("useBreakpoint", () => {
  let mm
  const original = window.matchMedia

  beforeEach(() => { mm = instalarMatchMedia() })
  afterEach(() => { window.matchMedia = original; vi.restoreAllMocks() })

  it("expone los cortes que usa el CSS, para que no haya dos verdades", () => {
    // Si estos números se despegan de las media queries de index.css, el layout y la lógica
    // pueden discrepar EN EL BORDE: el CSS oculta el sidebar y el JS sigue creyendo que está.
    expect(BREAKPOINTS).toEqual({ mobile: 767, tablet: 1023 })
  })

  it("a 390px reporta mobile", () => {
    mm.setAncho(390)
    const { result } = renderHook(() => useBreakpoint())
    expect(result.current.isMobile).toBe(true)
    expect(result.current.isTablet).toBe(false)
    expect(result.current.isDesktop).toBe(false)
  })

  it("a 768px reporta tablet, no mobile", () => {
    // El borde exacto importa: 768 es el primer ancho que YA no es mobile (max-width:767px).
    mm.setAncho(768)
    const { result } = renderHook(() => useBreakpoint())
    expect(result.current.isMobile).toBe(false)
    expect(result.current.isTablet).toBe(true)
    expect(result.current.isDesktop).toBe(false)
  })

  it("a 1024px reporta desktop, no tablet", () => {
    mm.setAncho(1024)
    const { result } = renderHook(() => useBreakpoint())
    expect(result.current.isTablet).toBe(false)
    expect(result.current.isDesktop).toBe(true)
  })

  it("reacciona al resize sin necesidad de remontar", () => {
    mm.setAncho(1440)
    const { result } = renderHook(() => useBreakpoint())
    expect(result.current.isDesktop).toBe(true)

    act(() => mm.setAncho(390))
    expect(result.current.isMobile).toBe(true)
    expect(result.current.isDesktop).toBe(false)

    act(() => mm.setAncho(900))
    expect(result.current.isTablet).toBe(true)
  })

  it("da un layout compacto tanto en mobile como en tablet", () => {
    // `isCompact` es lo que consultan los componentes que solo necesitan saber si hay
    // espacio o no, sin distinguir entre teléfono y tablet.
    mm.setAncho(390)
    const mobile = renderHook(() => useBreakpoint())
    expect(mobile.result.current.isCompact).toBe(true)

    mm.setAncho(900)
    const tablet = renderHook(() => useBreakpoint())
    expect(tablet.result.current.isCompact).toBe(true)

    mm.setAncho(1440)
    const desktop = renderHook(() => useBreakpoint())
    expect(desktop.result.current.isCompact).toBe(false)
  })

  it("suelta los listeners al desmontar", () => {
    mm.setAncho(390)
    const { unmount } = renderHook(() => useBreakpoint())
    expect(mm.cantidadDeListeners()).toBeGreaterThan(0)
    unmount()
    expect(mm.cantidadDeListeners()).toBe(0)
  })

  it("no explota si matchMedia no existe (Electron viejo, SSR)", () => {
    window.matchMedia = undefined
    const { result } = renderHook(() => useBreakpoint())
    // Sin forma de medir, asume desktop: es el layout que la app ya tenía y el que no recorta nada.
    expect(result.current.isDesktop).toBe(true)
    expect(result.current.isMobile).toBe(false)
  })
})
