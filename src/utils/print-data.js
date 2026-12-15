import { autorDeComprobante } from "./historialAutor"
import { formatPlate } from "./plateFormat"

const defaultVehicle = {
  mobile: "Sin asignar",
  licensePlate: "Sin asignar",
}

// Vehículo del comprobante con la posición en la que estaba la cubierta. Sin vehículo cae al
// default, que el impreso omite.
const withPosition = (vehicle, position) =>
  vehicle && typeof vehicle === "object" ? { ...vehicle, ...(position ? { position } : {}) } : defaultVehicle

const buildBaseTire = (tire) => ({
  code: tire.code,
  serialNumber: tire.serialNumber,
  brand: tire.brand,
  size: tire.size,
  pattern: tire.pattern,
})

const SIN_COMPROBANTE = "0000-00000000"

const withReceipt = (data, receiptNumber) => ({
  ...data,
  receiptNumber: receiptNumber || SIN_COMPROBANTE,
})

// Título de la ventana de impresión = nombre que el diálogo propone al guardar como PDF.
// "Desasignación 0001-00000049". Sin los caracteres que Windows rechaza en un archivo.
export const nombreComprobante = (data) => {
  const numero = data?.receiptNumber && data.receiptNumber !== SIN_COMPROBANTE ? data.receiptNumber : ""
  return [data?.actionType || "Comprobante", numero]
    .join(" ")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export const buildCreateTirePrintData = (tire, receiptNumber) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kilometers: tire.kilometers || 0,
      status: tire.status,
    },
    vehicle: withPosition(tire.vehicle, tire.position),
    orderNumber: tire.orderNumber,
    actionType: "Alta de cubierta",
  }, receiptNumber);

export const buildAssignPrintData = (tire, updated, formData, receiptNumber) =>
  withReceipt({
    tire: { ...buildBaseTire(tire), kilometers: updated.tire.kilometers, status: tire.status },
    vehicle: withPosition(updated.tire.vehicle, updated.tire.position || formData.position),
    orderNumber: formData.orderNumber,
    actionType: "Asignación",
    kmAlta: formData.kmAlta,
  }, receiptNumber)

export const buildUnassignPrintData = (tire, updated, formData, receiptNumber) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kmAlta: tire.kmAlta || 0,
      kilometers: updated.tire.kilometers,
      status: tire.status,
    },
    // Después de desmontar, updated.tire.vehicle es null: el comprobante muestra el vehículo
    // del que se bajó la cubierta y la posición que ocupaba.
    vehicle: withPosition(tire.vehicle || updated.tire.vehicle, tire.position || updated.tire.position),
    orderNumber: formData.orderNumber,
    actionType: "Desasignación",
    kmBaja: formData.kmBaja,
    kmRecorridos: updated.kmRecorridos,
  }, receiptNumber)

export const buildDiscardPrintData = (tire, updated, formData, receiptNumber) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kilometers: updated.tire.kilometers,
      status: updated.tire.status,
      prevStatus: tire.status,
      newStatus: formData.status,
    },
    vehicle: withPosition(updated.tire.vehicle, updated.tire.position),
    orderNumber: formData.orderNumber,
    actionType: "Descarte",
  }, receiptNumber)

export const buildSendToRecapPrintData = (tire, updated, formData, receiptNumber) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kilometers: updated.tire.kilometers,
      prevStatus: tire.status,
      newStatus: updated.tire.status,
    },
    vehicle: withPosition(updated.tire.vehicle, updated.tire.position),
    orderNumber: formData.orderNumber,
    actionType: "Envío a recapado",
  }, receiptNumber)

export const buildFinishRecapPrintData = (tire, updated, formData, receiptNumber) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kilometers: updated.tire.kilometers,
      prevStatus: tire.status,
      newStatus: updated.tire.status,
    },
    vehicle: withPosition(updated.tire.vehicle, updated.tire.position),
    orderNumber: formData.orderNumber,
    actionType: "Recapado Completado",
  }, receiptNumber)

// Nombres legibles (es) de los campos corregidos, para no mostrar la clave cruda (ej. "status" -> "Estado").
const FIELD_LABELS = {
  status: "Estado",
  kilometers: "Kilómetros",
  brand: "Marca",
  size: "Rodado",
  pattern: "Dibujo",
  serialNumber: "N° de serie",
  code: "Código interno",
  orderNumber: "N° de orden",
  vehicle: "Vehículo",
  position: "Posición",
  createdAt: "Fecha de alta",
  date: "Fecha",
}
const labelEditedFields = (f) => {
  const keys = Array.isArray(f) ? f : f == null || f === "" ? [] : String(f).split(/,\s*/)
  return keys.map((k) => FIELD_LABELS[k] || k).join(", ")
}

