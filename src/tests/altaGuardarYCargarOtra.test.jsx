import { screen, waitFor } from '@testing-library/react'
import { showToast } from '@utils/toast'
import { montarAlta, completarAlta, nuevoUser } from './helpers/altaHarness'

// Q6: cargar un lote de cubiertas iguales obligaba a reabrir el alta y retipear marca, rodado,
// dibujo y orden por cada una. "Guardar y cargar otra" crea, deja el drawer abierto y conserva
// lo que se repite.

vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }), default: () => ({ print: vi.fn().mockResolvedValue(true) }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

beforeEach(() => showToast.mockClear())

const creada = { receiptNumber: '0001-00000010', tire: { _id: 'n1', code: 101 } }

describe('Q6 · Guardar y cargar otra', () => {
  it('crea, deja el drawer abierto, conserva los datos del lote y limpia la serie', async () => {
    const user = nuevoUser()
    const onClose = vi.fn()
    const create = vi.fn().mockResolvedValue(creada)
    montarAlta({ create, props: { onClose } })
    await completarAlta(user)

    await user.click(screen.getByRole('button', { name: 'Guardar y cargar otra' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByLabelText(/N° de serie/)).toHaveValue(''))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText(/^Marca/)).toHaveValue('Michelin')
    expect(screen.getByLabelText(/^Rodado/)).toHaveValue('295/80R22.5')
    expect(screen.getByLabelText(/^Dibujo/)).toHaveValue('XZE')
    expect(screen.getByLabelText(/N° de orden/)).toHaveValue('55')
    expect(screen.getByLabelText(/Código interno/)).toHaveValue(102)
    expect(showToast).toHaveBeenCalledWith('success', expect.stringMatching(/cargada|creada/i))
  })

  it('el botón principal sigue cerrando el drawer', async () => {
    const user = nuevoUser()
    const onClose = vi.fn()
    montarAlta({ create: vi.fn().mockResolvedValue(creada), props: { onClose } })
    await completarAlta(user)

    await user.click(screen.getByRole('button', { name: 'Crear cubierta' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('si el alta falla, no limpia nada', async () => {
    const user = nuevoUser()
    const create = vi.fn().mockRejectedValue({ status: 400, message: 'mal' })
    montarAlta({ create })
    await completarAlta(user)

    await user.click(screen.getByRole('button', { name: 'Guardar y cargar otra' }))

    await waitFor(() => expect(showToast).toHaveBeenCalledWith('error', expect.anything()))
    expect(screen.getByLabelText(/N° de serie/)).toHaveValue('SN-1')
  })
})

// Bug 2: el día suelto del alta se ancla a mediodía local, no a medianoche UTC. Ya estaba
// resuelto con dateOnlyToLocalNoon (cubierto en fechaLocal.test.js); acá se fija que el ALTA
// lo use de punta a punta, para que "2026-06-17" no se corra a "16" en GMT-3.
describe('Bug 2 · fecha de alta', () => {
  it('manda "2026-06-17" anclada al mediodía local', async () => {
    const user = nuevoUser()
    const create = vi.fn().mockResolvedValue(creada)
    montarAlta({ create })
    await completarAlta(user)
    const fecha = screen.getByLabelText(/Fecha de alta/)
    await user.clear(fecha)
    await user.type(fecha, '2026-06-17')

    await user.click(screen.getByRole('button', { name: 'Crear cubierta' }))

    await waitFor(() => expect(create).toHaveBeenCalled())
    const { createdAt } = create.mock.calls[0][0]
    expect(createdAt).toBe('2026-06-17T12:00:00')
    expect(new Date(createdAt).getDate()).toBe(17) // en cualquier zona horaria
  })
})
