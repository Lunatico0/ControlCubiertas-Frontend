import {
  ALL_PERMISSIONS, PERMISSION_GROUPS, PERMISSION_REQUIRES, PERMISSION_TEMPLATES, KEY_PERMISSION,
  validatePermissionSet, effectivePermissions,
} from '@constants/permissions'

describe('constants/permissions', () => {
  it('tiene 22 claves en 6 grupos, sin repetidas', () => {
    expect(PERMISSION_GROUPS).toHaveLength(6)
    expect(ALL_PERMISSIONS).toHaveLength(22)
    expect(new Set(ALL_PERMISSIONS).size).toBe(22)
  })

  it('toda dependencia apunta a una clave que existe', () => {
    for (const [k, reqs] of Object.entries(PERMISSION_REQUIRES)) {
      expect(ALL_PERMISSIONS).toContain(k)
      reqs.forEach((r) => expect(ALL_PERMISSIONS).toContain(r))
    }
  })

  it('las 4 plantillas son conjuntos válidos', () => {
    expect(PERMISSION_TEMPLATES.map((t) => t.key)).toEqual(['operario', 'encargado', 'administracion', 'ninguno'])
    for (const t of PERMISSION_TEMPLATES) expect(validatePermissionSet(t.permissions).ok).toBe(true)
  })

  it('la llave es users.permissions y solo administracion la trae', () => {
    const conLlave = PERMISSION_TEMPLATES.filter((t) => t.permissions.includes(KEY_PERMISSION)).map((t) => t.key)
    expect(conLlave).toEqual(['administracion'])
  })

  it('sin array permissions resuelve por rol legacy', () => {
    expect(effectivePermissions({ role: 'tenant-admin' })).toHaveLength(22)
    expect(effectivePermissions({ role: 'operator' })).not.toContain('vehicles.kmDown')
    expect(effectivePermissions({ role: 'x', permissions: [] })).toEqual([])
  })
})
