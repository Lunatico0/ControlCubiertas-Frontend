import { useState } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import PermissionEditor from '@components/Portal/PermissionEditor'
import { PERMISSION_TEMPLATES, ALL_PERMISSIONS } from '@constants/permissions'

const plantilla = (k) => PERMISSION_TEMPLATES.find((t) => t.key === k)
const todo = () => true

// Arnés controlado: el editor es puro, el estado vive afuera.
let ultimo = []
const Arnes = ({ inicial = [], actorCan = todo, locked = [] }) => {
  const [v, setV] = useState(inicial)
  ultimo = v
  return <PermissionEditor value={v} onChange={setV} actorCan={actorCan} lockedKeys={locked} />
}
const caja = (nombre) => screen.getByRole('checkbox', { name: nombre })

describe('PermissionEditor', () => {
  it('elegir una plantilla pre-tilda y avisa cuántos', () => {
    render(<Arnes />)
    fireEvent.click(screen.getByRole('button', { name: 'Encargado' }))
    const esperado = plantilla('encargado').permissions
    expect([...ultimo].sort()).toEqual([...esperado].sort())
    expect(screen.getByText(new RegExp(`Se tildaron ${esperado.length} permisos de .Encargado.`))).toBeInTheDocument()
    expect(screen.getByText(/Cambiar un tilde no afecta a nadie más/)).toBeInTheDocument()
  })

  it('"Sin nada" deja todo destildado', () => {
    render(<Arnes inicial={plantilla('operario').permissions} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sin nada' }))
    expect(ultimo).toEqual([])
  })

  it('el tilde de grupo queda parcial con algunos y completa/vacía al tocarlo', () => {
    render(<Arnes inicial={['vehicles.view']} />)
    expect(caja('Vehículos (todo el grupo)')).toBePartiallyChecked()
    fireEvent.click(caja('Vehículos (todo el grupo)'))
    expect(ultimo.filter((k) => k.startsWith('vehicles.'))).toHaveLength(5)
    expect(caja('Vehículos (todo el grupo)')).toBeChecked()
    fireEvent.click(caja('Vehículos (todo el grupo)'))
    expect(ultimo.filter((k) => k.startsWith('vehicles.'))).toHaveLength(0)
  })

  it('tildar cierra requisitos y destildar destilda dependientes', () => {
    render(<Arnes />)
    fireEvent.click(caja('Bajar km (con motivo)'))
    expect(ultimo.sort()).toEqual(['vehicles.kmDown', 'vehicles.km', 'vehicles.view'].sort())
    fireEvent.click(caja('Ver vehículos y su historial'))
    expect(ultimo).toEqual([])
  })

  it('marca SENSIBLE los permisos delicados', () => {
    render(<Arnes />)
    expect(screen.getAllByText('SENSIBLE').length).toBeGreaterThanOrEqual(5)
  })

  it('no deja tildar lo que el actor no tiene (deshabilitado), ni su cadena', () => {
    const actor = (k) => ['tires.view', 'vehicles.view', 'vehicles.km'].includes(k)
    render(<Arnes actorCan={actor} />)
    expect(caja('Bajar km (con motivo)')).toBeDisabled()
    expect(caja('Dar de baja (descartar)')).toBeDisabled()
    expect(caja('Ver cubiertas y su historial')).toBeEnabled()
    fireEvent.click(caja('Bajar km (con motivo)'))
    expect(ultimo).toEqual([])
  })

  it('una plantilla solo pre-tilda lo que el actor puede dar', () => {
    const actor = (k) => plantilla('operario').permissions.includes(k)
    render(<Arnes actorCan={actor} />)
    fireEvent.click(screen.getByRole('button', { name: 'Administración' }))
    expect([...ultimo].sort()).toEqual([...plantilla('operario').permissions].sort())
  })

  it('la llave bloqueada (uno mismo) no se puede destildar, ni por grupo ni por cascada', () => {
    const inicial = ALL_PERMISSIONS
    render(<Arnes inicial={inicial} locked={['users.permissions']} />)
    expect(caja('Gestionar usuarios y permisos (la llave)')).toBeDisabled()
    fireEvent.click(caja('Usuarios (todo el grupo)'))
    expect(ultimo).toContain('users.permissions')
    fireEvent.click(caja('Crear, desactivar y resetear claves de usuarios'))
    expect(caja('Crear, desactivar y resetear claves de usuarios')).toBeDisabled()
  })
})
