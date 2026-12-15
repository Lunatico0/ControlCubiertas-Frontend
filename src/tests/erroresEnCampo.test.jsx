import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { showToast } from '@utils/toast'
import { fetchTireById } from '@api/tires'
import { montarTireDrawer } from './helpers/drawerHarness'
import { montarAlta, completarAlta, nuevoUser } from './helpers/altaHarness'

// Un 400/409 con `field` se pinta en el campo del formulario abierto (setError) en vez de un
// toast que el operario ve un segundo y se va. Si el campo no está en el formulario, toast.

vi.mock('@api/tires', () => ({ fetchTireById: vi.fn() }))
vi.mock('@api/vehicles', () => ({ fetchVehiclePositions: vi.fn(() => Promise.resolve({ positions: [] })) }))
vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }), default: () => ({ print: vi.fn().mockResolvedValue(true) }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn(), isPrinting: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

const tire = { _id: 't1', code: 7, serialNumber: 'SN-1', status: 'Nueva', brand: 'Michelin', size: '295', pattern: 'XZE', kilometers: 0, createdAt: '2026-01-01T12:00:00', history: [] }
const vehiculos = [{ _id: 'v1', mobile: 'M-101', kilometers: 5000 }]

beforeEach(() => { showToast.mockClear(); fetchTireById.mockReset() })

const asignarConError = async (error) => {
  const user = userEvent.setup({ delay: null })
  const assign = vi.fn().mockRejectedValue(error)
  await montarTireDrawer(tire, { tires: { assign }, data: { vehicles: vehiculos } })
  await user.click(screen.getByRole('button', { name: 'Asignar' }))
  await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'v1')
  await user.clear(screen.getByLabelText(/Odómetro del móvil al montar/))
  await user.type(screen.getByLabelText(/Odómetro del móvil al montar/), '100')
  await user.type(screen.getByLabelText(/N° de orden/), '55')
  await user.click(screen.getByRole('button', { name: 'Confirmar' }))
  await waitFor(() => expect(assign).toHaveBeenCalled())
  return assign
}

describe('TireDrawer · error con campo', () => {
  it('kmAlta (D6) se pinta debajo del campo y no sale toast de error', async () => {
    await asignarConError({ status: 400, field: 'kmAlta', message: 'El odómetro (100) es menor al del vehículo (5000)' })

    const campo = await screen.findByText('El odómetro (100) es menor al del vehículo (5000)')
    expect(campo).toHaveAttribute('role', 'alert')
    expect(screen.getByLabelText(/Odómetro del móvil al montar/)).toHaveAttribute('aria-invalid', 'true')
    expect(showToast).not.toHaveBeenCalledWith('error', expect.anything())
  })

  it('orderNumber se pinta en el campo del N° de orden', async () => {
    await asignarConError({ status: 409, field: 'orderNumber', message: 'Ese N° de orden ya se usó' })

    expect(await screen.findByText('Ese N° de orden ya se usó')).toHaveAttribute('role', 'alert')
    expect(showToast).not.toHaveBeenCalledWith('error', expect.anything())
  })

  it('un campo que NO está en el formulario abierto cae al toast', async () => {
    await asignarConError({ status: 400, field: 'serialNumber', message: 'Serie repetida' })

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('error', 'No se pudo asignar: Serie repetida'))
  })

  it('el error del campo se limpia al volver a editarlo', async () => {
    const user = userEvent.setup({ delay: null })
    await asignarConError({ status: 400, field: 'kmAlta', message: 'Menor al del vehículo' })
    await screen.findByText('Menor al del vehículo')

    await user.type(screen.getByLabelText(/Odómetro del móvil al montar/), '0')

    expect(screen.queryByText('Menor al del vehículo')).toBeNull()
  })
})

describe('AltaDrawer · error con campo', () => {
  it('serialNumber (Q1) se pinta en el campo de la serie', async () => {
    const user = nuevoUser()
    const create = vi.fn().mockRejectedValue({ status: 400, field: 'serialNumber', message: 'Ya existe una Michelin con esa serie' })
    montarAlta({ create })
    await completarAlta(user)
    await user.click(screen.getByRole('button', { name: 'Crear cubierta' }))

    expect(await screen.findByText('Ya existe una Michelin con esa serie')).toHaveAttribute('role', 'alert')
    expect(showToast).not.toHaveBeenCalledWith('error', expect.anything())
  })

  it('un campo que no está en el formulario cae al toast con el contexto "No se pudo dar de alta"', async () => {
    const user = nuevoUser()
    const create = vi.fn().mockRejectedValue({ status: 400, field: 'status', message: 'Estado inválido' })
    montarAlta({ create })
    await completarAlta(user)
    await user.click(screen.getByRole('button', { name: 'Crear cubierta' }))

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('error', 'No se pudo dar de alta: Estado inválido'))
  })

  it('sin status HTTP avisa que no sabemos si se guardó y refresca la lista', async () => {
    const user = nuevoUser()
    const triggerGlobalRefresh = vi.fn()
    const create = vi.fn().mockRejectedValue(new Error('Network Error'))
    montarAlta({ create, utils: { triggerGlobalRefresh } })
    await completarAlta(user)
    await user.click(screen.getByRole('button', { name: 'Crear cubierta' }))

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('error', expect.stringMatching(/No sabemos si se guardó/)))
    expect(triggerGlobalRefresh).toHaveBeenCalled()
  })
})
