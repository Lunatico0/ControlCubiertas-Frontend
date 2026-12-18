import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import Cuenta from '@components/Auth/Cuenta'
import { PERMISSION_TEMPLATES } from '@constants/permissions'

// Pantalla Cuenta: la misma para el admin (dentro de /admin) y para el operario (dentro de la
// operativa). Datos del usuario, cambio de contraseña y código de recuperación.

const changePassword = vi.fn()
let usuario
vi.mock('@context/AuthContext', () => ({ useAuth: () => ({ user: usuario, changePassword }) }))
vi.mock('@api/auth', () => ({ getRecoveryCodeStatus: vi.fn(), regenerateRecoveryCodeRequest: vi.fn() }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

import { getRecoveryCodeStatus, regenerateRecoveryCodeRequest } from '@api/auth'

const montar = (props) => render(<MemoryRouter><Cuenta {...props} /></MemoryRouter>)
const falla = (message, status = 400) => Object.assign(new Error(message), { status })
const escribir = (label, valor) => fireEvent.change(screen.getByLabelText(label), { target: { value: valor } })

beforeEach(() => {
  vi.clearAllMocks()
  usuario = { name: 'Ana Pérez', email: 'ana@empresa.com', permissions: ['tires.view', 'vehicles.view'] }
  getRecoveryCodeStatus.mockResolvedValue({ hasRecoveryCode: true, createdAt: '2026-12-01T15:00:00.000Z' })
})

describe('Cuenta · datos', () => {
  it('muestra nombre, email y la etiqueta de permisos del usuario', async () => {
    montar()

    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getByText('ana@empresa.com')).toBeInTheDocument()
    expect(screen.getByText('Personalizado')).toBeInTheDocument()
    await screen.findByText(/código de recuperación activo/i)
  })

  it('con las llaves de una plantilla, ve el nombre de la plantilla', async () => {
    usuario = { ...usuario, permissions: PERMISSION_TEMPLATES.find((t) => t.key === 'operario').permissions }
    montar()

    expect(screen.getByText('Operario de taller')).toBeInTheDocument()
    await screen.findByText(/código de recuperación activo/i)
  })
})

describe('Cuenta · cambio de contraseña', () => {
  it('pide actual, nueva y repetir; llama al contexto con actual y nueva', async () => {
    changePassword.mockResolvedValue({})
    montar()
    await screen.findByText(/código de recuperación activo/i)

    expect(screen.getByLabelText(/^Contraseña actual/)).toHaveClass('ff-control')
    escribir(/^Contraseña actual/, 'vieja')
    escribir(/^Nueva contraseña/, 'nueva123')
    escribir(/^Repetir contraseña/, 'nueva123')
    fireEvent.click(screen.getByRole('button', { name: /cambiar contraseña/i }))

    await waitFor(() => expect(changePassword).toHaveBeenCalledWith('vieja', 'nueva123'))
  })

  it('si no coinciden no llama al contexto', async () => {
    montar()
    await screen.findByText(/código de recuperación activo/i)

    escribir(/^Contraseña actual/, 'vieja')
    escribir(/^Nueva contraseña/, 'nueva123')
    escribir(/^Repetir contraseña/, 'distinta1')
    fireEvent.click(screen.getByRole('button', { name: /cambiar contraseña/i }))

    expect(await screen.findByText('Las contraseñas no coinciden')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })

  it('si el cambio devuelve recoveryCode lo muestra una vez', async () => {
    changePassword.mockResolvedValue({ recoveryCode: 'AAAA-BBBB-CCCC-DDDD' })
    montar()
    await screen.findByText(/código de recuperación activo/i)

    escribir(/^Contraseña actual/, 'vieja')
    escribir(/^Nueva contraseña/, 'nueva123')
    escribir(/^Repetir contraseña/, 'nueva123')
    fireEvent.click(screen.getByRole('button', { name: /cambiar contraseña/i }))

    expect(await screen.findByText('AAAA-BBBB-CCCC-DDDD')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/ya lo guardé/i))
    fireEvent.click(screen.getByRole('button', { name: /listo|continuar/i }))
    await waitFor(() => expect(screen.queryByText('AAAA-BBBB-CCCC-DDDD')).not.toBeInTheDocument())
  })

  it('un error del backend se muestra tal cual', async () => {
    changePassword.mockRejectedValue(falla('La contraseña actual es incorrecta'))
    montar()
    await screen.findByText(/código de recuperación activo/i)

    escribir(/^Contraseña actual/, 'mala')
    escribir(/^Nueva contraseña/, 'nueva123')
    escribir(/^Repetir contraseña/, 'nueva123')
    fireEvent.click(screen.getByRole('button', { name: /cambiar contraseña/i }))

    expect(await screen.findByText('La contraseña actual es incorrecta')).toBeInTheDocument()
  })
})

describe('Cuenta · código de recuperación', () => {
  it('con código: dice que está activo y desde cuándo', async () => {
    montar()

    expect(await screen.findByText(/código de recuperación activo/i)).toBeInTheDocument()
    expect(screen.getByText(/01\/12\/2026/)).toBeInTheDocument()
  })

  it('sin código: lo destaca como aviso', async () => {
    getRecoveryCodeStatus.mockResolvedValue({ hasRecoveryCode: false, createdAt: null })
    montar()

    expect(await screen.findByText(/todavía no tenés un código de recuperación/i)).toBeInTheDocument()
    expect(screen.getByTestId('aviso-sin-codigo')).toBeInTheDocument()
  })

  it('Generar código nuevo pide la contraseña actual y lo muestra una vez', async () => {
    regenerateRecoveryCodeRequest.mockResolvedValue({ recoveryCode: 'NEW1-NEW2-NEW3-NEW4' })
    montar()
    await screen.findByText(/código de recuperación activo/i)

    fireEvent.click(screen.getByRole('button', { name: /generar código nuevo/i }))
    escribir(/^Confirmá con tu contraseña/, 'miclave')
    fireEvent.click(screen.getByRole('button', { name: /generar y mostrar/i }))

    await waitFor(() => expect(regenerateRecoveryCodeRequest).toHaveBeenCalledWith('miclave'))
    expect(await screen.findByText('NEW1-NEW2-NEW3-NEW4')).toBeInTheDocument()
  })

  it('la clave incorrecta muestra el mensaje del backend y no muestra código', async () => {
    regenerateRecoveryCodeRequest.mockRejectedValue(falla('La contraseña actual es incorrecta'))
    montar()
    await screen.findByText(/código de recuperación activo/i)

    fireEvent.click(screen.getByRole('button', { name: /generar código nuevo/i }))
    escribir(/^Confirmá con tu contraseña/, 'mala')
    fireEvent.click(screen.getByRole('button', { name: /generar y mostrar/i }))

    expect(await screen.findByText('La contraseña actual es incorrecta')).toBeInTheDocument()
  })

  it('en la demo (403) muestra el mensaje del backend', async () => {
    regenerateRecoveryCodeRequest.mockRejectedValue(falla('No disponible en la demo', 403))
    montar()
    await screen.findByText(/código de recuperación activo/i)

    fireEvent.click(screen.getByRole('button', { name: /generar código nuevo/i }))
    escribir(/^Confirmá con tu contraseña/, 'x1234567')
    fireEvent.click(screen.getByRole('button', { name: /generar y mostrar/i }))

    expect(await screen.findByText('No disponible en la demo')).toBeInTheDocument()
  })
})
