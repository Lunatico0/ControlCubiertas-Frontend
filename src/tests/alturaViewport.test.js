import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Prueba en la tablet Xiaomi (2026-12-15): con la barra de Chrome visible, el contenedor raíz en
// 100vh medía la altura del viewport GRANDE (barra oculta), 96px más que lo visible. El documento
// entero scrolleaba, el encabezado se iba para arriba y el avatar, la ayuda y "Salir" del
// sidebar quedaban tapados abajo. 100dvh sigue a la barra y el layout calza siempre.
const app = readFileSync(resolve(__dirname, '../App.jsx'), 'utf8')

describe('altura del contenedor raíz', () => {
  it('usa el viewport dinámico, no 100vh', () => {
    expect(app).toMatch(/height: "100dvh"/)
    expect(app).not.toMatch(/height: "100vh"/)
  })
})
