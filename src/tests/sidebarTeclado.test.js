import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Tablet Android con el teclado abierto: la ventana se achica, los hijos del aside (flex columna)
// se comprimen y los botones de abajo se pisan con "Actualizar". La zona de arriba (logo, nav,
// updater, tema) tiene que scrollear por su cuenta, con hijos que no se encogen, y el perfil
// queda fijo abajo FUERA de esa zona (su popover de ayuda sale del aside y no puede recortarse).
const src = readFileSync(resolve(__dirname, '../components/Layout/AppSidebar.jsx'), 'utf8')

describe('AppSidebar con el teclado abierto', () => {
  it('la zona superior scrollea y no se comprime', () => {
    expect(src).toMatch(/data-sidebar-scroll[^>]*className="[^"]*min-h-0[^"]*overflow-y-auto/s)
  })
  it('el aside no recorta su popover (sin overflow propio)', () => {
    const aside = src.match(/<aside className=\{`([^`]*)`\}/)[1]
    expect(aside).not.toMatch(/overflow/)
  })
  it('el bloque del updater no se encoge', () => {
    expect(src).toMatch(/mt-auto flex shrink-0 flex-col/)
  })
})
