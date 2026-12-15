import { describe, it, expect } from "vitest"
import { generateReceiptHTML } from "@utils/receipt-html"
import { buildReprintData } from "@utils/print-data"
import { autorDeComprobante } from "@utils/historialAutor"

// El comprobante dice quién registró el movimiento. Antes la tabla del panel mostraba "?" y
// "—", y el impreso no lo decía en ningún lado.
describe("autor en el comprobante", () => {
  it("el impreso muestra quién registró el movimiento", () => {
    const html = generateReceiptHTML({ tire: { code: 1 }, actionType: "Alta de cubierta", autor: "Carla Gómez" }, "dynamic")
    expect(html).toContain("Registró")
    expect(html).toContain("Carla Gómez")
  })

  it("sin autor no inventa la línea (preview del editor, impresos viejos)", () => {
    const html = generateReceiptHTML({ tire: { code: 1 }, actionType: "Alta de cubierta" }, "dynamic")
    expect(html).not.toContain("Registró")
  })

  it("la reimpresión desde el timeline toma user.name de la entrada", () => {
    const data = buildReprintData({ type: "Asignación", user: { id: "u1", name: "Ana" } }, { code: 5 })
    expect(data.autor).toBe("Ana")
  })

  it("la reimpresión desde el panel toma el usuario del listado", () => {
    const data = buildReprintData({ type: "Estado", usuario: "Beto" }, { code: 5 })
    expect(data.autor).toBe("Beto")
  })

  it("una entrada vieja sin autor sale como Sin registro, nunca ? ni —", () => {
    expect(buildReprintData({ type: "Alta" }, { code: 5 }).autor).toBe("Sin registro")
    expect(autorDeComprobante({ usuario: null })).toBe("Sin registro")
    expect(autorDeComprobante({ usuario: "  " })).toBe("Sin registro")
    expect(autorDeComprobante({ usuario: "Dana" })).toBe("Dana")
  })

  it("la reimpresión usa la fecha del movimiento, no la de hoy", () => {
    const data = buildReprintData({ type: "Alta", date: "2026-03-10T15:00:00.000Z" }, { code: 5 })
    const html = generateReceiptHTML(data, "dynamic")
    expect(html).toContain("10/3/2026")
  })
})
