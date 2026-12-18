import { render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'

// Tablet vertical (1600x2560): tres detalles que se vieron con la 2.5.5.

vi.mock('@hooks/useBreakpoint', () => ({ useBreakpoint: () => ({ isMobile: false, isTablet: true, isCompact: true }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn() }) }))
vi.mock('@hooks/useCan', () => ({ useCan: () => () => true }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))
vi.mock('@api/company', () => ({ getCompanyCached: vi.fn(() => Promise.resolve({})) }))
vi.mock('@api/admin', () => ({
  getReceipts: vi.fn(() => Promise.resolve({
    total: 1,
    items: [{
      id: 'r1', numero: '0001-00000042', tipo: 'Asignación', fecha: '2026-12-01T10:00:00Z',
      cubierta: { code: '12' }, position: 'Delantera izquierda', status: 'Sin recapar',
      usuario: 'administrador del taller',
    }],
  })),
}))
import Comprobantes from '@components/Portal/Comprobantes'
import { Y_AXIS_WIDTH, CHART_MARGIN } from '@components/Portal/Reportes'

describe('Comprobantes en tablet vertical', () => {
  it('usa tarjetas y no corta Detalle ni Usuario con "…" (sin truncate)', async () => {
    const { container } = render(<Comprobantes />)
    await waitFor(() => expect(screen.getByText('0001-00000042')).toBeInTheDocument())
    expect(container.querySelector('.truncate')).toBeNull()
    const detalle = screen.getByText(/Delantera izquierda/)
    expect(detalle.className).toMatch(/break-words/)
    expect(screen.getByText('administrador del taller').className).toMatch(/break-words/)
  })

  it('el número de comprobante no parte en dos líneas', async () => {
    render(<Comprobantes />)
    const numero = await screen.findByText('0001-00000042')
    expect(numero.className).toMatch(/whitespace-nowrap/)
  })
})

describe('Reportes: eje Y', () => {
  it('no mete el eje fuera del área (margen izquierdo >= 0) y le da lugar a "140k"', () => {
    expect(CHART_MARGIN.left).toBeGreaterThanOrEqual(0)
    expect(Y_AXIS_WIDTH).toBeGreaterThanOrEqual(48)
  })
})
