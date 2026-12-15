import { describe, it, expect } from "vitest"
import { generateReceiptHTML } from "@utils/receipt-html"
import { buildUnassignPrintData, buildAssignPrintData, buildReprintData } from "@utils/print-data"

const vehiculo = { id: "v1", licensePlate: "AB123CD", mobile: "Móvil 7", brand: "Scania", type: "Camión" }
const tire = { _id: "t1", code: 5, serialNumber: "S1", brand: "Pirelli", size: "295", pattern: "X", status: "Montada", vehicle: vehiculo, position: "E1-DI" }

describe("comprobante: datos del vehículo", () => {
  it("el impreso formatea la patente con el separador del tenant y suma posición, marca y tipo", () => {
    const html = generateReceiptHTML(
      { tire: { code: 5 }, vehicle: { ...vehiculo, position: "E1-DI" }, actionType: "Asignación" },
      "dynamic", null, { plateSeparator: "-" },
    )
    expect(html).toContain("AB-123-CD")
    expect(html).not.toContain(">AB123CD<")
    expect(html).toContain("Posición")
    expect(html).toContain("E1-DI")
    expect(html).toContain("Scania")
    expect(html).toContain("Camión")
  })

  it("sin posición, marca o tipo no imprime filas vacías ni guiones", () => {
    const html = generateReceiptHTML(
      { tire: { code: 5 }, vehicle: { licensePlate: "AB123CD", mobile: "M1" }, actionType: "Asignación" },
      "dynamic", null, {},
    )
    expect(html).toContain("AB123CD")
    expect(html).not.toContain("Posición")
    expect(html).not.toMatch(/>—</)
  })

  it("la Desasignación muestra el vehículo previo de la cubierta y su posición", () => {
    const updated = { tire: { kilometers: 900, vehicle: null }, kmRecorridos: 400 }
    const data = buildUnassignPrintData(tire, updated, { orderNumber: "O1", kmBaja: 900 }, "0001-00000001")
    expect(data.vehicle.mobile).toBe("Móvil 7")
    expect(data.vehicle.licensePlate).toBe("AB123CD")
    expect(data.vehicle.position).toBe("E1-DI")
  })

  it("la Asignación lleva la posición elegida", () => {
    const updated = { tire: { kilometers: 0, vehicle: vehiculo, position: "E2-TD" } }
    const data = buildAssignPrintData({ ...tire, vehicle: null }, updated, { orderNumber: "O1", kmAlta: 0 }, "0001-00000002")
    expect(data.vehicle.position).toBe("E2-TD")
  })

  it("la reimpresión usa vehicle, o fromVehicle si es una desasignación, y la posición", () => {
    const base = { type: "Desasignación", position: "E1-DI" }
    expect(buildReprintData({ ...base, vehicle: null, fromVehicle: vehiculo }, { code: 5 }).vehicle)
      .toMatchObject({ licensePlate: "AB123CD", brand: "Scania", position: "E1-DI" })
    const otro = { licensePlate: "ZZ999ZZ", mobile: "M2" }
    expect(buildReprintData({ ...base, vehicle: otro, fromVehicle: vehiculo }, { code: 5 }).vehicle.licensePlate).toBe("ZZ999ZZ")
  })
})
