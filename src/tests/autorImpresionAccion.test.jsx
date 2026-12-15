import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderHook } from "@testing-library/react"
import { SettingsProvider } from "@context/SettingsContext"
import AuthContext from "@context/AuthContext"
import usePrint from "@hooks/usePrint"

// El comprobante que sale al hacer una acción lleva el nombre de quien está logueado.
const printHtml = vi.fn(async () => ({ dispatched: true }))
vi.mock("@hooks/usePrintEngine", () => ({ default: () => ({ printHtml, isPrinting: false }) }))
vi.mock("@api/company", () => ({ getCompanyCached: async () => ({ autoPrint: true }) }))

const wrapperCon = (user) => {
  const Wrapper = ({ children }) => (
    <AuthContext.Provider value={{ user }}>
      <SettingsProvider>{children}</SettingsProvider>
    </AuthContext.Provider>
  )
  return Wrapper
}

beforeEach(() => printHtml.mockClear())

describe("autor en el comprobante de una acción", () => {
  it("usa el nombre del usuario logueado", async () => {
    const { result } = renderHook(() => usePrint(), { wrapper: wrapperCon({ name: "Carla Gómez", email: "c@x.com" }) })
    await result.current.print({ tire: { code: 1 }, actionType: "Asignación" })
    expect(printHtml.mock.calls[0][0]).toContain("Carla Gómez")
  })

  it("sin nombre cae al email", async () => {
    const { result } = renderHook(() => usePrint(), { wrapper: wrapperCon({ email: "c@x.com" }) })
    await result.current.print({ tire: { code: 1 }, actionType: "Asignación" })
    expect(printHtml.mock.calls[0][0]).toContain("c@x.com")
  })
})
