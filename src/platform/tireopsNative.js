import { registerPlugin } from "@capacitor/core"

// Puente al plugin nativo de la app Android. Un solo lugar para poder mockearlo en tests.
export const TireOpsNative = registerPlugin("TireOpsNative")
