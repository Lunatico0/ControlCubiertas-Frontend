import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Contraste WCAG 2.2 AA (4.5:1) de los tokens que la app usa como texto chico. Lee index.css
// como texto, igual que consistenciaVisual.test.jsx, y calcula la razón con la fórmula oficial.

const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8')

const bloque = (selector) => {
  const i = css.indexOf(selector)
  return css.slice(i, css.indexOf('\n}', i))
}
const token = (bloqueCss, nombre) => bloqueCss.match(new RegExp(nombre + String.raw`:\s*(#[0-9A-Fa-f]{6})`))[1]

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const razon = (a, b) => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const claro = bloque('[data-app-theme="light"] {')
// En oscuro los grises viven en un bloque distinto al de los fondos: se juntan acá.
const oscuro = bloque('[data-app-theme="dark"] {') + css.slice(css.indexOf('--tx:#FFFFFF'), css.indexOf('--tx:#FFFFFF') + 400)
const fondos = (b) => ['--bg', '--card', '--elev', '--input', '--hover'].map((n) => token(b, n))

describe('contraste AA de los tokens de texto', () => {
  it.each([['--tx-4'], ['--tx-5'], ['--tx-6'], ['--ink-lime'], ['--ink-teal'], ['--ink-orange'], ['--ink-red']])(
    'tema claro: %s llega a 4.5:1 sobre todos los fondos',
    (nombre) => {
      const fg = token(claro, nombre)
      for (const bg of fondos(claro)) expect(razon(fg, bg)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each([['--tx-4'], ['--tx-5'], ['--tx-6']])('tema oscuro: %s llega a 4.5:1 sobre todos los fondos', (nombre) => {
    const fg = token(oscuro, nombre)
    for (const bg of [...fondos(oscuro), token(oscuro, '--toast')]) expect(razon(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })
})

// Patricio pidió más contraste en los textos chicos y tenues (2026-12-15), sin salirse de la
// paleta: AA (4.5) quedaba justo y en la tablet se leían flojos. Piso nuevo: 6:1 en oscuro y
// 5.5:1 en claro para toda la rampa que se usa como texto secundario.
describe('contraste reforzado de los textos secundarios', () => {
  it.each([['--tx-3'], ['--tx-4'], ['--tx-5'], ['--tx-6']])('tema oscuro: %s llega a 6:1', (nombre) => {
    const fg = token(oscuro, nombre)
    for (const bg of [...fondos(oscuro), token(oscuro, '--toast')]) expect(razon(fg, bg)).toBeGreaterThanOrEqual(6)
  })
  it.each([['--tx-3'], ['--tx-4'], ['--tx-5'], ['--tx-6']])('tema claro: %s llega a 5.5:1', (nombre) => {
    const fg = token(claro, nombre)
    for (const bg of fondos(claro)) expect(razon(fg, bg)).toBeGreaterThanOrEqual(5.5)
  })
})

describe('borde de los campos (no texto, WCAG 1.4.11: 3:1)', () => {
  const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8')
  const tok = (bloque, n) => bloque.match(new RegExp(String.raw`--${n}:\s*(#[0-9A-Fa-f]{6})`))[1]
  const oscuro = css.slice(css.indexOf('[data-app-theme="dark"]'), css.indexOf('[data-app-theme="light"]'))
  const claro = css.slice(css.indexOf('[data-app-theme="light"]'))
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

  it.each([['claro', claro], ['oscuro', oscuro]])('--bd-input llega a 3:1 sobre --input en el tema %s', (_, bloque) => {
    expect(ratio(tok(bloque, 'bd-input'), tok(bloque, 'input'))).toBeGreaterThanOrEqual(3)
  })
  it('.ff-control usa --bd-input', () => {
    expect(css).toMatch(/\.ff-control \{[^}]*border: 1px solid var\(--bd-input\)/)
  })
})
