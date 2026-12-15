import { render, screen } from '@testing-library/react'
import ScreenHeader from '@components/common/ScreenHeader'

// Prueba en la tablet Xiaomi (2026-12-15), vertical a 800px: rail de 64px + título + conteo +
// "Configurar ejes (10)" + "Nuevo vehículo" + ViewToggle no entraban en la fila, y el toggle
// quedaba pegado y cortado contra el borde derecho. En tablet el primario usa el label corto.
vi.mock('@hooks/useBreakpoint', () => ({
  useBreakpoint: () => ({ isMobile: false, isTablet: true, isDesktop: false, isCompact: true }),
}))

describe('ScreenHeader en tablet', () => {
  it('muestra el label corto del primario y conserva el nombre accesible completo', () => {
    render(<ScreenHeader title="Vehículos" primaryAction={{ label: 'Nuevo vehículo', shortLabel: 'Nuevo', onClick: () => {} }} />)
    const boton = screen.getByRole('button', { name: 'Nuevo vehículo' })
    expect(boton).toHaveTextContent(/^Nuevo$/)
  })

  it('sin label corto muestra el label completo', () => {
    render(<ScreenHeader title="X" primaryAction={{ label: 'Alta de cubierta', onClick: () => {} }} />)
    expect(screen.getByRole('button', { name: 'Alta de cubierta' })).toHaveTextContent('Alta de cubierta')
  })
})
