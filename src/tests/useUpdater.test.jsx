import { describe, it, expect, vi, afterEach } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"
import { useUpdater } from "@hooks/useUpdater"

// Caso Android: instalar puede pedir un permiso del sistema (needsPermission). El updater
// emite update:error, y el modal no puede quedar trabado en "installing".

vi.mock("@utils/toast", () => ({ showToast: vi.fn() }))

const mkApi = () => {
  const cbs = {}
  return {
    cbs,
    getVersion: vi.fn(async () => "2.5.0"),
    checkForUpdates: vi.fn(),
    listReleases: vi.fn(async () => [{ version: "2.6.0", name: "v2.6.0", notes: "", date: "", size: 1 }]),
    downloadUpdate: vi.fn(),
    installUpdate: vi.fn(),
    installOnNextLaunch: vi.fn(),
    onUpdateAvailable: (cb) => { cbs.available = cb },
    onUpdateNotAvailable: (cb) => { cbs.notAvailable = cb },
    onUpdateProgress: (cb) => { cbs.progress = cb },
    onUpdateDownloaded: (cb) => { cbs.downloaded = cb },
    onUpdateError: (cb) => { cbs.error = cb },
    removeListener: vi.fn(),
  }
}

afterEach(() => {
  delete window.__updaterMock
})

describe("useUpdater", () => {
  it("un update:error estando en installing vuelve a la lista", async () => {
    const api = mkApi()
    window.__updaterMock = api
    const { result } = renderHook(() => useUpdater())
    await act(async () => { result.current.openModal() })
    await waitFor(() => expect(result.current.phase).toBe("list"))
    act(() => { result.current.installNow("2.6.0") })
    expect(result.current.phase).toBe("installing")
    act(() => { api.cbs.error({}, "Habilitá 'Instalar apps desconocidas'") })
    expect(result.current.phase).toBe("list")
  })

  it("un update:error fuera de installing no cambia la fase", async () => {
    const api = mkApi()
    window.__updaterMock = api
    const { result } = renderHook(() => useUpdater())
    await act(async () => { result.current.openModal() })
    await waitFor(() => expect(result.current.phase).toBe("list"))
    act(() => { api.cbs.error({}, "x") })
    expect(result.current.phase).toBe("list")
  })
})
