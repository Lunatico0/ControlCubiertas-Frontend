import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderHook, act } from "@testing-library/react"

// En el WebView de Android window.print no anda: el motor arma el MISMO documento pero lo
// entrega al plugin nativo (PrintManager). Sigue sin saber si el papel salió: resuelve
// { dispatched: true }.

const printHtmlNativo = vi.fn()

vi.mock("@/platform/tireopsNative", () => ({
  TireOpsNative: { printHtml: (...a) => printHtmlNativo(...a) },
}))
vi.mock("@/utils/platform", () => ({
  isAndroidApp: () => true,
  default: () => true,
}))

import usePrintEngine from "@hooks/usePrintEngine"

beforeEach(() => {
  printHtmlNativo.mockReset()
  printHtmlNativo.mockResolvedValue({ dispatched: true })
  vi.stubGlobal("open", vi.fn())
})

describe("usePrintEngine en la app Android", () => {
  it("no abre window.open y manda el documento completo al plugin", async () => {
    const { result } = renderHook(() => usePrintEngine())
    await act(async () => {
      await result.current.printHtml("<p>comprobante-xyz</p>", "C-7")
    })
    expect(window.open).not.toHaveBeenCalled()
    expect(printHtmlNativo).toHaveBeenCalledTimes(1)
    const { html, jobName } = printHtmlNativo.mock.calls[0][0]
    expect(jobName).toBe("C-7")
    expect(html).toMatch(/<!DOCTYPE html>/i)
    expect(html).toMatch(/@font-face/)
    expect(html).toMatch(/id="print-root"/)
    expect(html).toMatch(/class="receipt-container"/)
    expect(html).toMatch(/comprobante-xyz/)
  })

  it("incluye un script inline que espera las fuentes y ajusta a la hoja", async () => {
    const { result } = renderHook(() => usePrintEngine())
    await act(async () => {
      await result.current.printHtml("<p>x</p>")
    })
    const { html } = printHtmlNativo.mock.calls[0][0]
    expect(html).toMatch(/<script>[\s\S]*document\.fonts[\s\S]*<\/script>/)
    expect(html).toMatch(/1045/)
    expect(html).toMatch(/scrollHeight/)
  })

  it("resuelve { dispatched: true } y apaga isPrinting", async () => {
    const { result } = renderHook(() => usePrintEngine())
    let out
    await act(async () => {
      out = await result.current.printHtml("<p>x</p>")
    })
    expect(out).toEqual({ dispatched: true })
    expect(result.current.isPrinting).toBe(false)
  })

  it("si el plugin rechaza, rechaza la promesa y apaga isPrinting", async () => {
    printHtmlNativo.mockRejectedValue(new Error("sin impresora"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    const { result } = renderHook(() => usePrintEngine())
    await act(async () => {
      await expect(result.current.printHtml("<p>x</p>")).rejects.toThrow("sin impresora")
    })
    expect(result.current.isPrinting).toBe(false)
  })
})

describe("el script inline del documento de Android", () => {
  it("escala el comprobante cuando excede la hoja", async () => {
    const { result } = renderHook(() => usePrintEngine())
    await act(async () => {
      await result.current.printHtml("<p>x</p>")
    })
    const { html } = printHtmlNativo.mock.calls[0][0]
    const codigo = html.match(/<script>([\s\S]*)<\/script>/)[1]

    document.body.innerHTML = '<div id="print-root"><div class="receipt-container"></div></div>'
    const contenido = document.querySelector(".receipt-container")
    Object.defineProperty(contenido, "scrollHeight", { value: 2090 })
    new Function(codigo)()
    await new Promise((r) => setTimeout(r, 0))

    expect(contenido.style.transform).toBe("scale(0.5)")
    expect(document.getElementById("print-root").style.height).toBe("1045px")
  })
})
