import {
  grantWithRequirements, revokeWithDependents, groupState, toggleGroup,
  matchTemplate, templateSummary, hasAdminAccess, firstAllowedRoute, adminSections,
} from '@utils/permissions'
import { PERMISSION_GROUPS, PERMISSION_TEMPLATES, ALL_PERMISSIONS } from '@constants/permissions'

const canOf = (list) => (k) => list.includes(k)

describe('cierre de dependencias', () => {
  it('tildar agrega los requisitos transitivos', () => {
    const r = grantWithRequirements([], 'users.permissions')
    expect(r.sort()).toEqual(['users.manage', 'users.permissions', 'users.view'])
  })

  it('tildar kmDown trae view y km', () => {
    expect(grantWithRequirements([], 'vehicles.kmDown').sort()).toEqual(['vehicles.km', 'vehicles.kmDown', 'vehicles.view'])
  })

  it('destildar quita los dependientes transitivos', () => {
    const r = revokeWithDependents(['users.view', 'users.manage', 'users.permissions'], 'users.view')
    expect(r).toEqual([])
  })

  it('destildar vehicles.km quita kmDown pero deja view', () => {
    const r = revokeWithDependents(['vehicles.view', 'vehicles.km', 'vehicles.kmDown'], 'vehicles.km')
    expect(r).toEqual(['vehicles.view'])
  })
})

describe('grupo', () => {
  const g = PERMISSION_GROUPS.find((x) => x.key === 'vehicles')
  it('estado none/some/all', () => {
    expect(groupState(g, [])).toBe('none')
    expect(groupState(g, ['vehicles.view'])).toBe('some')
    expect(groupState(g, g.permissions.map((p) => p.key))).toBe('all')
  })

  it('tildar el grupo agrega solo lo permitido y cierra requisitos', () => {
    const r = toggleGroup(g, [], { allowed: canOf(['vehicles.view', 'vehicles.km']) })
    expect(r.sort()).toEqual(['vehicles.km', 'vehicles.view'])
  })

  it('un grupo parcial se completa al tocarlo, uno completo se vacia', () => {
    const todo = ALL_PERMISSIONS
    expect(groupState(g, toggleGroup(g, ['vehicles.view'], { allowed: canOf(todo) }))).toBe('all')
    expect(toggleGroup(g, g.permissions.map((p) => p.key), { allowed: canOf(todo) })).toEqual([])
  })

  it('no vacia lo bloqueado', () => {
    const r = toggleGroup(PERMISSION_GROUPS.find((x) => x.key === 'users'), ['users.view', 'users.manage', 'users.permissions'], { allowed: canOf(ALL_PERMISSIONS), locked: ['users.permissions'] })
    expect(r).toContain('users.permissions')
  })
})

describe('plantilla', () => {
  it('igual a una plantilla', () => {
    const op = PERMISSION_TEMPLATES.find((t) => t.key === 'operario')
    expect(matchTemplate([...op.permissions].reverse()).key).toBe('operario')
    expect(templateSummary(op.permissions)).toBe('Igual a: Operario de taller')
  })
  it('personalizado si no coincide con ninguna', () => {
    expect(matchTemplate(['tires.view'])).toBeNull()
    expect(templateSummary(['tires.view'])).toBe('Personalizado')
  })
  it('vacio es Sin nada', () => {
    expect(templateSummary([])).toBe('Igual a: Sin nada')
  })
})

describe('panel y rutas', () => {
  it('acceso al panel con cualquiera de los 5 permisos', () => {
    for (const k of ['receipts.list', 'receipts.design', 'reports.view', 'company.view', 'users.view']) expect(hasAdminAccess(canOf([k]))).toBe(true)
    expect(hasAdminAccess(canOf(['tires.view', 'company.edit']))).toBe(false)
  })

  it('secciones del panel por permiso', () => {
    const keys = (l) => adminSections(canOf(l)).map((s) => s.key)
    expect(keys(['reports.view'])).toEqual(['resumen', 'reportes'])
    expect(keys(['users.view'])).toEqual(['usuarios'])
    expect(keys(['company.view'])).toEqual(['empresa'])
    expect(keys(['receipts.list'])).toEqual(['comprobantes'])
    expect(keys(['receipts.design'])).toEqual(['editor'])
  })

  it('primer destino permitido', () => {
    expect(firstAllowedRoute(canOf(['tires.view']))).toBe('/inicio')
    expect(firstAllowedRoute(canOf(['users.view']))).toBe('/admin/usuarios')
    expect(firstAllowedRoute(canOf([]))).toBe('/cuenta')
  })
})
