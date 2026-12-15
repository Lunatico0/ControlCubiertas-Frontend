import { describe, it, expect } from "vitest"
import { COMPROBANTES_CSV_HEAD, comprobanteCsvRow, vehiculoDeComprobante } from "@utils/print-data"

const item = {
  id: "h1", numero: "0001-00000049", fecha: "2026-03-10T15:00:00.000Z", tipo: "Asignación",
  cubierta: { id: "t1", code: 12, brand: "Pirelli", size: "295", pattern: "X", serialNumber: "SER-1" },
  vehicle: { id: "v1", licensePlate: "AB123CD", mobile: "Móvil 7", brand: "Scania", type: null },
  fromVehicle: null, position: "E1-DI", patente: "AB123CD", movil: "Móvil 7",
  km: 500, kmAlta: 100, kmBaja: null, status: "Montada", orden: "O-9", usuario: "Ana",
}

describe("CSV de comprobantes", () => {
  it("las columnas son las separadas, en orden", () => {
    expect(COMPROBANTES_CSV_HEAD).toEqual([
      "N° comprobante", "Fecha", "Tipo", "Cubierta", "Serie", "Marca cubierta", "Móvil", "Patente", "Posición",
      "Km recorridos", "Odómetro al montar", "Odómetro al desmontar", "Estado", "N° de orden", "Usuario",
    ])
  })

  it("arma la fila con patente formateada y celdas vacías como cadena vacía", () => {
    const row = comprobanteCsvRow(item, { plateSep: "-" })
    expect(row).toHaveLength(COMPROBANTES_CSV_HEAD.length)
    expect(row[0]).toBe("0001-00000049")
    expect(row[3]).toBe("#12")
    expect(row.slice(4, 9)).toEqual(["SER-1", "Pirelli", "Móvil 7", "AB-123-CD", "E1-DI"])
    expect(row[9]).toBe("")
    expect(row[10]).toBe(100)
    expect(row[11]).toBe("")
    expect(row.slice(12)).toEqual(["Montada", "O-9", "Ana"])
    expect(row.some((c) => c === null || c === undefined || c === "—" || c === "?")).toBe(false)
  })

  it("la Desasignación toma el vehículo de fromVehicle y calcula km recorridos", () => {
    const des = { ...item, tipo: "Desasignación", vehicle: null, patente: null, movil: null,
      fromVehicle: { id: "v1", licensePlate: "AB123CD", mobile: "Móvil 7", brand: "Scania", type: null },
      kmAlta: 100, kmBaja: 900 }
    const row = comprobanteCsvRow(des, { plateSep: "" })
    expect(row[6]).toBe("Móvil 7")
    expect(row[7]).toBe("AB123CD")
    expect(row[9]).toBe(800)
    expect(row[11]).toBe(900)
    expect(vehiculoDeComprobante(des).mobile).toBe("Móvil 7")
  })

  it("una desasignación vieja sin fromVehicle deja las celdas vacías", () => {
    const row = comprobanteCsvRow({ ...item, tipo: "Desasignación", vehicle: null, fromVehicle: null, patente: null, movil: null, position: null }, {})
    expect(row.slice(6, 9)).toEqual(["", "", ""])
  })

  it("sin cubierta ni autor: vacío y Sin registro", () => {
    const row = comprobanteCsvRow({ numero: "1", fecha: null, tipo: "Alta", cubierta: null }, {})
    expect(row[3]).toBe("")
    expect(row[1]).toBe("")
    expect(row[14]).toBe("Sin registro")
  })
})
