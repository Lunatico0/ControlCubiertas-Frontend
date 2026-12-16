import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fmtMiles, fmtKm } from '@utils/formatNumber'

// Patricio pidió separador de miles con punto en TODOS los km (125.000). Ojo: el
// toLocaleString("es-AR") nativo NO agrupa los números de 4 dígitos (8500 sale "8500"), por eso
// hay una sola función propia y ningún archivo formatea km por su cuenta.
describe('fmtMiles / fmtKm', () => {
  it('agrupa de a tres con punto, incluidos los de 4 dígitos', () => {
    expect(fmtMiles(125000)).toBe('125.000')
    expect(fmtMiles(8500)).toBe('8.500')
    expect(fmtMiles(1234567)).toBe('1.234.567')
    expect(fmtMiles(999)).toBe('999')
    expect(fmtMiles(0)).toBe('0')
  })
  it('redondea decimales y tolera vacíos o textos numéricos', () => {
    expect(fmtMiles(1234.6)).toBe('1.235')
    expect(fmtMiles('45200')).toBe('45.200')
    expect(fmtMiles(null)).toBe('0')
    expect(fmtMiles(undefined)).toBe('0')
    expect(fmtMiles(NaN)).toBe('0')
  })
  it('mantiene el signo', () => {
    expect(fmtMiles(-12500)).toBe('-12.500')
  })
  it('fmtKm agrega la unidad', () => {
    expect(fmtKm(125000)).toBe('125.000 km')
    expect(fmtKm(undefined)).toBe('0 km')
  })
})

describe('ningún archivo formatea km a mano', () => {
  const raiz = resolve(__dirname, '..')
  const archivos = []
  const recorrer = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) { if (n !== 'tests') recorrer(p) } else if (/\.(jsx?|cjs|mjs)$/.test(n)) archivos.push(p)
    }
  }
  recorrer(raiz)
  it('no queda toLocaleString pegado a "km"', () => {
    const malos = archivos.filter((f) => /toLocaleString\([^)]*\)\}?\s*km/.test(readFileSync(f, 'utf8')))
    expect(malos).toEqual([])
  })
})
