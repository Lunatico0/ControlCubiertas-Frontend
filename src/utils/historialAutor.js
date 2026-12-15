// Quién hizo un movimiento del historial. `user` es un snapshot { id, name } que guarda el
// backend al escribir la entrada. Las entradas viejas no lo tienen, y las de un token anterior
// al claim `name` traen solo el id: en ambos casos "Sin registro", nunca un nombre inventado.
export const SIN_REGISTRO = "Sin registro"

export const autorDeEntrada = (h) => {
  const nombre = typeof h?.user?.name === "string" ? h.user.name.trim() : ""
  return nombre || SIN_REGISTRO
}

// Autor de una fila del panel de comprobantes (o de la entrada que se reimprime): `usuario` es el
// nombre que arma receipts.service; `user` el snapshot crudo de History.
export const autorDeComprobante = (c) => {
  const nombre = [c?.user?.name, c?.usuario].find((v) => typeof v === "string" && v.trim())
  return nombre ? nombre.trim() : SIN_REGISTRO
}

// Línea que ve el operario en el timeline.
export const textoDeAutor = (h) => {
  const autor = autorDeEntrada(h)
  return autor === SIN_REGISTRO ? SIN_REGISTRO : `Por ${autor}`
}
