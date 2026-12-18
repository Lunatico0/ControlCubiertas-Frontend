import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { PERMISSION_TEMPLATES, ALL_PERMISSIONS } from '@constants/permissions'

const auth = { user: null }
vi.mock('@context/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }))
vi.mock('@context/ThemeContext', () => ({ useTheme: () => ({ isDarkMode: true }) }))
vi.mock('@hooks/useBreakpoint', () => ({ useBreakpoint: () => ({ isMobile: false }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn(), showConfirm: vi.fn(), showDanger: vi.fn() }))
vi.mock('@api/admin', () => ({
  listUsers: vi.fn(), createUser: vi.fn(), updateUser: vi.fn(), setUserStatus: vi.fn(), resetPassword: vi.fn(),
}))
import { listUsers, createUser, updateUser } from '@api/admin'
import { showToast } from '@utils/toast'
import Users from '@components/Portal/Users'

const plantilla = (k) => PERMISSION_TEMPLATES.find((t) => t.key === k).permissions
const yo = (permissions) => ({ id: 'me', _id: 'me', email: 'yo@x.com', name: 'Yo', permissions })
const persona = (id, permissions, extra = {}) => ({ _id: id, email: `${id}@x.com`, name: id, status: 'active', permissions, ...extra })
const filaYo = (permissions = ALL_PERMISSIONS, extra = {}) => persona('yo', permissions, { _id: 'me', email: 'yo@x.com', ...extra })
const montar = () => render(<MemoryRouter><Users /></MemoryRouter>)
const botonCrearForm = () => screen.getAllByRole('button', { name: /Crear usuario/ }).pop()

beforeEach(() => { vi.clearAllMocks() })

describe('Usuarios · lista', () => {
  it('muestra "Igual a: plantilla" o "Personalizado" calculado al vuelo', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([persona('ana', plantilla('operario')), persona('beto', ['tires.view']), filaYo()])
    montar()
    expect(await screen.findByText('Igual a: Operario de taller')).toBeInTheDocument()
    expect(screen.getByText('Personalizado')).toBeInTheDocument()
    expect(screen.getByText('Igual a: Administración')).toBeInTheDocument()
    expect(screen.queryByText('Operario')).toBeNull()
  })

  it('con solo users.view se ve la lista sin ninguna acción', async () => {
    auth.user = yo(['users.view'])
    listUsers.mockResolvedValue([persona('ana', plantilla('operario'))])
    montar()
    await screen.findByText('ana@x.com')
    expect(screen.queryByRole('button', { name: /Crear usuario/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Restablecer/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Desactivar|Activar/ })).toBeNull()
  })

  it('avisa cuando hay una sola persona activa con la llave', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([filaYo(), persona('ana', plantilla('operario'))])
    montar()
    expect(await screen.findByText(/una sola persona puede dar permisos/i)).toBeInTheDocument()
  })

  it('no avisa si hay dos con la llave', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([filaYo(), persona('ana', ALL_PERMISSIONS)])
    montar()
    await screen.findByText('ana@x.com')
    expect(screen.queryByText(/una sola persona puede dar permisos/i)).toBeNull()
  })

  it('un inactivo con la llave no cuenta para el aviso', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([filaYo(), persona('ana', ALL_PERMISSIONS, { status: 'inactive' })])
    montar()
    expect(await screen.findByText(/una sola persona puede dar permisos/i)).toBeInTheDocument()
  })
})

describe('Usuarios · alta', () => {
  it('con users.permissions: elige plantilla y manda los permisos', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([])
    createUser.mockResolvedValue({ user: persona('nuevo', plantilla('encargado')), tempPassword: 'abc' })
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Crear usuario/ }))
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'nuevo@x.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Encargado' }))
    fireEvent.click(botonCrearForm())
    await waitFor(() => expect(createUser).toHaveBeenCalled())
    const body = createUser.mock.calls[0][0]
    expect(body.email).toBe('nuevo@x.com')
    expect([...body.permissions].sort()).toEqual([...plantilla('encargado')].sort())
    expect(body.role).toBeUndefined()
  })

  it('con solo users.manage: no ve el editor y crea con la plantilla operario', async () => {
    auth.user = yo(['users.view', 'users.manage'])
    listUsers.mockResolvedValue([])
    createUser.mockResolvedValue({ user: persona('nuevo', plantilla('operario')), tempPassword: 'abc' })
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Crear usuario/ }))
    expect(screen.queryByRole('button', { name: 'Encargado' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'nuevo@x.com' } })
    fireEvent.click(botonCrearForm())
    await waitFor(() => expect(createUser).toHaveBeenCalled())
    expect([...createUser.mock.calls[0][0].permissions].sort()).toEqual([...plantilla('operario')].sort())
  })

  it('muestra el mensaje del backend ante un 400 de las reglas de la llave', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([])
    createUser.mockRejectedValue(Object.assign(new Error('Tiene que quedar al menos una persona que pueda dar permisos'), { status: 400 }))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Crear usuario/ }))
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'n@x.com' } })
    fireEvent.click(botonCrearForm())
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('error', expect.stringContaining('Tiene que quedar al menos una persona que pueda dar permisos')))
  })
})

describe('Usuarios · edición', () => {
  it('con users.permissions edita los tildes y manda name + permissions', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([persona('ana', ['tires.view'])])
    updateUser.mockResolvedValue(persona('ana', ['tires.view', 'vehicles.view']))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Editar ana/ }))
    expect(screen.getByRole('checkbox', { name: 'Ver cubiertas y su historial' })).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ver vehículos y su historial' }))
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/ }))
    await waitFor(() => expect(updateUser).toHaveBeenCalled())
    const [id, body] = updateUser.mock.calls[0]
    expect(id).toBe('ana')
    expect(body.name).toBe('ana')
    expect([...body.permissions].sort()).toEqual(['tires.view', 'vehicles.view'])
  })

  it('con solo users.manage edita solo el nombre, sin editor ni permissions', async () => {
    auth.user = yo(['users.view', 'users.manage'])
    listUsers.mockResolvedValue([persona('ana', ['tires.view'])])
    updateUser.mockResolvedValue(persona('ana', ['tires.view']))
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Editar ana/ }))
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/ }))
    await waitFor(() => expect(updateUser).toHaveBeenCalled())
    expect(updateUser.mock.calls[0][1]).toEqual({ name: 'ana' })
  })

  it('editándose a uno mismo, la llave queda bloqueada', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([filaYo(), persona('ana', ALL_PERMISSIONS)])
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Editar Yo|Editar yo/ }))
    expect(screen.getByRole('checkbox', { name: 'Gestionar usuarios y permisos (la llave)' })).toBeDisabled()
  })

  it('editando a otro con la llave, esa llave sí se puede quitar', async () => {
    auth.user = yo(ALL_PERMISSIONS)
    listUsers.mockResolvedValue([filaYo(), persona('ana', ALL_PERMISSIONS)])
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Editar ana/ }))
    expect(screen.getByRole('checkbox', { name: 'Gestionar usuarios y permisos (la llave)' })).toBeEnabled()
  })

  it('no se pueden tildar permisos que el actor no tiene', async () => {
    auth.user = yo([...plantilla('operario'), 'users.view', 'users.manage', 'users.permissions'])
    listUsers.mockResolvedValue([persona('ana', ['tires.view'])])
    montar()
    fireEvent.click(await screen.findByRole('button', { name: /Editar ana/ }))
    expect(screen.getByRole('checkbox', { name: 'Dar de baja (descartar)' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Dar de alta cubiertas nuevas' })).toBeEnabled()
  })
})