export const buildCorrectionPrintData = (tire, updated, formData, receiptNumber) => {
  const fields = formData.form || {}
  return withReceipt({
    tire: buildBaseTire(tire),
    correction: {
      date: new Date().toLocaleDateString("es-AR"),
      reason: fields.reason,
      orderNumber: fields.orderNumber,
      kmAlta: fields.kmAlta ?? "-",
      kmBaja: fields.kmBaja ?? "-",
      status: fields.status ?? tire.status,
      vehicle: updated.tire.vehicle || defaultVehicle,
      editedFields: labelEditedFields(updated.editedFields),
    },
    actionType: "Corrección de historial",
  }, receiptNumber)
}

// Corrección de los DATOS de la cubierta (serie, marca, rodado, dibujo, código), distinta de
// la corrección de una entrada del historial: acá no hay km ni vehículo que mostrar.
export const buildEditTirePrintData = (tire, updated, formData, receiptNumber) => {
  const fields = formData.form || {}
  return withReceipt({
    tire: buildBaseTire(updated?.tire || tire),
    correction: {
      date: new Date().toLocaleDateString("es-AR"),
      reason: fields.reason,
      orderNumber: fields.orderNumber,
      kmAlta: "-",
      kmBaja: "-",
      status: (updated?.tire || tire).status,
      vehicle: (updated?.tire || tire).vehicle || defaultVehicle,
      editedFields: labelEditedFields(updated?.editedFields),
    },
    actionType: "Corrección de datos",
  }, receiptNumber)
}

export const buildUndoPrintData = (tire, updated, formData, receiptNumber) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kilometers: updated.tire.kilometers,
      status: updated.tire.status,
      prevStatus: tire.status,
      newStatus: updated.tire.status,
    },
    vehicle: updated.vehicle || defaultVehicle,
    orderNumber: formData.orderNumber,
    actionType: "Deshacer entrada",
  }, receiptNumber)

export const buildReprintData = (entry, tire) =>
  withReceipt({
    tire: {
      ...buildBaseTire(tire),
      kilometers: entry.km,
      status: entry.status,
      prevStatus: entry.prevStatus,
      newStatus: entry.newStatus,
    },
    vehicle: withPosition(entry.vehicle || entry.fromVehicle, entry.position),
    orderNumber: entry.orderNumber,
    actionType: entry.type || "Reimpresión",
    kmAlta: entry.kmAlta,
    kmBaja: entry.kmBaja,
    kmRecorridos: entry.kmRecorridos,
    correction: entry.flag
      ? {
        reason: entry.reason || "",
        editedFields: labelEditedFields(entry.editedFields),
      }
      : null,
    // La reimpresión dice quién registró el movimiento y cuándo, no quién reimprime ni hoy.
    autor: autorDeComprobante(entry),
    fecha: entry.date || entry.fecha || null,
  }, entry.receiptNumber)

// ─── Panel de comprobantes ──────────────────────────────────────────────────────────────────
// Vehículo de un item del listado: el actual, o (Desasignación) el del que se bajó. Cae a los
// campos legacy movil/patente si el backend es anterior al contrato nuevo.
export const vehiculoDeComprobante = (c) => {
  const v = c?.vehicle || c?.fromVehicle
  if (v) return v
  return c?.movil || c?.patente ? { mobile: c.movil, licensePlate: c.patente } : null
}

export const COMPROBANTES_CSV_HEAD = [
  "N° comprobante", "Fecha", "Tipo", "Cubierta", "Serie", "Marca cubierta", "Móvil", "Patente", "Posición",
  "Km recorridos", "Odómetro al montar", "Odómetro al desmontar", "Estado", "N° de orden", "Usuario",
]

const vacio = (v) => (v === null || v === undefined ? "" : v)
const fechaCorta = (d) => {
  if (!d) return ""
  const f = new Date(d)
  return Number.isNaN(f.getTime()) ? "" : f.toLocaleDateString("es-AR")
}

// Una fila del CSV. Las celdas sin dato van como "" (nunca "—" ni "?"). El escapado lo hace
// downloadCSV.
export const comprobanteCsvRow = (c, { plateSep = "" } = {}) => {
  const v = vehiculoDeComprobante(c)
  const alta = c?.kmAlta
  const baja = c?.kmBaja
  const recorridos = typeof alta === "number" && typeof baja === "number" ? baja - alta : ""
  return [
    vacio(c?.numero),
    fechaCorta(c?.fecha),
    vacio(c?.tipo),
    c?.cubierta ? `#${c.cubierta.code}` : "",
    vacio(c?.cubierta?.serialNumber),
    vacio(c?.cubierta?.brand),
    vacio(v?.mobile),
    v?.licensePlate ? formatPlate(v.licensePlate, plateSep) : "",
    vacio(c?.position),
    recorridos,
    vacio(alta),
    vacio(baja),
    vacio(c?.status),
    vacio(c?.orden),
    autorDeComprobante(c),
  ]
}
