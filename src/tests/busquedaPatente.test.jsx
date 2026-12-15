import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import ApiContext from '@context/apiContext'
import Vehiculos from '@components/Operativa/Vehiculos'

// S10: la patente se guarda canónica (AB123CD) pero el operario la tipea como la ve
// ("ab 123 cd", "AB-123-CD"). Antes comparaba el texto crudo y daba 0 resultados.

vi.mock('@context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Operario' }, isAdmin: false }) }))
vi.mock('@components/Operativa/status', async (orig) => {
  const real = await orig()
  return { ...real, useStatusCatalog: () => [], metaOf: () => ({ role: 'stock', level: 0, color: '#999' }) }
})

const VEHICLES = [
  { _id: 'v1', mobile: 'M-10', licensePlate: 'AB123CD', brand: 'Scania', type: 'Camión', axles: [], kilometers: 1000 },
  { _id: 'v2', mobile: 'M-20', licensePlate: 'AC456DE', brand: 'Volvo', type: 'Camión', axles: [], kilometers: 2000 },
]

const renderLista = () => render(
  <ApiContext.Provider value={{ ui: { loading: false }, data: { vehicles: VEHICLES, tires: [], plateSep: '-' }, utils: {} }}>
    <MemoryRouter initialEntries={['/vehiculos']}>
      <Routes>
        <Route path="/" element={<Outlet context={{ onNavigate: vi.fn() }} />}>
          <Route path="vehiculos" element={<Vehiculos />} />
        </Route>
      </Routes>
    </MemoryRouter>
  </ApiContext.Provider>
)

const buscar = (texto) => fireEvent.change(screen.getByPlaceholderText(/Buscar móvil, patente o marca/i), { target: { value: texto } })

describe('S10 · búsqueda por patente tal como se ve', () => {
  it.each(['ab 123 cd', 'AB-123-CD', 'ab123cd', 'AB123'])('"%s" encuentra el vehículo', (texto) => {
    renderLista()
    buscar(texto)
    expect(screen.getByLabelText('Vehículo M-10')).toBeInTheDocument()
    expect(screen.queryByLabelText('Vehículo M-20')).not.toBeInTheDocument()
  })

  it('sigue buscando por móvil y por marca con el texto crudo', () => {
    renderLista()
    buscar('m-20')
    expect(screen.getByLabelText('Vehículo M-20')).toBeInTheDocument()
    expect(screen.queryByLabelText('Vehículo M-10')).not.toBeInTheDocument()
    buscar('scania')
    expect(screen.getByLabelText('Vehículo M-10')).toBeInTheDocument()
  })

  it('un texto de solo símbolos no matchea todas las patentes (normaliza a vacío)', () => {
    renderLista()
    buscar('..')
    expect(screen.queryByLabelText('Vehículo M-10')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Vehículo M-20')).not.toBeInTheDocument()
  })
})
