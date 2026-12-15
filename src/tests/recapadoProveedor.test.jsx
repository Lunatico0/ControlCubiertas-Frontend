import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fetchTireById } from '@api/tires'
import { ubicacionDe, enDeposito, setStatusCatalog, buildStatusMeta } from '@components/Operativa/status'
import { todayLocal } from '@utils/date'
import { montarTireDrawer, ESTADOS } from './helpers/drawerHarness'

// Q2: el recapado se manda a una recapadora externa y hasta hoy no quedaba registrado a quién,
// cuándo ni cuánto. Y una cubierta en la recapadora figuraba "En depósito".

vi.mock('@api/tires', () => ({ fetchTireById: vi.fn() }))
vi.mock('@api/vehicles', () => ({ fetchVehiclePositions: vi.fn(() => Promise.resolve({ positions: [] })) }))
vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }), default: () => ({ print: vi.fn().mockResolvedValue(true) }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn(), isPrinting: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

beforeEach(() => { setStatusCatalog(buildStatusMeta(ESTADOS)); fetchTireById.mockReset() })

const base = { _id: 't1', code: 7, serialNumber: 'SN-1', brand: 'Michelin', size: '295', pattern: 'XZE', kilometers: 0, createdAt: '2026-01-01T12:00:00', history: [] }
const respuesta = (t) => ({ tire: t, receiptNumber: '0001-00000001' })
const ultimoBoton = (nombre) => screen.getAllByRole('button', { name: nombre }).at(-1)

describe('Q2 · ubicación de una cubierta a recapar', () => {
  it('rol recap con proveedor y sin terminar: "En recapadora · <proveedor>"', () => {
    const t = { status: 'A recapar', vehicle: null, recapado: { proveedor: 'Recauchutados Sur', enviadaEl: '2026-12-01' } }
    expect(ubicacionDe(t).label).toBe('En recapadora · Recauchutados Sur')
  })

  it('rol recap sin envío registrado: "A recapar"', () => {
    expect(ubicacionDe({ status: 'A recapar', vehicle: null }).label).toBe('A recapar')
  })

  it('rol recap con proveedor pero YA terminada: no dice que está en la recapadora', () => {
    const t = { status: 'A recapar', vehicle: null, recapado: { proveedor: 'X', terminadaEl: '2026-12-05' } }
    expect(ubicacionDe(t).label).not.toMatch(/En recapadora/)
  })

  it('el nombre del estado de recap lo pone el tenant: se usa el rol, no el nombre', () => {
    setStatusCatalog(buildStatusMeta([{ name: 'Nueva', role: 'initial' }, { name: 'Con el recapador', role: 'recap' }, { name: 'Baja', role: 'discard' }]))
    expect(ubicacionDe({ status: 'Con el recapador', vehicle: null }).label).toBe('A recapar')
  })
})

describe('Q2 · "En depósito" no cuenta las que están en la recapadora', () => {
  it('enDeposito: sin vehículo y que no sea de rol recap', () => {
    expect(enDeposito({ status: 'Nueva', vehicle: null })).toBe(true)
    expect(enDeposito({ status: 'A recapar', vehicle: null })).toBe(false)
    expect(enDeposito({ status: 'Nueva', vehicle: { _id: 'v' } })).toBe(false)
  })

  it('Inicio y Cubiertas cuentan con enDeposito', () => {
    const leer = (f) => readFileSync(resolve(__dirname, `../components/Operativa/${f}`), 'utf8')
    expect(leer('Inicio.jsx')).toMatch(/enDeposito/)
    expect(leer('Cubiertas.jsx')).toMatch(/enDeposito/)
  })
})

describe('Q2 · formulario "Enviar a recapar"', () => {
  it('pide proveedor, fecha de envío (hoy por defecto) y costo estimado, y manda el objeto recapado', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta({ ...base, status: 'A recapar' }))
    await montarTireDrawer({ ...base, status: 'Nueva' }, { tires: { updateStatus } })
    await user.click(screen.getByRole('button', { name: 'Enviar a recapar' }))

    expect(screen.getByLabelText(/Fecha de envío/)).toHaveValue(todayLocal())
    await user.type(screen.getByLabelText(/Proveedor/), 'Recauchutados Sur')
    await user.type(screen.getByLabelText(/Costo estimado/), '120000')
    await user.type(screen.getByLabelText(/N° de orden/), '9')
    await user.click(ultimoBoton('Enviar a recapar'))

    await waitFor(() => expect(updateStatus).toHaveBeenCalled())
    const body = updateStatus.mock.calls[0][1]
    expect(body.status).toBe('A recapar')
    expect(body.recapado).toEqual({ proveedor: 'Recauchutados Sur', enviadaEl: todayLocal(), costoEstimado: 120000 })
  })

  it('proveedor y costo son opcionales: sin ellos solo manda la fecha', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta({ ...base, status: 'A recapar' }))
    await montarTireDrawer({ ...base, status: 'Nueva' }, { tires: { updateStatus } })
    await user.click(screen.getByRole('button', { name: 'Enviar a recapar' }))
    await user.type(screen.getByLabelText(/N° de orden/), '9')
    await user.click(ultimoBoton('Enviar a recapar'))

    await waitFor(() => expect(updateStatus).toHaveBeenCalled())
    expect(updateStatus.mock.calls[0][1].recapado).toEqual({ enviadaEl: todayLocal() })
  })
})

describe('Q2 · "Recapado listo" con costo real', () => {
  it('el costo real es opcional y viaja como costoReal', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta({ ...base, status: '1er Recapado' }))
    await montarTireDrawer({ ...base, status: 'A recapar', recapado: { proveedor: 'X', enviadaEl: '2026-12-01' } }, { tires: { updateStatus } })
    await user.click(screen.getByRole('button', { name: 'Recapado listo' }))
    await user.type(screen.getByLabelText(/Costo real/), '98000')
    await user.type(screen.getByLabelText(/N° de orden/), '10')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(updateStatus).toHaveBeenCalled())
    expect(updateStatus.mock.calls[0][1].costoReal).toBe(98000)
  })

  it('sin costo real no manda el campo', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta({ ...base, status: '1er Recapado' }))
    await montarTireDrawer({ ...base, status: 'A recapar' }, { tires: { updateStatus } })
    await user.click(screen.getByRole('button', { name: 'Recapado listo' }))
    await user.type(screen.getByLabelText(/N° de orden/), '10')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(updateStatus).toHaveBeenCalled())
    expect('costoReal' in updateStatus.mock.calls[0][1]).toBe(false)
  })
})

describe('Q2 · detalle de la cubierta', () => {
  it('muestra proveedor, fecha de envío y costos cuando existen', async () => {
    await montarTireDrawer({ ...base, status: 'A recapar', recapado: { proveedor: 'Recauchutados Sur', enviadaEl: '2026-12-01T12:00:00', costoEstimado: 120000, costoReal: 98000 } })

    expect(screen.getByText('Recauchutados Sur')).toBeInTheDocument()
    expect(screen.getByText(/120\.000/)).toBeInTheDocument()
    expect(screen.getByText(/98\.000/)).toBeInTheDocument()
    expect(screen.getByText('En recapadora · Recauchutados Sur')).toBeInTheDocument()
  })

  it('sin datos de recapado no inventa filas', async () => {
    await montarTireDrawer({ ...base, status: 'Nueva' })

    expect(screen.queryByText('Proveedor')).toBeNull()
  })
})
