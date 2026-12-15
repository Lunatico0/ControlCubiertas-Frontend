import { render, screen, within, waitFor } from '@testing-library/react'
import ApiContext from '@context/apiContext'
import TireDrawer from '@components/Operativa/TireDrawer'
import { setStatusCatalog, buildStatusMeta } from '@components/Operativa/status'
import { fetchTireById } from '@api/tires'
import { autorDeEntrada } from '@utils/historialAutor'

// Autoría del historial: cada entrada del timeline dice quién la hizo. Las entradas viejas, sin
// `user`, o con solo el id (token anterior al claim `name`), dicen "Sin registro": nunca un
// nombre inventado, y nunca rompen el render.

vi.mock('@api/tires', () => ({ fetchTireById: vi.fn() }))
vi.mock('@api/vehicles', () => ({ fetchVehiclePositions: vi.fn(() => Promise.resolve({ positions: [] })) }))
vi.mock('@hooks/useTireAction', () => ({ useTireAction: () => ({ execute: vi.fn(), isSubmitting: false }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn(), isPrinting: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

const ESTADOS = [
  { name: 'Nueva', role: 'initial' },
  { name: 'Descartada', role: 'discard' },
]
const F = (mes) => new Date(Date.UTC(2026, mes - 1, 10)).toISOString()
const entrada = (id, type, mes, extra = {}) => ({ _id: id, type, date: F(mes), status: 'Nueva', flag: false, ...extra })

const montar = async (tire) => {
  fetchTireById.mockResolvedValue(tire)
  const value = {
    tires: {},
    orders: {},
    data: { vehicles: [], statuses: ESTADOS, stockScale: ['Nueva'], discardStatus: 'Descartada', recapStatus: null },
  }
  render(
    <ApiContext.Provider value={value}>
      <TireDrawer tireId={tire._id} onClose={() => {}} />
    </ApiContext.Provider>,
  )
  await waitFor(() => expect(screen.queryByText('Cargando…')).toBeNull())
}

beforeEach(() => setStatusCatalog(buildStatusMeta(ESTADOS)))

describe('autorDeEntrada', () => {
  it('devuelve el nombre del snapshot', () => {
    expect(autorDeEntrada({ user: { id: 'u1', name: 'Ana Operaria' } })).toBe('Ana Operaria')
  })

  it.each([
    ['sin user', {}],
    ['user null', { user: null }],
    ['solo id (token viejo)', { user: { id: 'u1' } }],
    ['nombre en blanco', { user: { id: 'u1', name: '   ' } }],
    ['entrada undefined', undefined],
  ])('"Sin registro" para %s', (_, h) => {
    expect(autorDeEntrada(h)).toBe('Sin registro')
  })
})

describe('timeline con autoría', () => {
  it('muestra el autor de cada entrada y "Sin registro" en las viejas', async () => {
    await montar({
      _id: 't1', code: 7, serialNumber: 'SN-1', status: 'Nueva', vehicle: null, createdAt: F(1),
      history: [
        entrada('h1', 'Alta', 1), // vieja: sin autor
        entrada('h2', 'Estado', 2, { status: 'Descartada', user: { id: 'u1', name: 'Ana Operaria' } }),
      ],
    })

    const nueva = screen.getByText('Baja definitiva').parentElement
    expect(within(nueva).getByText('Por Ana Operaria')).toBeInTheDocument()
    const vieja = screen.getByText('Ingreso a stock').parentElement
    expect(within(vieja).getByText('Sin registro')).toBeInTheDocument()
  })
})
