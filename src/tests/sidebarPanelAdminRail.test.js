import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Tablet en vertical (768-1023px): el aside es un rail de 80px. El acceso al Panel administrativo
// iba en un bloque `hidden lg:block`, asi que en portrait el administrador no podia entrar.
const sidebar = readFileSync(resolve(__dirname, '../components/Layout/AppSidebar.jsx'), 'utf8')
const layout = readFileSync(resolve(__dirname, '../components/Operativa/OperativaLayout.jsx'), 'utf8')

describe('Panel administrativo en el rail', () => {
  it('el bloque belowNav no se oculta bajo lg', () => {
    const bloque = sidebar.match(/\{belowNav && <div className=\{([^}]*)\}/)[1]
    expect(bloque).not.toMatch(/hidden/)
  })
  it('el boton admin conserva nombre accesible y su texto solo se oculta en el rail', () => {
    expect(layout).toMatch(/aria-label="Panel administrativo"/)
    expect(layout).toMatch(/<span className="hidden lg:inline">Panel administrativo<\/span>/)
  })
})
