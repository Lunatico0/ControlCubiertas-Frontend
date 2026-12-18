import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { hasAdminAccess, adminSections } from '@utils/permissions'

const auth = { permissions: [] }
vi.mock('@context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'X', permissions: auth.permissions } }) }))
vi.mock('@utils/toast', () => ({ showToast: vi.fn() }))
vi.mock('@api/company', () => ({ invalidateCompanyCache: vi.fn() }))
vi.mock('@api/admin', () => ({
  getCompany: vi.fn(async () => ({
    name: 'Acme', cuit: '', phone: '', address: '', receiptPrefix: '0001', receiptFooter: '',
    plan: 'free', status: 'active', stockStatuses: [{ name: 'Nueva', role: 'initial' }, { name: 'Baja', role: 'discard' }],
    plateSeparator: '', plateFormats: ['AAA000'], tireCodePrefix: '', autoPrint: true,
  })),
  updateCompany: vi.fn(),
  getSummary: vi.fn(async () => ({ cubiertas: { byStatus: {} } })),
}))
import CompanySettings from '@components/Portal/CompanySettings'

const can = (perms) => (k) => perms.includes(k)

describe('Panel: botón y secciones por permiso', () => {
  it('sin ninguna llave del panel no hay acceso ni secciones', () => {
    expect(hasAdminAccess(can(['tires.view', 'tires.create']))).toBe(false)
    expect(adminSections(can(['tires.view']))).toEqual([])
  })

  it('con una sola llave del panel hay acceso y solo esa sección', () => {
    expect(hasAdminAccess(can(['reports.view']))).toBe(true)
    expect(adminSections(can(['users.view'])).length).toBe(1)
  })
})

describe('Empresa: solo lectura vs edición', () => {
  it('con company.view se ve sin Guardar y con campos deshabilitados', async () => {
    auth.permissions = ['company.view']
    render(<CompanySettings />)
    await screen.findByRole('heading', { name: 'Empresa' })
    expect(screen.queryByRole('button', { name: /guardar cambios/i })).toBeNull()
    expect(document.querySelector('fieldset').disabled).toBe(true)
  })

  it('con company.edit aparece Guardar y los campos son editables', async () => {
    auth.permissions = ['company.view', 'company.edit']
    render(<CompanySettings />)
    await screen.findByRole('heading', { name: 'Empresa' })
    expect(screen.getByRole('button', { name: /guardar cambios/i })).toBeInTheDocument()
    expect(document.querySelector('fieldset').disabled).toBe(false)
  })
})
