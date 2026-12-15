import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Prueba en la tablet Xiaomi (2026-12-15): Reimprimir, Corregir y Deshacer del historial de la
// cubierta medían 30px de alto. En pantalla táctil (pointer: coarse) llegan a 44px.
const src = readFileSync(resolve(__dirname, '../components/Operativa/TireDrawer.jsx'), 'utf8')

describe('botones del historial de la cubierta', () => {
  it('tienen alto táctil de 44px en pointer coarse', () => {
    const btn = src.slice(src.indexOf('const TimelineBtn'), src.indexOf('// ----- Lifecycle stepper'))
    expect(btn).toMatch(/pointer-coarse:min-h-11/)
  })
})
