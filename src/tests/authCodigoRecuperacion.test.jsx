import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, useAuth } from '@context/AuthContext'

// El cambio de contraseña ahora puede devolver un `recoveryCode` (cuando el usuario no tenía
// uno). El contexto tiene que pasárselo a la pantalla: si lo traga, el código se genera en el
// backend y nadie llega a verlo, que es exactamente la única vez que se muestra.

vi.mock('@api/auth', () => ({
  loginRequest: vi.fn(),
  changePasswordRequest: vi.fn(),
  refreshRequest: vi.fn(),
}))
vi.mock('@api/sessionCache', () => ({ resetClientCaches: vi.fn() }))

import { changePasswordRequest } from '@api/auth'

let resultado
const Sonda = () => {
  const { changePassword } = useAuth()
  return <button onClick={async () => { resultado = await changePassword('vieja', 'nueva123') }}>cambiar</button>
}

describe('AuthContext.changePassword y el código de recuperación', () => {
  beforeEach(() => { resultado = undefined })

  it('devuelve el recoveryCode que trae la respuesta', async () => {
    changePasswordRequest.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', recoveryCode: 'AAAA-BBBB-CCCC-DDDD' })
    render(<AuthProvider><Sonda /></AuthProvider>)

    await userEvent.click(screen.getByText('cambiar'))

    await waitFor(() => expect(resultado?.recoveryCode).toBe('AAAA-BBBB-CCCC-DDDD'))
  })

  it('si la respuesta no trae código, devuelve un objeto sin recoveryCode', async () => {
    changePasswordRequest.mockResolvedValue({ accessToken: 'a', refreshToken: 'r' })
    render(<AuthProvider><Sonda /></AuthProvider>)

    await userEvent.click(screen.getByText('cambiar'))

    await waitFor(() => expect(resultado).toBeDefined())
    expect(resultado.recoveryCode).toBeUndefined()
  })
})
