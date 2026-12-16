// Separador de miles con punto (125.000). No se usa toLocaleString("es-AR"): ese locale NO agrupa
// los números de 4 dígitos (8500 sale "8500") y los km tienen que verse igual en todos lados.
export const fmtMiles = (n) => {
  const v = Math.round(Number(n))
  if (!Number.isFinite(v)) return '0'
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export const fmtKm = (n) => `${fmtMiles(n)} km`
