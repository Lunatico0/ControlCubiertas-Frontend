import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fetchTireById } from '@api/tires'
import { montarTireDrawer } from './helpers/drawerHarness'

// Q3: al salir de la recapadora el destino sin más es el nivel SIGUIENTE. Saltear niveles es
// posible pero exige un motivo (el backend responde 400 field "reason" si falta).

vi.mock('@api/tires', () => ({ fetchTireById: vi.fn() }))
vi.mock('@api/vehicles', () => ({ fetchVehiclePositions: vi.fn(() => Promise.resolve({ positions: [] })) }))
vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }), default: () => ({ print: vi.fn().mockResolvedValue(true) }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn(), isPrinting: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

beforeEach(() => fetchTireById.mockReset())

const F = (mes) => new Date(Date.UTC(2026, mes - 1, 10)).toISOString()
const base = { _id: 't1', code: 7, serialNumber: 'SN-1', brand: 'Michelin', size: '295', pattern: 'XZE', kilometers: 0, createdAt: F(1) }
const enRecap = (history = []) => ({ ...base, status: 'A recapar', history: [{ _id: 'h1', type: 'Alta', date: F(1), status: 'Nueva', receiptNumber: '0001-00000001' }, ...history] })
const respuesta = { tire: base, receiptNumber: '0001-00000002' }

const abrirRecap = async (user, tire, updateStatus) => {
  await montarTireDrawer(tire, { tires: { updateStatus } })
  await user.click(screen.getByRole('button', { name: 'Recapado listo' }))
}

describe('Q3 · niveles en "Recapado listo"', () => {
  it('el siguiente nivel viene preseleccionado y no pide motivo', async () => {
    const user = userEvent.setup({ delay: null })
    await abrirRecap(user, enRecap(), vi.fn())

    expect(screen.getByLabelText(/Nuevo estado de recapado/)).toHaveValue('1er Recapado')
    expect(screen.queryByLabelText(/Motivo/)).toBeNull()
  })

  it('los niveles ya alcanzados siguen deshabilitados', async () => {
    const user = userEvent.setup({ delay: null })
    const tire = enRecap([{ _id: 'h2', type: 'Estado', date: F(2), status: '1er Recapado', receiptNumber: '0001-00000002' }, { _id: 'h3', type: 'Estado', date: F(3), status: 'A recapar', receiptNumber: '0001-00000003' }])
    await abrirRecap(user, tire, vi.fn())

    const select = screen.getByLabelText(/Nuevo estado de recapado/)
    expect(within(select).getByRole('option', { name: /1er Recapado/ })).toBeDisabled()
    expect(select).toHaveValue('2do Recapado')
  })

  it('elegir un nivel que saltea otros muestra el campo Motivo, obligatorio', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta)
    await abrirRecap(user, enRecap(), updateStatus)

    await user.selectOptions(screen.getByLabelText(/Nuevo estado de recapado/), '3er Recapado')
    expect(screen.getByLabelText(/Motivo/)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/N° de orden/), '10')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(updateStatus).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/Motivo/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('con motivo, lo manda como reason', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta)
    await abrirRecap(user, enRecap(), updateStatus)

    await user.selectOptions(screen.getByLabelText(/Nuevo estado de recapado/), '3er Recapado')
    await user.type(screen.getByLabelText(/Motivo/), 'Pasó por dos recapados en otra flota')
    await user.type(screen.getByLabelText(/N° de orden/), '10')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(updateStatus).toHaveBeenCalled())
    expect(updateStatus.mock.calls[0][1]).toMatchObject({ status: '3er Recapado', reason: 'Pasó por dos recapados en otra flota' })
  })

  it('sin salto no manda reason', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockResolvedValue(respuesta)
    await abrirRecap(user, enRecap(), updateStatus)

    await user.type(screen.getByLabelText(/N° de orden/), '10')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(updateStatus).toHaveBeenCalled())
    expect('reason' in updateStatus.mock.calls[0][1]).toBe(false)
  })

  it('un 400 con field "reason" se pinta en el campo Motivo', async () => {
    const user = userEvent.setup({ delay: null })
    const updateStatus = vi.fn().mockRejectedValue({ status: 400, field: 'reason', message: 'Saltear niveles exige un motivo' })
    await abrirRecap(user, enRecap(), updateStatus)

    await user.selectOptions(screen.getByLabelText(/Nuevo estado de recapado/), '3er Recapado')
    await user.type(screen.getByLabelText(/Motivo/), 'x')
    await user.type(screen.getByLabelText(/N° de orden/), '10')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Saltear niveles exige un motivo')).toHaveAttribute('role', 'alert')
  })
})

describe('Q3 · timeline', () => {
  it('una entrada con saltoNivel muestra "Salteó niveles" y el motivo', async () => {
    const tire = { ...base, status: '3er Recapado', history: [
      { _id: 'h1', type: 'Alta', date: F(1), status: 'Nueva' },
      { _id: 'h2', type: 'Estado', date: F(2), status: '3er Recapado', saltoNivel: true, reason: 'Venía de otra flota', receiptNumber: '0001-00000002' },
    ] }
    await montarTireDrawer(tire)

    expect(screen.getByText(/Salteó niveles/)).toBeInTheDocument()
    expect(screen.getByText(/Venía de otra flota/)).toBeInTheDocument()
  })

  it('una entrada común no dice nada de saltos', async () => {
    const tire = { ...base, status: '1er Recapado', history: [{ _id: 'h2', type: 'Estado', date: F(2), status: '1er Recapado' }] }
    await montarTireDrawer(tire)

    expect(screen.queryByText(/Salteó niveles/)).toBeNull()
  })
})
