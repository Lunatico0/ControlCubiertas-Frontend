import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import OrderNumberField from '@components/common/OrderNumberField'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// A9: el operario tipeaba "1001" y no sabía que el sistema lo guarda como "2026-001001".
// Al salir del campo se le muestra cómo se va a registrar, con la MISMA normalización que
// aplica api/tires.js antes de mandar.

const anio = new Date().getFullYear()

const ConRegister = () => {
  const { register, getValues } = useForm({ defaultValues: { orderNumber: '' } })
  return (
    <>
      <OrderNumberField label="N° de orden" {...register('orderNumber')} />
      <button type="button" onClick={() => { document.body.dataset.valor = getValues('orderNumber') }}>leer</button>
    </>
  )
}

describe('A9 · OrderNumberField', () => {
  // En la tablet: el aviso aparecía al salir del campo y empujaba el botón Confirmar durante el
  // toque, así que el primer toque no hacía nada. El lugar del aviso queda reservado desde antes.
  it('el lugar del aviso está reservado ANTES de salir del campo (no mueve los botones)', () => {
    const { container } = render(<OrderNumberField label="N° de orden" defaultValue="" />)
    const zona = container.querySelector('[aria-live="polite"]')
    expect(zona).not.toBeNull()
    expect(zona.style.minHeight).not.toBe('')
  })

  it('al salir del campo muestra cómo se registra', async () => {
    const user = userEvent.setup({ delay: null })
    render(<OrderNumberField label="N° de orden" defaultValue="" />)

    await user.type(screen.getByLabelText(/N° de orden/), '1001')
    expect(screen.queryByText(/Se registra como/)).toBeNull()
    await user.tab()

    expect(screen.getByText(`Se registra como ${anio}-001001`)).toBeInTheDocument()
  })

  it('un valor que no se puede normalizar (letras) no muestra nada', async () => {
    const user = userEvent.setup({ delay: null })
    render(<OrderNumberField label="N° de orden" defaultValue="" />)

    await user.type(screen.getByLabelText(/N° de orden/), 'abc')
    await user.tab()

    expect(screen.queryByText(/Se registra como/)).toBeNull()
  })

  it('un número ya canónico se muestra tal cual', async () => {
    const user = userEvent.setup({ delay: null })
    render(<OrderNumberField label="N° de orden" defaultValue="" />)

    await user.type(screen.getByLabelText(/N° de orden/), '2026-000123')
    await user.tab()

    expect(screen.getByText('Se registra como 2026-000123')).toBeInTheDocument()
  })

  it('es compatible con register de react-hook-form (forwardRef)', async () => {
    const user = userEvent.setup({ delay: null })
    render(<ConRegister />)

    await user.type(screen.getByLabelText(/N° de orden/), '77')
    await user.tab()
    await user.click(screen.getByText('leer'))

    expect(document.body.dataset.valor).toBe('77')
    expect(screen.getByText(`Se registra como ${anio}-000077`)).toBeInTheDocument()
  })

  it('conserva el onBlur que le pasan', async () => {
    const user = userEvent.setup({ delay: null })
    const onBlur = vi.fn()
    render(<OrderNumberField label="N° de orden" defaultValue="" onBlur={onBlur} />)

    await user.click(screen.getByLabelText(/N° de orden/))
    await user.tab()

    expect(onBlur).toHaveBeenCalled()
  })

  it('muestra el error que le pasan debajo del campo', () => {
    render(<OrderNumberField label="N° de orden" error="Ya existe" defaultValue="" />)

    expect(screen.getByText('Ya existe')).toBeInTheDocument()
  })
})

describe('A9 · se usa en TODOS los campos de N° de orden', () => {
  const leer = (f) => readFileSync(resolve(__dirname, `../components/Operativa/${f}`), 'utf8')

  it.each(['TireDrawer.jsx', 'AltaDrawer.jsx'])('%s no usa FloatingField para el N° de orden', (f) => {
    const src = leer(f)
    expect(src).not.toMatch(/<FloatingField[^>]*label="N° de orden"/)
    expect(src).toMatch(/<OrderNumberField/)
  })
})
