import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Prueba en la tablet Xiaomi (2026-12-15): la x de "Cerrar aviso" medía 26x26, muy por debajo
// de los 44px mínimos de un objetivo táctil. Con guantes o dedo grueso en el taller no se acierta.
const host = readFileSync(resolve(__dirname, '../components/dialog/DialogHost.jsx'), 'utf8')

describe('botón Cerrar aviso del toast', () => {
  it('tiene un área táctil de 44px', () => {
    const boton = host.slice(host.indexOf('aria-label="Cerrar aviso"'))
    expect(boton).toMatch(/width: 44, height: 44/)
  })
})
