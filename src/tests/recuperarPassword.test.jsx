import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi } from 'vitest'
import Recuperar from '@components/Auth/Recuperar'

// Pantalla pública /recuperar. No hay mail: el usuario recupera con su email y el código
// personal que se le mostró al crear su contraseña. Tres pasos: credenciales, clave nueva y
// el código NUEVO (se muestra una sola vez).

vi.mock('@api/auth', () => ({ recoverRequest: vi.fn(), resetPasswordRequest: vi.fn() }))
vi.mock('@context/ThemeContext', () => ({ useTheme: () => ({ isDarkMode: true }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))

import { recoverRequest, resetPasswordRequest } from '@api/auth'

const montar = () =>
  render(
    <MemoryRouter initialEntries={['/recuperar']}>
      <Routes>
        <Route path="/recuperar" element={<Recuperar />} />
        <Route path="/login" element={<div>PANTALLA LOGIN</div>} />
      </Routes>
    </MemoryRouter>,
  )

const falla = (message, status = 400) => Object.assign(new Error(message), { status })
const escribir = (label, valor) => fireEvent.change(screen.getByLabelText(label), { target: { value: valor } })

const pasoUno = async () => {
  escribir(/^Email/, 'ana@empresa.com')
  escribir(/^Código de recuperación/, 'ab12-cd34-ef56-gh78')
  fireEvent.click(screen.getByRole('button', { name: /continuar/i }))
}

describe('/recuperar · paso 1 (email + código)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('usa FloatingField (.ff-control) y explica de dónde sale el código y qué hacer si no lo tiene', () => {
    montar()

    expect(screen.getByLabelText(/^Email/)).toHaveClass('ff-control')
    expect(screen.getByLabelText(/^Código de recuperación/)).toHaveClass('ff-control')
    expect(screen.getByText(/al crear tu contraseña/i)).toBeInTheDocument()
    expect(screen.getByText(/administrador/i)).toBeInTheDocument()
    expect(screen.getByText(/resetee la contraseña/i)).toBeInTheDocument()
  })

  it('manda email y código al backend y pasa al paso 2', async () => {
    recoverRequest.mockResolvedValue({ resetToken: 'tok-1' })
    montar()

    await pasoUno()

    await waitFor(() => expect(recoverRequest).toHaveBeenCalledWith('ana@empresa.com', 'ab12-cd34-ef56-gh78'))
    expect(await screen.findByLabelText(/^Contraseña nueva/)).toBeInTheDocument()
  })

  it('muestra el mensaje genérico del backend tal cual y no avanza', async () => {
    recoverRequest.mockRejectedValue(falla('Email o código de recuperación incorrectos'))
    montar()

    await pasoUno()

    expect(await screen.findByRole('alert')).toHaveTextContent('Email o código de recuperación incorrectos')
    expect(screen.queryByLabelText(/^Contraseña nueva/)).not.toBeInTheDocument()
  })

  it('muestra el 429 del backend', async () => {
    recoverRequest.mockRejectedValue(falla('Demasiados intentos. Probá en unos minutos.', 429))
    montar()

    await pasoUno()

    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos')
  })

  it('con campos vacíos no llama al backend', async () => {
    montar()

    fireEvent.click(screen.getByRole('button', { name: /continuar/i }))

    expect(await screen.findByText(/ingresá tu email/i)).toBeInTheDocument()
    expect(recoverRequest).not.toHaveBeenCalled()
  })

  it('tiene un link para volver al login', () => {
    montar()

    fireEvent.click(screen.getByRole('button', { name: /volver a iniciar sesión/i }))

    expect(screen.getByText('PANTALLA LOGIN')).toBeInTheDocument()
  })
})

describe('/recuperar · paso 2 (clave nueva)', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    recoverRequest.mockResolvedValue({ resetToken: 'tok-1' })
    montar()
    await pasoUno()
    await screen.findByLabelText(/^Contraseña nueva/)
  })

  it('exige mínimo 6 caracteres', async () => {
    escribir(/^Contraseña nueva/, '123')
    escribir(/^Repetir contraseña/, '123')
    fireEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))

    expect(await screen.findByText('Mínimo 6 caracteres')).toBeInTheDocument()
    expect(resetPasswordRequest).not.toHaveBeenCalled()
  })

  it('exige que las dos coincidan', async () => {
    escribir(/^Contraseña nueva/, 'nueva123')
    escribir(/^Repetir contraseña/, 'otra1234')
    fireEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))

    expect(await screen.findByText('Las contraseñas no coinciden')).toBeInTheDocument()
    expect(resetPasswordRequest).not.toHaveBeenCalled()
  })

  it('un pedido vencido muestra el mensaje del backend y permite empezar de nuevo', async () => {
    resetPasswordRequest.mockRejectedValue(falla('El pedido de recuperación venció o ya se usó. Empezá de nuevo.'))
    escribir(/^Contraseña nueva/, 'nueva123')
    escribir(/^Repetir contraseña/, 'nueva123')
    fireEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('venció o ya se usó')

    fireEvent.click(screen.getByRole('button', { name: /empezar de nuevo/i }))
    expect(await screen.findByLabelText(/^Código de recuperación/)).toBeInTheDocument()
  })

  it('al guardar manda el token y la clave, y muestra el código nuevo (paso 3)', async () => {
    resetPasswordRequest.mockResolvedValue({ message: 'ok', recoveryCode: 'ZZZZ-1111-YYYY-2222' })
    escribir(/^Contraseña nueva/, 'nueva123')
    escribir(/^Repetir contraseña/, 'nueva123')
    fireEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))

    await waitFor(() => expect(resetPasswordRequest).toHaveBeenCalledWith('tok-1', 'nueva123'))
    expect(await screen.findByText('ZZZZ-1111-YYYY-2222')).toBeInTheDocument()

    // Paso 3: no se puede ir al login sin confirmar que se guardó.
    const ir = screen.getByRole('button', { name: /ir a iniciar sesión/i })
    expect(ir).toBeDisabled()
    fireEvent.click(screen.getByLabelText(/ya lo guardé/i))
    fireEvent.click(ir)
    expect(screen.getByText('PANTALLA LOGIN')).toBeInTheDocument()
  })
})
