import { render, screen, waitFor } from '@testing-library/react'
import ApiContext from '@context/apiContext'
import TireDrawer from '@components/Operativa/TireDrawer'
import { setStatusCatalog, buildStatusMeta } from '@components/Operativa/status'
import { fetchTireById } from '@api/tires'

// Arnés común de los tests del TireDrawer con el useTireAction REAL: lo que se mockea es la
// capa de API (tires.*) y el toast. El test que lo use tiene que declarar los vi.mock de
// '@api/tires', '@api/vehicles', '@hooks/usePrint' y '@utils/toast'.
export const ESTADOS = [
  { name: 'Nueva', role: 'initial' },
  { name: '1er Recapado', role: 'stock' },
  { name: '2do Recapado', role: 'stock' },
  { name: '3er Recapado', role: 'stock' },
  { name: 'A recapar', role: 'recap' },
  { name: 'Descartada', role: 'discard' },
]

export const dataBase = {
  vehicles: [],
  statuses: ESTADOS,
  stockScale: ['Nueva', '1er Recapado', '2do Recapado', '3er Recapado'],
  discardStatus: 'Descartada',
  recapStatus: 'A recapar',
}

export const montarTireDrawer = async (tire, { tires = {}, data = {}, utils = {}, props = {} } = {}) => {
  setStatusCatalog(buildStatusMeta(ESTADOS))
  fetchTireById.mockResolvedValue(tire)
  const value = {
    tires,
    orders: {},
    utils,
    data: { ...dataBase, ...data },
  }
  render(
    <ApiContext.Provider value={value}>
      <TireDrawer tireId={tire._id} onClose={() => {}} {...props} />
    </ApiContext.Provider>,
  )
  await waitFor(() => expect(screen.queryByText('Cargando…')).toBeNull())
}
