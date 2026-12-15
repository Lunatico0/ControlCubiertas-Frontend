import { renderHook, act } from '@testing-library/react'
import { useTireAction } from '@hooks/useTireAction'
import { showToast } from '@utils/toast'
import ApiContext from '@context/apiContext'

// S15-a: todo toast de error salía "Error desconocido: <msg>", porque el hook pasaba ese
// literal como contexto. Cada acción tiene que decir QUÉ no se pudo hacer.
//
// S5: un error SIN status HTTP (corte de red, timeout) no dice si el servidor llegó a guardar.
// Decir "Sin conexión" a secas invita a repetir y duplicar el movimiento. Se refresca la
// cubierta y se avisa que hay que mirar el historial antes de repetir.

vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))
vi.mock('@hooks/usePrint', () => ({ usePrint: () => ({ print: vi.fn().mockResolvedValue(true) }) }))

const tire = { _id: 't1', code: 1001 }

beforeEach(() => showToast.mockClear())

const correr = async (apiCall, opciones = {}, extra = {}) => {
  const { result } = renderHook(() => useTireAction({ apiCall, successMessage: 'ok', ...opciones }))
  await act(async () => {
    await result.current.execute({ tire, formData: { kmBaja: 1 }, ...extra }).catch(() => {})
  })
}

describe('S15-a · el toast de error nombra la acción', () => {
  it('nunca dice "Error desconocido"', async () => {
    await correr(vi.fn().mockRejectedValue({ status: 400, message: 'El km de baja es menor' }), { errorContext: 'No se pudo desasignar' })

    const [tipo, msg] = showToast.mock.calls.at(-1)
    expect(tipo).toBe('error')
    expect(msg).not.toMatch(/desconocido/i)
    expect(msg).toBe('No se pudo desasignar: El km de baja es menor')
  })

  it('sin contexto explícito igual evita "Error desconocido"', async () => {
    await correr(vi.fn().mockRejectedValue({ status: 409, message: 'Ya está asignada' }))

    expect(showToast.mock.calls.at(-1)[1]).not.toMatch(/desconocido/i)
    expect(showToast.mock.calls.at(-1)[1]).toMatch(/Ya está asignada/)
  })
})

describe('S5 · error sin status HTTP', () => {
  it('avisa que no sabemos si se guardó, y no dice "Sin conexión" a secas', async () => {
    await correr(vi.fn().mockRejectedValue(new Error('Network Error')), { errorContext: 'No se pudo asignar' })

    const msg = showToast.mock.calls.at(-1)[1]
    expect(msg).toMatch(/No sabemos si se guardó: revisá el historial antes de repetir\./)
    expect(msg).not.toMatch(/Sin conexión/)
  })

  it('refresca la cubierta para que el historial esté al día', async () => {
    const refresh = vi.fn().mockResolvedValue()
    await correr(vi.fn().mockRejectedValue(new Error('timeout')), {}, { refresh })

    expect(refresh).toHaveBeenCalledWith('t1')
  })

  it('con status HTTP NO refresca ni usa el aviso de incertidumbre', async () => {
    const refresh = vi.fn()
    await correr(vi.fn().mockRejectedValue({ status: 400, message: 'mal' }), {}, { refresh })

    expect(refresh).not.toHaveBeenCalled()
    expect(showToast.mock.calls.at(-1)[1]).not.toMatch(/No sabemos/)
  })
})

describe('errores con campo', () => {
  it('si el formulario tiene ese campo, lo pinta ahí y NO manda toast', async () => {
    const onFieldError = vi.fn().mockReturnValue(true)
    await correr(vi.fn().mockRejectedValue({ status: 400, field: 'kmBaja', message: 'Menor al odómetro (5000)' }), {}, { onFieldError })

    expect(onFieldError).toHaveBeenCalledWith('kmBaja', 'Menor al odómetro (5000)')
    expect(showToast).not.toHaveBeenCalled()
  })

  it('si el formulario NO tiene el campo, cae al toast de siempre', async () => {
    const onFieldError = vi.fn().mockReturnValue(false)
    await correr(vi.fn().mockRejectedValue({ status: 400, field: 'code', message: 'Código repetido' }), { errorContext: 'No se pudo corregir' }, { onFieldError })

    expect(showToast).toHaveBeenCalledWith('error', 'No se pudo corregir: Código repetido')
  })
})

describe('S5 · refresco global de la lista', () => {
  it('sin status HTTP también dispara utils.triggerGlobalRefresh', async () => {
    const triggerGlobalRefresh = vi.fn()
    const Envoltorio = ({ children }) => (
      <ApiContext.Provider value={{ utils: { triggerGlobalRefresh } }}>{children}</ApiContext.Provider>
    )
    const { result } = renderHook(() => useTireAction({ apiCall: vi.fn().mockRejectedValue(new Error('timeout')), successMessage: 'ok' }), { wrapper: Envoltorio })
    await act(async () => {
      await result.current.execute({ tire, formData: {} }).catch(() => {})
    })

    expect(triggerGlobalRefresh).toHaveBeenCalledTimes(1)
  })
})
