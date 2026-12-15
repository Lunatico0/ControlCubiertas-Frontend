import { screen } from '@testing-library/react'
import { fetchTireById } from '@api/tires'
import { montarTireDrawer } from './helpers/drawerHarness'

// S6 front: Deshacer vive en la ÚLTIMA entrada efectiva, aunque sea "Corrección-*" (si no, una
// asignación corregida no se puede deshacer nunca). La original corregida queda marcada y sin
// botones. Las entradas anuladas no se muestran.

vi.mock('@api/tires', () => ({ fetchTireById: vi.fn() }))
vi.mock('@api/vehicles', () => ({ fetchVehiclePositions: vi.fn(() => Promise.resolve({ positions: [] })) }))
vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }), default: () => ({ print: vi.fn().mockResolvedValue(true) }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn(), isPrinting: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

beforeEach(() => fetchTireById.mockReset())

const F = (mes) => new Date(Date.UTC(2026, mes - 1, 10)).toISOString()
const M101 = { _id: 'v1', mobile: 'M-101' }
const e = (id, type, mes, extra = {}) => ({ _id: id, type, date: F(mes), status: 'Nueva', flag: false, receiptNumber: `0001-0000000${id.slice(-1)}`, ...extra })
const tire = (history) => ({ _id: 't1', code: 7, serialNumber: 'SN-1', status: 'Nueva', vehicle: M101, createdAt: F(1), history })

const corregida = [
  e('h1', 'Alta', 1),
  e('h2', 'Asignación', 2, { vehicle: M101, kmAlta: 100, flag: true }),
  e('h3', 'Corrección-Asignación', 3, { vehicle: M101, kmAlta: 120, flag: true, corrects: 'h2' }),
]

describe('S6 · Deshacer sobre la última entrada efectiva', () => {
  it('si la última efectiva es una Corrección-*, tiene Deshacer (y solo ella)', async () => {
    await montarTireDrawer(tire(corregida))

    expect(screen.getAllByRole('button', { name: /Deshacer/ })).toHaveLength(1)
    const bloque = screen.getByText('Corrección-Asignación').closest('div.min-w-0')
    expect(bloque.textContent).toMatch(/Deshacer/)
  })

  it('la entrada original corregida se marca como corregida y no ofrece acciones de edición', async () => {
    await montarTireDrawer(tire(corregida))

    const original = screen.getByText(/^Corregido: Montada/).closest('div.min-w-0')
    expect(original.textContent).not.toMatch(/Deshacer|Corregir/)
  })

  it('una Corrección-Alta no ofrece Deshacer (el alta no se deshace)', async () => {
    const h = [e('h1', 'Alta', 1), e('h2', 'Corrección-Alta', 2, { flag: true, corrects: 'h1' })]
    await montarTireDrawer({ ...tire(h), vehicle: null })

    expect(screen.queryByRole('button', { name: /Deshacer/ })).toBeNull()
  })

  it('las entradas anuladas no se muestran', async () => {
    const h = [e('h1', 'Alta', 1), e('h2', 'Asignación', 2, { vehicle: M101, kmAlta: 100, anulada: true }), e('h3', 'Desasignación', 3, { vehicle: M101, kmBaja: 200 })]
    await montarTireDrawer({ ...tire(h), vehicle: null })

    expect(screen.queryByText('Montada en M-101')).toBeNull()
    expect(screen.getByText('Desmontada del vehículo')).toBeInTheDocument()
  })
})
