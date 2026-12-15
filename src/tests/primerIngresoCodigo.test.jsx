import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi } from 'vitest'
import ChangePassword from '@components/Auth/ChangePassword'

// Primer ingreso: si el cambio de contraseña devuelve un recoveryCode, hay que mostrarlo ANTES de
// seguir. Es la única vez que se ve; si la pantalla navega de inmediato, el usuario nunca lo lee.

const changePassword = vi.fn()
let mustChange = true
vi.mock('@context/AuthContext', () => ({
  useAuth: () => ({ changePassword, mustChangePassword: mustChange, logout: vi.fn() }),
}))
vi.mock('@context/ThemeContext', () => ({ useTheme: () => ({ isDarkMode: true }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

const montar = () =>
  render(
    <MemoryRouter initialEntries={['/cambiar-password']}>
      <Routes>
        <Route path="/cambiar-password" element={<ChangePassword />} />
        <Route path="/" element={<div>HOME OPERATIVA</div>} />
      </Routes>
    </MemoryRouter>,
  )

const escribir = (label, valor) => fireEvent.change(screen.getByLabelText(label), { target: { value: valor } })
const guardar = () => {
  escribir(/^Nueva contraseña/, 'nueva123')
  escribir(/^Repetir contraseña/, 'nueva123')
  fireEvent.click(screen.getByRole('button', { name: /guardar y entrar/i }))
}

describe('ChangePassword · código de recuperación', () => {
  beforeEach(() => { vi.clearAllMocks(); mustChange = true })

  it('si la respuesta trae recoveryCode lo muestra y NO navega hasta confirmar', async () => {
    changePassword.mockResolvedValue({ recoveryCode: 'AAAA-BBBB-CCCC-DDDD' })
    montar()

    guardar()

    expect(await screen.findByText('AAAA-BBBB-CCCC-DDDD')).toBeInTheDocument()
    expect(screen.queryByText('HOME OPERATIVA')).not.toBeInTheDocument()

    fireEvent.click(screen.getByLabelText(/ya lo guardé/i))
    fireEvent.click(screen.getByRole('button', { name: /continuar|entrar/i }))

    expect(await screen.findByText('HOME OPERATIVA')).toBeInTheDocument()
  })

  it('si no trae código navega directo, como antes', async () => {
    changePassword.mockResolvedValue({})
    montar()

    guardar()

    await waitFor(() => expect(screen.getByText('HOME OPERATIVA')).toBeInTheDocument())
  })
})
