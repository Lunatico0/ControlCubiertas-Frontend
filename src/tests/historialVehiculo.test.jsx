import { render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import ApiContext from '@context/apiContext'
import VehicleDrawer from '@components/Operativa/VehicleDrawer'

// Q5: el drawer del vehículo muestra su historial (GET /vehicles/:id/history).

vi.mock('@context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Operario' }, isAdmin: false }) }))
vi.mock('@components/Operativa/status', async (orig) => {
  const real = await orig()
  return { ...real, useStatusCatalog: () => [], metaOf: () => ({ role: 'stock', level: 0, color: '#999' }) }
})
vi.mock('@api/vehicles', () => ({
  fetchVehicleHistory: vi.fn(),
  setVehicleService: vi.fn(),
  updateVehicleKilometers: vi.fn(),
  fetchVehicleById: vi.fn(),
}))
import { fetchVehicleHistory } from '@api/vehicles'

const v = { _id: 'v1', mobile: 'M-10', licensePlate: 'AB123CD', brand: 'Scania', type: 'Camión', axles: [], kilometers: 1000 }
const item = { v, positions: [], hasAxles: false, countLabel: '0 cubiertas', countColor: 'red', tipoColor: 'blue', tipoBg: 'blue', kmLabel: '1.000 km' }

const renderDrawer = () => render(
  <ApiContext.Provider value={{ data: { plateSep: '-' }, utils: { replaceVehicleInList: vi.fn() } }}>
    <VehicleDrawer item={item} onClose={vi.fn()} onNavigate={vi.fn()} />
  </ApiContext.Provider>
)

describe('Q5 · historial del vehículo', () => {
  beforeEach(() => vi.clearAllMocks())

  it('pide el historial del vehículo y lo muestra con tipo, cambios legibles, motivo y autor', async () => {
    fetchVehicleHistory.mockResolvedValue([
      { _id: 'h1', vehicle: 'v1', date: '2026-12-10T12:00:00.000Z', type: 'Edición', changes: [{ field: 'licensePlate', antes: 'AB123CD', despues: 'AC456DE' }], user: { id: 'u1', name: 'Marta' } },
      { _id: 'h2', vehicle: 'v1', date: '2026-12-09T12:00:00.000Z', type: 'Km', changes: [{ field: 'kilometers', antes: 1200, despues: 1000 }], reason: 'Error de carga' },
    ])
    renderDrawer()
    expect(fetchVehicleHistory).toHaveBeenCalledWith('v1')
    expect(screen.getByText(/Historial del vehículo/i)).toBeInTheDocument()
    expect(await screen.findByText('Patente: AB123CD → AC456DE')).toBeInTheDocument()
    expect(screen.getByText('Edición')).toBeInTheDocument()
    expect(screen.getByText('Por Marta')).toBeInTheDocument()
    expect(screen.getByText(/Km: 1200 → 1000/)).toBeInTheDocument()
    expect(screen.getByText(/Error de carga/)).toBeInTheDocument()
    expect(screen.getByText('Sin registro')).toBeInTheDocument()
  })

  it('muestra el estado de carga y después el vacío', async () => {
    fetchVehicleHistory.mockResolvedValue([])
    renderDrawer()
    expect(screen.getByText(/Cargando historial/i)).toBeInTheDocument()
    expect(await screen.findByText('Sin movimientos registrados todavía')).toBeInTheDocument()
  })

  it('si falla la carga lo dice, sin afirmar que está vacío', async () => {
    fetchVehicleHistory.mockRejectedValue(new Error('x'))
    renderDrawer()
    await waitFor(() => expect(screen.getByText(/No se pudo cargar el historial/i)).toBeInTheDocument())
    expect(screen.queryByText('Sin movimientos registrados todavía')).not.toBeInTheDocument()
  })
})
