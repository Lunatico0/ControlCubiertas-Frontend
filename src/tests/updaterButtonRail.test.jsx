import { render, screen } from '@testing-library/react'
import UpdaterButton from '@components/Updater/UpdaterButton'

// En el rail (tablet, 64px) "Actualizar" quedaba cortado: el texto se apila bajo el ícono y la
// versión se oculta; desde lg (sidebar completo) vuelve la fila con ícono, texto y versión.
describe('UpdaterButton en el rail', () => {
  it('apila ícono y texto en el rail y los pone en fila desde lg', () => {
    render(<UpdaterButton current="2.5.3" bip={false} onClick={() => {}} />)
    const btn = screen.getByRole('button')
    expect(btn.className).toMatch(/flex-col/)
    expect(btn.className).toMatch(/lg:flex-row/)
    expect(screen.getByText('Actualizar')).toBeTruthy()
  })
  it('la versión sólo se ve en el sidebar completo', () => {
    render(<UpdaterButton current="2.5.3" bip={false} onClick={() => {}} />)
    expect(screen.getByText('v2.5.3').className).toMatch(/hidden[^"]*lg:inline/)
  })
  it('en el drawer (compact=false) no se apila', () => {
    render(<UpdaterButton current="2.5.3" bip={false} onClick={() => {}} compact={false} />)
    expect(screen.getByRole('button').className).not.toMatch(/flex-col/)
  })
})

// "Actualizar" a 11px mide ~52px: no entra en el botón de un rail de 64px (48px menos borde y padding).
describe('rail del sidebar', () => {
  it('es de 80px (w-20) para que entre la palabra completa', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const src = readFileSync(resolve(__dirname, '../components/Layout/AppSidebar.jsx'), 'utf8')
    expect(src).toMatch(/hidden w-20 md:flex lg:w-64/)
  })
})
