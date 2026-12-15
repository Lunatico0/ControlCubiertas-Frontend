import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fetchTireById } from '@api/tires'
import { fetchVehiclePositions } from '@api/vehicles'
import { montarTireDrawer } from './helpers/drawerHarness'

// A6 front: el odómetro del móvil se precarga con el km del vehículo (editable), para que el
// operario no lo tipee de memoria y choque con la validación D6 del backend.
// S12: al elegir posición, si otra cubierta del MISMO eje es de otra medida, aviso (no bloquea).

vi.mock('@api/tires', () => ({ fetchTireById: vi.fn() }))
vi.mock('@api/vehicles', () => ({ fetchVehiclePositions: vi.fn() }))
vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }), default: () => ({ print: vi.fn().mockResolvedValue(true) }) }))
vi.mock('@hooks/useReprint', () => ({ useReprint: () => ({ execute: vi.fn(), isPrinting: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

beforeEach(() => { fetchTireById.mockReset(); fetchVehiclePositions.mockReset(); fetchVehiclePositions.mockResolvedValue({ positions: [] }) })

const base = { _id: 't1', code: 7, serialNumber: 'SN-1', status: 'Nueva', brand: 'Michelin', size: '295/80R22.5', pattern: 'XZE', kilometers: 0, createdAt: '2026-01-01T12:00:00', history: [] }
const vehiculos = [{ _id: 'v1', mobile: 'M-101', kilometers: 5000 }, { _id: 'v2', mobile: 'M-202', kilometers: 12000 }]
const resp = { tire: base, receiptNumber: '0001-00000001' }

describe('A6 · precarga del odómetro', () => {
  it('Asignar: el odómetro viene con el km del vehículo elegido, y cambia si elige otro', async () => {
    const user = userEvent.setup({ delay: null })
    await montarTireDrawer(base, { tires: { assign: vi.fn() }, data: { vehicles: vehiculos } })
    await user.click(screen.getByRole('button', { name: 'Asignar' }))

    await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'v1')
    expect(screen.getByLabelText(/Odómetro del móvil al montar/)).toHaveValue(5000)

    await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'v2')
    expect(screen.getByLabelText(/Odómetro del móvil al montar/)).toHaveValue(12000)
  })

  it('Asignar: el valor precargado se puede editar y es el que viaja', async () => {
    const user = userEvent.setup({ delay: null })
    const assign = vi.fn().mockResolvedValue(resp)
    await montarTireDrawer(base, { tires: { assign }, data: { vehicles: vehiculos } })
    await user.click(screen.getByRole('button', { name: 'Asignar' }))
    await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'v1')

    const km = screen.getByLabelText(/Odómetro del móvil al montar/)
    await user.clear(km)
    await user.type(km, '5100')
    await user.type(screen.getByLabelText(/N° de orden/), '3')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(assign).toHaveBeenCalled())
    expect(assign.mock.calls[0][1].kmAlta).toBe(5100)
  })

  it('Asignar: sin tocar el odómetro manda el del vehículo', async () => {
    const user = userEvent.setup({ delay: null })
    const assign = vi.fn().mockResolvedValue(resp)
    await montarTireDrawer(base, { tires: { assign }, data: { vehicles: vehiculos } })
    await user.click(screen.getByRole('button', { name: 'Asignar' }))
    await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'v2')
    await user.type(screen.getByLabelText(/N° de orden/), '3')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(assign).toHaveBeenCalled())
    expect(assign.mock.calls[0][1].kmAlta).toBe(12000)
  })

  it('Desasignar: el odómetro viene con el km del vehículo actual', async () => {
    const user = userEvent.setup({ delay: null })
    const unassign = vi.fn().mockResolvedValue(resp)
    const montada = { ...base, vehicle: { _id: 'v1', mobile: 'M-101' }, position: 'E1-I' }
    await montarTireDrawer(montada, { tires: { unassign }, data: { vehicles: vehiculos } })
    await user.click(screen.getByRole('button', { name: 'Desasignar' }))

    expect(screen.getByLabelText(/Odómetro del móvil al desmontar/)).toHaveValue(5000)

    await user.type(screen.getByLabelText(/N° de orden/), '3')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(unassign).toHaveBeenCalled())
    expect(unassign.mock.calls[0][1].kmBaja).toBe(5000)
  })
})

describe('S12 · aviso de medida distinta en el mismo eje', () => {
  const posiciones = [
    { code: 'E1-I', label: 'Eje 1 izq', tire: null },
    { code: 'E1-D', label: 'Eje 1 der', tire: { _id: 'x1', code: 3, size: '11R22.5' } },
    { code: 'E2-IE', label: 'Eje 2 izq ext', tire: { _id: 'x2', code: 4, size: '315/80R22.5' } },
    { code: 'E2-ID', label: 'Eje 2 libre', tire: null },
  ]

  const elegir = async (user, posicion, lista = posiciones) => {
    fetchVehiclePositions.mockResolvedValue({ positions: lista })
    await montarTireDrawer(base, { tires: { assign: vi.fn() }, data: { vehicles: vehiculos } })
    await user.click(screen.getByRole('button', { name: 'Asignar' }))
    await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'v1')
    await user.click(await screen.findByRole('button', { name: new RegExp(`Posición ${posicion},`) }))
  }

  it('avisa cuando otra cubierta del mismo eje tiene otra medida', async () => {
    await elegir(userEvent.setup({ delay: null }), 'E1-I')

    expect(screen.getByText('Ojo: en este eje hay una cubierta 11R22.5.')).toBeInTheDocument()
  })

  it('no avisa por cubiertas de OTRO eje', async () => {
    const lista = [{ code: 'E1-I', tire: null }, { code: 'E2-IE', tire: { _id: 'x2', code: 4, size: '315/80R22.5' } }]
    await elegir(userEvent.setup({ delay: null }), 'E1-I', lista)

    expect(screen.queryByText(/Ojo: en este eje/)).toBeNull()
  })

  it('no avisa si la medida es la misma o si la vecina no tiene medida', async () => {
    const lista = [
      { code: 'E1-I', tire: null },
      { code: 'E1-D', tire: { _id: 'x1', code: 3, size: '295/80R22.5' } },
      { code: 'E1-DE', tire: { _id: 'x3', code: 5, size: null } },
    ]
    await elegir(userEvent.setup({ delay: null }), 'E1-I', lista)

    expect(screen.queryByText(/Ojo: en este eje/)).toBeNull()
  })

  it('es un aviso: no bloquea la asignación', async () => {
    const user = userEvent.setup({ delay: null })
    await elegir(user, 'E1-I')

    await user.type(screen.getByLabelText(/N° de orden/), '3')
    expect(screen.getByRole('button', { name: 'Confirmar' })).not.toBeDisabled()
  })
})
