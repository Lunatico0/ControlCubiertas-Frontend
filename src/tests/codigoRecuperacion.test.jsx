import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import RecoveryCodeNotice from '@components/common/RecoveryCodeNotice'

// Muestra un código de recuperación UNA sola vez. Lo usan /recuperar, el primer ingreso y Cuenta.
// El contrato: el código se ve, se puede copiar, y no se puede seguir hasta confirmar que se
// guardó (checkbox). Después de confirmar el padre lo descarta y no hay forma de volver a verlo.

vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))
import { showToast } from '@utils/toast'

const CODIGO = 'AB12-CD34-EF56-GH78'

describe('RecoveryCodeNotice', () => {
  it('muestra el código y dice que se ve una sola vez y que hay que guardarlo', () => {
    render(<RecoveryCodeNotice code={CODIGO} onConfirm={() => {}} />)

    expect(screen.getByText(CODIGO)).toBeInTheDocument()
    expect(screen.getByText(/una sola vez/i)).toBeInTheDocument()
    expect(screen.getByText(/papel/i)).toBeInTheDocument()
  })

  it('Copiar manda el código al portapapeles y avisa', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<RecoveryCodeNotice code={CODIGO} onConfirm={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: /copiar/i }))

    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(CODIGO))
    await vi.waitFor(() => expect(showToast).toHaveBeenCalled())
  })

  it('el botón de seguir está deshabilitado hasta marcar "Ya lo guardé"', () => {
    const onConfirm = vi.fn()
    render(<RecoveryCodeNotice code={CODIGO} onConfirm={onConfirm} confirmLabel="Ir a iniciar sesión" />)

    const seguir = screen.getByRole('button', { name: 'Ir a iniciar sesión' })
    expect(seguir).toBeDisabled()
    fireEvent.click(seguir)
    expect(onConfirm).not.toHaveBeenCalled()

    fireEvent.click(screen.getByLabelText(/ya lo guardé/i))
    expect(seguir).toBeEnabled()
    fireEvent.click(seguir)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('el código se puede seleccionar de un toque (select-all) para copiarlo a mano', () => {
    render(<RecoveryCodeNotice code={CODIGO} onConfirm={() => {}} />)

    expect(screen.getByText(CODIGO).className).toMatch(/select-all/)
  })
})
