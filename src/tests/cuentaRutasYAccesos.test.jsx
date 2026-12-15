import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import Login from '@components/Auth/Login'

// Accesos a la recuperación y a la cuenta: el link del login, las rutas nuevas y los accesos del
// panel y de la operativa. Los de estructura se leen del fuente (como rutasOperativa.test.jsx).

vi.mock('@context/AuthContext', () => ({ useAuth: () => ({ login: vi.fn(), isAuthenticated: false }) }))
vi.mock('@context/ThemeContext', () => ({ useTheme: () => ({ isDarkMode: true }) }))

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const leer = (rel) => readFileSync(resolve(raiz, rel), 'utf8')

describe('Login · ¿Olvidaste tu contraseña?', () => {
  it('es un link visible a /recuperar con alto táctil de 44px', () => {
    render(<MemoryRouter><Login /></MemoryRouter>)

    const link = screen.getByRole('link', { name: /¿olvidaste tu contraseña\?/i })
    expect(link).toHaveAttribute('href', '/recuperar')
    expect(parseInt(link.style.minHeight, 10)).toBeGreaterThanOrEqual(44)
  })
})

describe('rutas nuevas', () => {
  const app = leer('src/App.jsx')

  it('/recuperar es pública (fuera de RequireAuth)', () => {
    expect(app).toMatch(/path="\/recuperar"\s+element=\{<Recuperar \/>\}/)
  })

  it('/cuenta cuelga de la operativa y /admin/cuenta del panel, con el mismo componente', () => {
    expect(app).toMatch(/<Route path="cuenta" element=\{<Cuenta padded \/>\}/)
    expect(app).toMatch(/<Route path="cuenta" element=\{<Cuenta \/>\}/)
  })
})

describe('accesos', () => {
  it('el panel admin tiene Cuenta activa y ya no el chip PRÓXIMAMENTE', () => {
    const admin = leer('src/components/Portal/AdminLayout.jsx')

    expect(admin).toMatch(/to: "\/admin\/cuenta", label: "Cuenta"/)
    expect(admin).not.toMatch(/PRÓXIMAMENTE/)
  })

  it('la operativa lleva a /cuenta desde el perfil del sidebar y desde la hoja Más del celular', () => {
    const op = leer('src/components/Operativa/OperativaLayout.jsx')
    const sidebar = leer('src/components/Layout/AppSidebar.jsx')

    expect(op).toMatch(/\/cuenta/)
    expect(op).toMatch(/onAccount=/)
    expect(sidebar).toMatch(/onAccount/)
    expect(sidebar).toMatch(/aria-label="Mi cuenta"/)
  })
})
