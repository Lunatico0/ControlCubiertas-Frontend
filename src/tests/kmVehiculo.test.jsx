import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import ApiContext from '@context/apiContext'
import VehicleDrawer from '@components/Operativa/VehicleDrawer'

// Q4: "Registrar km" en el drawer del vehículo.

const auth = { kmDown: false }
vi.mock('@context/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'X', permissions: auth.kmDown ? ['vehicles.view', 'vehicles.km', 'vehicles.kmDown'] : ['vehicles.view', 'vehicles.km'] } }),
}))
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
import { fetchVehicleHistory, updateVehicleKilometers } from '@api/vehicles'

const v = { _id: 'v1', mobile: 'M-10', licensePlate: 'AB123CD', brand: 'Scania', type: 'Camión', axles: [], kilometers: 1000 }
const item = { v, positions: [], hasAxles: false, countLabel: '0 cubiertas', countColor: 'red', tipoColor: 'blue', tipoBg: 'blue', kmLabel: '1.000 km' }
const replaceVehicleInList = vi.fn()

const renderDrawer = () => render(
  <ApiContext.Provider value={{ data: { plateSep: '-' }, utils: { replaceVehicleInList } }}>
    <VehicleDrawer item={item} onClose={vi.fn()} onNavigate={vi.fn()} />
  </ApiContext.Provider>
)
const campoKm = () => screen.getByLabelText(/Kilómetros/i)
const escribir = (el, value) => fireEvent.change(el, { target: { value } })
const registrar = () => fireEvent.click(screen.getByRole('button', { name: /Registrar km/i }))

describe('Q4 · registrar km', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    auth.kmDown = false
    fetchVehicleHistory.mockResolvedValue([])
  })

  it('al abrir el vehículo el foco NO salta al campo de km (en la tablet abría el teclado)', () => {
    renderDrawer()
    expect(document.activeElement).not.toBe(screen.getByLabelText('Kilómetros'))
  })

  it('precarga el km actual', () => {
    renderDrawer()
    expect(campoKm()).toHaveValue(1000)
  })

  it('subir el km manda el PATCH sin motivo, refresca la lista y recarga el historial', async () => {
    updateVehicleKilometers.mockResolvedValue({ ...v, kilometers: 1500 })
    renderDrawer()
    escribir(campoKm(), '1500')
    registrar()
    await waitFor(() => expect(updateVehicleKilometers).toHaveBeenCalledWith('v1', { kilometers: 1500 }))
    await waitFor(() => expect(replaceVehicleInList).toHaveBeenCalledWith({ ...v, kilometers: 1500 }))
    await waitFor(() => expect(fetchVehicleHistory).toHaveBeenCalledTimes(2))
  })

  it('sin vehicles.kmDown, al bajar: avisa y NO manda', async () => {
    renderDrawer()
    escribir(campoKm(), '900')
    registrar()
    expect(await screen.findByText('No tenés permiso para bajar los km.')).toBeInTheDocument()
    expect(updateVehicleKilometers).not.toHaveBeenCalled()
  })

  it('con vehicles.kmDown, al bajar: pide Motivo obligatorio y lo manda', async () => {
    auth.kmDown = true
    updateVehicleKilometers.mockResolvedValue({ ...v, kilometers: 900 })
    renderDrawer()
    expect(screen.queryByLabelText(/Motivo/i)).not.toBeInTheDocument()
    escribir(campoKm(), '900')
    const motivo = screen.getByLabelText(/Motivo/i)
    registrar()
    expect(updateVehicleKilometers).not.toHaveBeenCalled()
    expect(await screen.findByText(/Indicá el motivo/i)).toBeInTheDocument()
    escribir(motivo, 'Error de carga')
    registrar()
    await waitFor(() => expect(updateVehicleKilometers).toHaveBeenCalledWith('v1', { kilometers: 900, reason: 'Error de carga' }))
  })

  it('un error del backend con field se pinta en el campo', async () => {
    updateVehicleKilometers.mockRejectedValue(Object.assign(new Error('Solo un administrador puede bajar los km.'), { status: 403, field: 'kilometers' }))
    renderDrawer()
    escribir(campoKm(), '1100')
    registrar()
    expect(await screen.findByText('Solo un administrador puede bajar los km.')).toBeInTheDocument()
    expect(campoKm()).toHaveAttribute('aria-invalid', 'true')
  })

  it('un valor vacío no se manda', () => {
    renderDrawer()
    escribir(campoKm(), '')
    registrar()
    expect(updateVehicleKilometers).not.toHaveBeenCalled()
  })
})
