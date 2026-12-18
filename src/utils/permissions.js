import {
  ALL_PERMISSIONS, PERMISSION_REQUIRES, PERMISSION_TEMPLATES,
} from "@constants/permissions"

// Helpers puros del editor de permisos y del ocultamiento por permiso. Todo recibe y devuelve
// listas de claves; nada toca el estado de React.

const ordenar = (set) => ALL_PERMISSIONS.filter((k) => set.has(k))

// Tildar una clave tilda también sus requisitos, transitivos.
export const grantWithRequirements = (current, key) => {
  const set = new Set(current)
  const visitar = (k) => {
    if (set.has(k) && k !== key) return
    set.add(k)
    ;(PERMISSION_REQUIRES[k] || []).forEach(visitar)
  }
  visitar(key)
  return ordenar(set)
}

// Destildar una clave destilda a todo lo que la exige, transitivo.
export const revokeWithDependents = (current, key) => {
  const set = new Set(current)
  const quitar = (k) => {
    set.delete(k)
    for (const [dep, reqs] of Object.entries(PERMISSION_REQUIRES)) {
      if (reqs.includes(k) && set.has(dep)) quitar(dep)
    }
  }
  quitar(key)
  return ordenar(set)
}

export const groupState = (group, current) => {
  const set = new Set(current)
  const n = group.permissions.filter((p) => set.has(p.key)).length
  if (n === 0) return "none"
  return n === group.permissions.length ? "all" : "some"
}

// Tilde de grupo: si está completo se vacía (salvo lo bloqueado); si no, se completa con lo que
// el actor puede dar. `allowed(key)` dice si el actor tiene ese permiso; `locked` son claves
// que no se pueden destildar.
export const toggleGroup = (group, current, { allowed = () => true, locked = [] } = {}) => {
  const keys = group.permissions.map((p) => p.key)
  if (groupState(group, current) === "all") {
    let next = current
    for (const k of keys) {
      if (locked.includes(k)) continue
      next = revokeWithDependents(next, k)
    }
    for (const k of locked) if (current.includes(k) && !next.includes(k)) next = grantWithRequirements(next, k)
    return next
  }
  let next = current
  for (const k of keys) {
    if (!allowed(k) || next.includes(k)) continue
    if ((PERMISSION_REQUIRES[k] || []).some((r) => !allowed(r) && !next.includes(r))) continue
    next = grantWithRequirements(next, k)
  }
  return next
}

export const matchTemplate = (current) => {
  const set = new Set(current)
  return (
    PERMISSION_TEMPLATES.find((t) => t.permissions.length === set.size && t.permissions.every((k) => set.has(k))) || null
  )
}

export const templateSummary = (current) => {
  const t = matchTemplate(current)
  return t ? `Igual a: ${t.label}` : "Personalizado"
}

export const hasAdminAccess = (can) =>
  ["receipts.list", "receipts.design", "reports.view", "company.view", "users.view"].some(can)

// Secciones del panel, con el permiso que las muestra. Cuenta no depende de ninguno.
export const ADMIN_SECTIONS = [
  { key: "resumen", to: "/admin", end: true, label: "Resumen", perm: "reports.view" },
  { key: "reportes", to: "/admin/reportes", label: "Reportes", perm: "reports.view" },
  { key: "usuarios", to: "/admin/usuarios", label: "Usuarios", perm: "users.view" },
  { key: "empresa", to: "/admin/empresa", label: "Empresa", perm: "company.view" },
  { key: "comprobantes", to: "/admin/comprobantes", label: "Comprobantes", perm: "receipts.list" },
  { key: "editor", to: "/admin/comprobante", label: "Editor de comprobante", perm: "receipts.design" },
]

export const adminSections = (can) => ADMIN_SECTIONS.filter((s) => can(s.perm))

// A dónde mandar a quien entró por una URL que no puede ver.
export const firstAllowedRoute = (can) => {
  if (can("tires.view") || can("vehicles.view")) return "/inicio"
  const sec = adminSections(can)[0]
  if (sec) return sec.to
  return "/cuenta"
}


// Claves que no se pueden destildar porque una bloqueada las exige (la llave propia exige
// users.view y users.manage).
export const lockedClosure = (locked) => {
  let set = []
  for (const k of locked) set = grantWithRequirements(set, k)
  return set
}

// Se puede tildar `key` si el actor tiene el permiso y tambien sus requisitos (o ya estan
// tildados en el usuario editado).
export const canTick = (key, current, allowed) =>
  allowed(key) && (PERMISSION_REQUIRES[key] || []).every((r) => allowed(r) || current.includes(r))

// Pre-tilda una plantilla: solo lo que el actor puede dar, mas lo bloqueado que ya estaba. Si al
// filtrar queda una clave sin sus requisitos, se descarta.
export const applyTemplate = (template, current, { allowed = () => true, locked = [] } = {}) => {
  const bloqueadas = lockedClosure(locked).filter((k) => current.includes(k))
  const set = new Set([...template.permissions.filter(allowed), ...bloqueadas])
  let cambio = true
  while (cambio) {
    cambio = false
    for (const k of [...set]) {
      if (bloqueadas.includes(k)) continue
      if ((PERMISSION_REQUIRES[k] || []).some((r) => !set.has(r))) { set.delete(k); cambio = true }
    }
  }
  return ordenar(set)
}

// Permiso que habilita cada acción de la operativa sobre una cubierta (clave de `action` del
// TireDrawer). Sin el permiso el botón no se ofrece y tampoco se abre por la URL (?accion=).
export const TIRE_ACTION_PERMISSION = {
  assign: "tires.mount",
  unassign: "tires.mount",
  recap: "tires.recap",
  sendRecap: "tires.recap",
  edit: "tires.edit",
  discard: "tires.discard",
  editHist: "tires.correct",
  undo: "tires.correct",
}

// Etiqueta corta de la persona para el perfil (sidebar, Mi cuenta): nombre de la plantilla a la
// que coincide exactamente, o "Personalizado". Reemplaza al rótulo por rol.
export const etiquetaDePermisos = (current) => matchTemplate(current)?.label || "Personalizado"
