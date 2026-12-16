import { Capacitor } from "@capacitor/core"

// true sólo dentro del WebView de la app Android (Capacitor). En web y Electron es false.
export const isAndroidApp = () => {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android"
  } catch {
    return false
  }
}

export default isAndroidApp
