import { useState, useEffect, useCallback } from "react"
import { templateSummary } from "@utils/permissions"
import { effectivePermissions, KEY_PERMISSION } from "@constants/permissions"
import { useCan } from "@hooks/useCan"
import Callout from "@components/common/Callout"
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded"
import Pill from "@components/common/Pill"
import { useNavigate } from "react-router-dom"
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined"
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined"
import EditOutlinedIcon from "@mui/icons-material/EditOutlined"
import LockResetOutlinedIcon from "@mui/icons-material/LockResetOutlined"
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded"
import { showToast, showConfirm, showDanger } from "@utils/toast"
import { useAuth } from "@context/AuthContext"
import Modal from "@components/common/Modal"
import Button from "@components/common/Button"
import { listUsers, setUserStatus, resetPassword } from "@api/admin"
import UserForm from "./UserForm"
import { tituloPantalla } from "@utils/tokens"
import { mensajeDeError } from "@utils/apiError"
import { useBreakpoint } from "@hooks/useBreakpoint"

const initialsOf = (u) => (u.name || u.email || "?").slice(0, 2).toUpperCase()
const COLS = "2.2fr 1fr 0.9fr 1.3fr"

const Users = () => {
  const { isMobile } = useBreakpoint()
  const { user: me } = useAuth()
  const can = useCan()
  const gestiona = can("users.manage") // crear, activar/desactivar, resetear claves
  const edita = can("users.manage") || can(KEY_PERMISSION) // nombre o permisos
  const navigate = useNavigate()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState(null) // usuario en edición (name + permissions)
  const [tempCred, setTempCred] = useState(null)
  const [resetTarget, setResetTarget] = useState(null) // { user, tempPassword } tras un reset
  const [resetting, setResetting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setUsers(await listUsers())
    } catch (err) {
      showToast("error", mensajeDeError(err, "No se pudieron cargar los usuarios"))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Quién tiene la llave hoy (solo activos): si es una sola persona, hay que avisarlo.
  const llaveros = users.filter((x) => x.status === "active" && effectivePermissions(x).includes(KEY_PERMISSION))
  const soleKeyHolderId = llaveros.length === 1 ? llaveros[0]._id : null
  const esYo = (u) => !!me && (u._id === me._id || u._id === me.id || u.email === me.email)

  const toggleStatus = async (u) => {
    const next = u.status === "active" ? "inactive" : "active"
    // t103: desactivar deja a una persona afuera del sistema; activar no le saca nada a nadie.
    // Por eso van por diálogos distintos: el destructivo en rojo, el constructivo en lima.
    const preguntar = next === "inactive" ? showDanger : showConfirm
    const ok = await preguntar({
      title: next === "inactive" ? "¿Desactivar usuario?" : "¿Activar usuario?",
      text: next === "inactive" ? `${u.email} no podrá ingresar hasta que lo reactives.` : `${u.email} volverá a poder ingresar.`,
      confirmButtonText: next === "inactive" ? "Sí, desactivar" : "Sí, activar",
    })
    if (!ok) return
    try {
      const updated = await setUserStatus(u._id, next)
      setUsers((prev) => prev.map((x) => (x._id === updated._id ? updated : x)))
      showToast("success", "Estado actualizado")
    } catch (err) {
      showToast("error", mensajeDeError(err, "No se pudo cambiar el estado"))
    }
  }

  const onCreated = ({ user, tempPassword }) => {
    setUsers((prev) => [...prev, user])
    setTempCred({ user, tempPassword })
    showToast("success", "Usuario creado")
  }

  const onSaved = (updated) => {
    setUsers((prev) => prev.map((x) => (x._id === updated._id ? updated : x)))
    showToast("success", "Usuario actualizado")
  }

  const copyPassword = async () => {
    try { await navigator.clipboard.writeText(tempCred.tempPassword); showToast("success", "Contraseña copiada") }
    catch { showToast("error", "No se pudo copiar") }
  }

  // Reset por admin: genera una temporal y la muestra (una vez). Al ingresar con ella, el
  // usuario cae en el flujo de primer ingreso (mustChangePassword) y define una nueva.
  const doReset = async (u) => {
    setResetting(true)
    try {
      const { tempPassword } = await resetPassword(u._id)
      setResetTarget({ user: u, tempPassword })
    } catch (err) {
      showToast("error", mensajeDeError(err, "No se pudo restablecer la contraseña"))
    } finally {
      setResetting(false)
    }
  }
  const regenReset = async () => {
    try {
      const { tempPassword } = await resetPassword(resetTarget.user._id)
      setResetTarget((p) => ({ ...p, tempPassword }))
      showToast("info", "Se generó otra contraseña temporal")
    } catch (err) {
      showToast("error", mensajeDeError(err, "No se pudo regenerar"))
    }
  }
  const copyReset = async () => {
    try { await navigator.clipboard.writeText(resetTarget.tempPassword); showToast("success", "Contraseña copiada") }
    catch { showToast("error", "No se pudo copiar") }
  }

  return (
    <div style={{ maxWidth: 1040 }}>
      <div className="mb-[22px] flex flex-col items-start gap-3 sm:flex-row sm:gap-5">
        <div>
          <h1 className={tituloPantalla} style={{ color: "var(--tx)" }}>Usuarios</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--tx-4)" }}>Quién accede a TireOps</p>
        </div>
        {gestiona && (
          <Button variant="lime" onClick={() => setShowForm(true)} className="w-full sm:ml-auto sm:w-auto">
            <PersonAddAltOutlinedIcon sx={{ fontSize: 17 }} /> Crear usuario
          </Button>
        )}
      </div>

      {soleKeyHolderId && (
        <Callout Icon={WarningAmberRoundedIcon} tone="var(--ink-orange)" className="mb-4">
          Hoy una sola persona puede dar permisos ({llaveros[0].name || llaveros[0].email}). Si le pasa algo, nadie más puede cambiarlos: conviene darle la llave a otra persona de confianza.
        </Callout>
      )}

      {loading ? (
        <p className="text-sm" style={{ color: "var(--tx-5)" }}>Cargando usuarios…</p>
      ) : users.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--tx-5)" }}>Todavía no hay usuarios.</p>
      ) : (
        <div className="overflow-hidden rounded-[var(--r-lg)]" style={{ background: "var(--card)", border: "1px solid var(--bd)" }}>
          {!isMobile && (
            <div className="grid gap-3 px-5 py-3 text-[12.5px] font-semibold uppercase tracking-wider" style={{ gridTemplateColumns: COLS, background: "var(--elev)", borderBottom: "1px solid var(--bd)", fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>
              <div>Usuario</div><div>Permisos</div><div>Estado</div><div className="text-right">Acciones</div>
            </div>
          )}
          {users.map((u) => {
            const perms = effectivePermissions(u)
            const isAdmin = perms.includes(KEY_PERMISSION)
            const active = u.status === "active"
            const isYou = esYo(u)

            const identidad = (
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex flex-none items-center justify-center rounded-[var(--r-md)] text-xs font-bold" style={{ width: 36, height: 36, fontFamily: "var(--font-display)", background: isAdmin ? "color-mix(in srgb, var(--ink-lime) 14%, transparent)" : "var(--bd-strong)", color: isAdmin ? "var(--ink-lime)" : "var(--tx-2)" }}>{initialsOf(u)}</div>
                <div className="min-w-0">
                  <div className="flex items-center gap-[7px] text-[13.5px] font-semibold" style={{ color: "var(--tx)" }}>
                    {u.name || "—"}
                    {isYou && <Pill size="tag" style={{ color: "var(--ink-lime)", background: "color-mix(in srgb, var(--ink-lime) 13%, transparent)" }}>VOS</Pill>}
                  </div>
                  <div className="truncate text-[12.5px]" style={{ color: "var(--tx-5)" }}>{u.email}</div>
                </div>
              </div>
            )
            const badgePermisos = (
              <Pill style={{ color: isAdmin ? "var(--ink-lime)" : "var(--tx-2)", background: isAdmin ? "color-mix(in srgb, var(--ink-lime) 13%, transparent)" : "var(--bd-strong)" }}>{templateSummary(perms)}</Pill>
            )
            const badgeEstado = (
              <span className="inline-flex flex-none items-center gap-[7px] text-[12.5px] font-medium" style={{ color: active ? "var(--ink-teal)" : "var(--tx-5)" }}>
                <span className="rounded-full" style={{ width: 7, height: 7, background: active ? "var(--ink-teal)" : "var(--tx-6)" }} />
                {active ? "Activo" : "Inactivo"}
              </span>
            )
            // En touch los botones suben a --h-control (44px): 34 queda bajo el mínimo táctil.
            const acciones = (edita || gestiona) ? (
              <>
                {edita && <button onClick={() => setEditTarget(u)} title="Editar usuario" aria-label={`Editar ${u.name || u.email}`}
                  className="inline-flex h-[var(--h-control)] w-[var(--h-control)] flex-none items-center justify-center rounded-[var(--r-md)] pointer-fine:h-[34px] pointer-fine:w-[34px]" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-3)", cursor: "pointer" }}>
                  <EditOutlinedIcon sx={{ fontSize: 16 }} />
                </button>}
                {gestiona && <button onClick={() => (isYou ? navigate("/cambiar-password") : doReset(u))} disabled={!isYou && resetting}
                  title={isYou ? "Cambiar mi contraseña" : "Restablecer contraseña"}
                  aria-label={isYou ? "Cambiar mi contraseña" : `Restablecer contraseña de ${u.name || u.email}`}
                  className="inline-flex h-[var(--h-control)] w-[var(--h-control)] flex-none items-center justify-center rounded-[var(--r-md)] pointer-fine:h-[34px] pointer-fine:w-[34px]" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-3)", cursor: "pointer" }}>
                  <LockResetOutlinedIcon sx={{ fontSize: 16 }} />
                </button>}
                {gestiona && <button onClick={() => toggleStatus(u)} disabled={isYou} title={isYou ? "No podés cambiar tu propio estado" : ""}
                  className="inline-flex h-[var(--h-control)] items-center rounded-[var(--r-md)] px-3 text-[12.5px] font-semibold pointer-fine:h-[34px]" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: active ? "var(--ink-red)" : "var(--ink-teal)", opacity: isYou ? 0.4 : 1, cursor: isYou ? "not-allowed" : "pointer" }}>
                  {active ? "Desactivar" : "Activar"}
                </button>}
              </>
            ) : null

            // Mobile: tarjeta (cuatro columnas a 390px truncan el email y pisan los botones).
            if (isMobile) {
              return (
                <div key={u._id} className="flex flex-col gap-3 px-4 py-3.5" style={{ borderBottom: "1px solid var(--bd-faint)", opacity: active ? 1 : 0.6 }}>
                  {identidad}
                  <div className="flex flex-wrap items-center gap-2">{badgePermisos}{badgeEstado}</div>
                  {acciones && <div className="flex items-center gap-2">{acciones}</div>}
                </div>
              )
            }

            return (
              <div key={u._id} className="grid items-center gap-3 px-5 py-3.5" style={{ gridTemplateColumns: COLS, borderBottom: "1px solid var(--bd-faint)", opacity: active ? 1 : 0.6 }}>
                {identidad}
                <div>{badgePermisos}</div>
                <div>{badgeEstado}</div>
                <div className="flex items-center justify-end gap-2">{acciones}</div>
              </div>
            )
          })}
        </div>
      )}

      {showForm && <UserForm onClose={() => setShowForm(false)} onCreated={onCreated} />}

      {editTarget && <UserForm user={editTarget} isSelf={esYo(editTarget)} soleKeyHolder={editTarget._id === soleKeyHolderId} onClose={() => setEditTarget(null)} onSaved={onSaved} />}

      {tempCred && (
        <Modal title="Usuario creado" onClose={() => setTempCred(null)}>
          <p className="text-sm" style={{ color: "var(--tx-3)" }}>
            Compartile estos datos a <span className="font-medium" style={{ color: "var(--tx)" }}>{tempCred.user.email}</span>. La contraseña es temporal: se la pedirá cambiar en el primer ingreso.
          </p>
          <div className="mt-4 rounded-[var(--r-md)] p-4" style={{ border: "1px solid color-mix(in srgb, var(--ink-orange) 35%, transparent)", background: "color-mix(in srgb, var(--ink-orange) 10%, transparent)" }}>
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--ink-orange)" }}>Contraseña temporal — no se vuelve a mostrar</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <code className="font-mono text-lg font-semibold" style={{ color: "var(--tx)" }}>{tempCred.tempPassword}</code>
              <button onClick={copyPassword} className="inline-flex items-center gap-1.5 rounded-[var(--r-md)] px-3 py-1.5 text-xs font-medium" style={{ border: "1px solid color-mix(in srgb, var(--ink-orange) 40%, transparent)", color: "var(--ink-orange)" }}>
                <ContentCopyOutlinedIcon fontSize="inherit" /> Copiar
              </button>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="lime" onClick={() => setTempCred(null)}>Listo</Button>
          </div>
        </Modal>
      )}

      {resetTarget && (
        <Modal title="Restablecer contraseña" onClose={() => setResetTarget(null)}>
          <p className="text-sm" style={{ color: "var(--tx-3)" }}>
            Contraseña temporal para <span className="font-medium" style={{ color: "var(--tx)" }}>{resetTarget.user.name || resetTarget.user.email}</span>. Pasásela al usuario: al ingresar, el sistema le pedirá definir una nueva y segura.
          </p>
          <div className="mt-4 rounded-[var(--r-md)] p-4" style={{ border: "1px solid color-mix(in srgb, var(--ink-orange) 35%, transparent)", background: "color-mix(in srgb, var(--ink-orange) 10%, transparent)" }}>
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--ink-orange)" }}>Contraseña temporal — se muestra una sola vez</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <code className="font-mono text-lg font-semibold" style={{ color: "var(--tx)" }}>{resetTarget.tempPassword}</code>
              <div className="flex flex-none gap-2">
                <button onClick={regenReset} title="Generar otra" className="inline-flex items-center gap-1.5 rounded-[var(--r-md)] px-3 py-1.5 text-xs font-medium" style={{ border: "1px solid var(--bd-strong)", color: "var(--tx-3)" }}>
                  <RefreshRoundedIcon fontSize="inherit" /> Otra
                </button>
                <button onClick={copyReset} className="inline-flex items-center gap-1.5 rounded-[var(--r-md)] px-3 py-1.5 text-xs font-medium" style={{ border: "1px solid color-mix(in srgb, var(--ink-orange) 40%, transparent)", color: "var(--ink-orange)" }}>
                  <ContentCopyOutlinedIcon fontSize="inherit" /> Copiar
                </button>
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button onClick={() => setResetTarget(null)} className="rounded-[var(--r-md)] px-4 py-2.5 text-sm font-medium" style={{ border: "1px solid var(--bd-strong)", background: "var(--elev)", color: "var(--tx-2)" }}>Cancelar</button>
            <Button variant="lime" onClick={async () => { await copyReset(); setResetTarget(null) }}>Copiar y listo</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default Users
