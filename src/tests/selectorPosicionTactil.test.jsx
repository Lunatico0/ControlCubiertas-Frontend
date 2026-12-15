import { render, screen } from '@testing-library/react'
import SelectorPosicion from '@components/Operativa/SelectorPosicion.jsx'

// Prueba en la tablet Xiaomi (2026-12-15): cada rueda del selector medía 26x44px, angosta para
// el dedo. En pantallas táctiles (pointer: coarse) tiene que llegar a 44px de ancho.
describe('SelectorPosicion en pantalla táctil', () => {
  it('cada rueda tiene ancho táctil de 44px en pointer coarse', () => {
    render(<SelectorPosicion positions={[{ code: 'E1-I' }, { code: 'E1-D' }]} value={null} onChange={() => {}} />)
    const rueda = screen.getByRole('button', { name: 'Posición E1-I, libre' })
    expect(rueda.className).toMatch(/pointer-coarse:w-11/)
  })
})
