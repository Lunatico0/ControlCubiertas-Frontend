import { useEffect, useRef, useState } from "react"
import { PERMISSION_GROUPS, PERMISSION_TEMPLATES } from "@constants/permissions"
import {
  grantWithRequirements, revokeWithDependents, groupState, toggleGroup, canTick, applyTemplate, lockedClosure,
} from "@utils/permissions"
import Pill from "@components/common/Pill"
import Callout from "@components/common/Callout"
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined"

// Editor de permisos de un usuario (opción B de docs/propuesta-permisos.html): chips de
// plantilla que solo pre-tildan, y seis grupos con tilde de grupo (estado parcial "-") y la
// marca SENSIBLE. Es CONTROLADO: el estado vive en el formulario.
// - actorCan(key): lo que puede dar quien edita; lo demás se ve deshabilitado.
// - lockedKeys: claves que no se pueden destildar (la llave propia, para no quitársela a uno mismo).
const Tilde = ({ checked, partial, disabled, label, onChange }) => {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!partial }, [partial])
  const on = checked || partial
  return (
    <span className="relative inline-flex flex-none" style={{ opacity: disabled ? 0.4 : 1, cursor: disabled ? "not-allowed" : "pointer" }}>
      <input
        ref={ref}
        type="checkbox"
        aria-label={label}
        checked={!!checked}
        disabled={disabled}
        onChange={onChange}
        className="absolute inset-0 m-0 h-full w-full opacity-0"
        style={{ cursor: "inherit" }}
      />
      <span
        aria-hidden="true"
        className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-[13px] font-bold leading-none"
        style={{ border: `1.5px solid ${on ? "var(--ink-lime)" : "var(--bd-strong)"}`, background: on ? "rgba(196,237,43,.12)" : "var(--input)", color: "var(--ink-lime)" }}
      >
        {partial ? "-" : checked ? "✓" : ""}
      </span>
    </span>
  )
}

const PermissionEditor = ({ value, onChange, actorCan = () => true, lockedKeys = [] }) => {
  const [aplicada, setAplicada] = useState(null) // plantilla recién elegida, para la nota
  const bloqueadas = lockedClosure(lockedKeys)
  const isLocked = (k) => bloqueadas.includes(k) && value.includes(k)

  const cambiar = (next) => { setAplicada(null); onChange(next) }

  const elegirPlantilla = (t) => {
    const next = applyTemplate(t, value, { allowed: actorCan, locked: lockedKeys })
    setAplicada({ label: t.label, n: next.length })
    onChange(next)
  }

  const toggleKey = (k) => {
    if (value.includes(k)) {
      if (isLocked(k)) return
      cambiar(revokeWithDependents(value, k))
    } else {
      if (!canTick(k, value, actorCan)) return
      cambiar(grantWithRequirements(value, k))
    }
  }

  return (
    <div>
      <span className="mb-[7px] block text-[12.5px] font-semibold" style={{ color: "var(--tx-4)" }}>Empezar desde una plantilla</span>
      <div className="flex flex-wrap gap-2">
        {PERMISSION_TEMPLATES.map((t) => {
          const sel = aplicada?.label === t.label
          return (
            <button
              type="button"
              key={t.key}
              onClick={() => elegirPlantilla(t)}
              className="rounded-[var(--r-md)] px-3 py-2 text-[13px] font-semibold transition-colors"
              style={{ border: `1.5px solid ${sel ? "var(--ink-lime)" : "var(--bd-strong)"}`, background: sel ? "rgba(196,237,43,.08)" : "var(--input)", color: sel ? "var(--ink-lime)" : "var(--tx)" }}
            >
              {t.label}
            </button>
          )
        })}
      </div>
      {aplicada && (
        <p className="mt-2 text-[12.5px]" style={{ color: "var(--tx-4)" }}>
          Se tildaron {aplicada.n} permisos de “{aplicada.label}”. Cambiar un tilde no afecta a nadie más.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {PERMISSION_GROUPS.map((g) => {
          const estado = groupState(g, value)
          const groupDisabled = estado !== "all" && g.permissions.every((p) => value.includes(p.key) || !canTick(p.key, value, actorCan))
          return (
            <div key={g.key} className="rounded-[var(--r-md)]" style={{ border: "1px solid var(--bd-soft)", background: "var(--card)" }}>
              <label className="flex items-center gap-2.5 px-3.5 py-2.5" style={{ borderBottom: "1px solid var(--bd-faint)" }}>
                <Tilde
                  label={`${g.label} (todo el grupo)`}
                  checked={estado === "all"}
                  partial={estado === "some"}
                  disabled={groupDisabled}
                  onChange={() => cambiar(toggleGroup(g, value, { allowed: (k) => canTick(k, value, actorCan), locked: bloqueadas }))}
                />
                <span className="text-[13.5px] font-semibold" style={{ color: "var(--tx)" }}>{g.label}</span>
              </label>
              <div className="flex flex-col">
                {g.permissions.map((p) => {
                  const marcado = value.includes(p.key)
                  const disabled = marcado ? isLocked(p.key) : !canTick(p.key, value, actorCan)
                  return (
                    <label key={p.key} className="flex items-start gap-2.5 px-3.5 py-2">
                      <Tilde label={p.label} checked={marcado} disabled={disabled} onChange={() => toggleKey(p.key)} />
                      <span className="min-w-0 flex-1 text-[13px]" style={{ color: disabled ? "var(--tx-5)" : "var(--tx-2)" }}>
                        {p.label}
                        {p.sensitive && <Pill size="tag" className="ml-2" style={{ color: "var(--ink-red)", background: "color-mix(in srgb, var(--ink-red) 13%, transparent)" }}>SENSIBLE</Pill>}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {lockedKeys.length > 0 && (
        <Callout Icon={InfoOutlinedIcon} tone="var(--bd-strong)" className="mt-3">
          Sos vos: no podés quitarte a vos mismo la llave de gestionar usuarios y permisos.
        </Callout>
      )}
    </div>
  )
}

export default PermissionEditor
