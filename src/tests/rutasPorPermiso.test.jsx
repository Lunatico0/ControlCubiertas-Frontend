import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi } from 'vitest'
import RequireAuth from '@components/Auth/RequireAuth'
import RequirePermission from '@components/Auth/RequirePermission'

const auth = { user: null }
vi.mock('@context/AuthContext', () => ({
  useAuth: () => ({ user: auth.user, isAuthenticated: !!auth.user, mustChangePassword: false }),
}))
vi.mock('@context/ThemeContext', () => ({ useTheme: () => ({ isDarkMode: true }) }))

const user = (permissions) => ({ id: 'u', email: 'a@b.c', permissions })

const App = ({ inicial }) => (
  <MemoryRouter initialEntries={[inicial]}>
    <Routes>
      <Route path="/inicio" element={<div>INICIO</div>} />
      <Route path="/cuenta" element={<div>CUENTA</div>} />
      <Route path="/cubiertas" element={<RequirePermission any={['tires.view']}><div>CUBIERTAS</div></RequirePermission>} />
      <Route path="/vehiculos" element={<RequirePermission any={['vehicles.view']}><div>VEHICULOS</div></RequirePermission>} />
      <Route path="/admin/usuarios" element={<RequirePermission any={['users.view']}><div>USUARIOS</div></RequirePermission>} />
      <Route path="/admin" element={<RequireAuth requireAdmin><div>PANEL</div></RequireAuth>} />
    </Routes>
  </MemoryRouter>
)

describe('rutas sin permiso', () => {
  it('sin tires.view, /cubiertas redirige al primer destino permitido', () => {
    auth.user = user(['vehicles.view'])
    render(<App inicial="/cubiertas" />)
    expect(screen.getByText('INICIO')).toBeInTheDocument()
    expect(screen.queryByText('CUBIERTAS')).toBeNull()
  })

  it('sin vehicles.view, /vehiculos redirige', () => {
    auth.user = user(['tires.view'])
    render(<App inicial="/vehiculos" />)
    expect(screen.getByText('INICIO')).toBeInTheDocument()
  })

  it('con el permiso entra', () => {
    auth.user = user(['tires.view'])
    render(<App inicial="/cubiertas" />)
    expect(screen.getByText('CUBIERTAS')).toBeInTheDocument()
  })

  it('sin nada de operación pero con users.view, la operación redirige al panel', () => {
    auth.user = user(['users.view'])
    render(<App inicial="/cubiertas" />)
    expect(screen.getByText('USUARIOS')).toBeInTheDocument()
  })

  it('sin ningún permiso cae en Cuenta', () => {
    auth.user = user([])
    render(<App inicial="/cubiertas" />)
    expect(screen.getByText('CUENTA')).toBeInTheDocument()
  })

  it('el panel sin ningún permiso de panel muestra el 403', () => {
    auth.user = user(['tires.view'])
    render(<App inicial="/admin" />)
    expect(screen.getByText('403')).toBeInTheDocument()
    expect(screen.queryByText('PANEL')).toBeNull()
  })

  it('el panel con un solo permiso de panel entra', () => {
    auth.user = user(['company.view'])
    render(<App inicial="/admin" />)
    expect(screen.getByText('PANEL')).toBeInTheDocument()
  })
})
