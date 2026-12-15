import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ApiContext from '@context/apiContext'
import AltaDrawer from '@components/Operativa/AltaDrawer'

// Arnés del AltaDrawer. El test declara los vi.mock de '@hooks/usePrint' y '@utils/toast'.
export const montarAlta = ({ create, data = {}, utils = {}, props = {} } = {}) => {
  const value = {
    tires: { create },
    utils,
    data: { initialStatus: 'Nueva', suggestedCode: 101, tires: [], ...data },
  }
  render(
    <ApiContext.Provider value={value}>
      <AltaDrawer onClose={props.onClose || (() => {})} onCreated={props.onCreated} />
    </ApiContext.Provider>,
  )
}

export const completarAlta = async (user, { serie = 'SN-1', marca = 'Michelin', rodado = '295/80R22.5', dibujo = 'XZE', orden = '55' } = {}) => {
  await user.type(screen.getByLabelText(/N° de serie/), serie)
  await user.type(screen.getByLabelText(/^Marca/), marca)
  await user.type(screen.getByLabelText(/^Rodado/), rodado)
  await user.type(screen.getByLabelText(/^Dibujo/), dibujo)
  await user.type(screen.getByLabelText(/N° de orden/), orden)
}

export const nuevoUser = () => userEvent.setup({ delay: null })
