import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, useAuth } from '@context/AuthContext'
import { setTokens } from '@api/tokenStore'

vi.mock('@api/auth', () => ({
  loginRequest: vi.fn(),
  changePasswordRequest: vi.fn(),
  refreshRequest: vi.fn(),
  meRequest: vi.fn(),
}))
vi.mock('@api/sessionCache', () => ({ resetClientCaches: vi.fn() }))
import { loginRequest, meRequest } from '@api/auth'

const Sonda = () => {
  const { permissions, can, canAny, isAdmin, login } = useAuth()
  return (
    <div>
      <span data-testid="n">{permissions.length}</span>
      <span data-testid="can-view">{can('tires.view') ? 'si' : 'no'}</span>
      <span data-testid="can-down">{can('vehicles.kmDown') ? 'si' : 'no'}</span>
      <span data-testid="any">{canAny('reports.view', 'company.view') ? 'si' : 'no'}</span>
      <span data-testid="admin">{isAdmin ? 'si' : 'no'}</span>
      <button onClick={() => login('a@b.c', 'x')}>login</button>
    </div>
  )
}
const montar = () => render(<AuthProvider><Sonda /></AuthProvider>)
const guardarSesion = (user) => {
  setTokens({ accessToken: 'a', refreshToken: 'r' })
  localStorage.setItem('cc_user', JSON.stringify(user))
}
const base = { id: 'u1', email: 'a@b.c', name: 'Ana' }

beforeEach(() => { localStorage.clear(); vi.clearAllMocks() })

describe('AuthContext · permisos', () => {
  it('el login guarda los permisos y can/canAny responden por ellos', async () => {
    loginRequest.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: { ...base, role: 'operator', permissions: ['tires.view', 'reports.view'] } })
    meRequest.mockResolvedValue(null)
    montar()
    await userEvent.click(screen.getByText('login'))
    await waitFor(() => expect(screen.getByTestId('n')).toHaveTextContent('2'))
    expect(screen.getByTestId('can-view')).toHaveTextContent('si')
    expect(screen.getByTestId('can-down')).toHaveTextContent('no')
    expect(screen.getByTestId('any')).toHaveTextContent('si')
  })

  it('al abrir la sesión pide /me y adopta los permisos frescos', async () => {
    guardarSesion({ ...base, role: 'operator', permissions: ['tires.view'] })
    meRequest.mockResolvedValue({ ...base, role: 'operator', permissions: ['tires.view', 'vehicles.view', 'vehicles.km', 'vehicles.kmDown'] })
    montar()
    await waitFor(() => expect(screen.getByTestId('can-down')).toHaveTextContent('si'))
    expect(meRequest).toHaveBeenCalledTimes(1)
  })

  it('si /me falla por red conserva los últimos permisos conocidos', async () => {
    guardarSesion({ ...base, role: 'operator', permissions: ['tires.view'] })
    meRequest.mockRejectedValue(new Error('Network Error'))
    montar()
    await waitFor(() => expect(meRequest).toHaveBeenCalled())
    expect(screen.getByTestId('can-view')).toHaveTextContent('si')
    expect(screen.getByTestId('n')).toHaveTextContent('1')
  })

  it('un evento de permisos vencidos (403 FORBIDDEN o token refrescado) vuelve a pedir /me', async () => {
    guardarSesion({ ...base, role: 'operator', permissions: ['tires.view', 'vehicles.view', 'vehicles.km', 'vehicles.kmDown'] })
    meRequest.mockResolvedValueOnce({ ...base, role: 'operator', permissions: ['tires.view', 'vehicles.view', 'vehicles.km', 'vehicles.kmDown'] })
    montar()
    await waitFor(() => expect(meRequest).toHaveBeenCalledTimes(1))
    meRequest.mockResolvedValueOnce({ ...base, role: 'operator', permissions: ['tires.view'] })
    act(() => { window.dispatchEvent(new Event('cc:permissions-stale')) })
    await waitFor(() => expect(screen.getByTestId('can-down')).toHaveTextContent('no'))
    expect(meRequest).toHaveBeenCalledTimes(2)
  })

  it('un usuario viejo sin array permissions cae a su rol legacy', async () => {
    guardarSesion({ ...base, role: 'tenant-admin' })
    meRequest.mockResolvedValue(null)
    montar()
    expect(screen.getByTestId('n')).toHaveTextContent('22')
  })

  it('isAdmin es solo un alias de la llave', async () => {
    guardarSesion({ ...base, role: 'operator', permissions: ['users.view', 'users.manage', 'users.permissions'] })
    meRequest.mockResolvedValue(null)
    montar()
    expect(screen.getByTestId('admin')).toHaveTextContent('si')
  })
})
