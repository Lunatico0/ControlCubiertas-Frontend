import { useState } from "react"
import { useForm } from "react-hook-form"
import { showToast } from "@utils/toast"
import Modal from "@components/common/Modal"
import { neutralBtn, primaryBtn } from "@components/dialog/overlayTokens"
import Callout from "@components/common/Callout"
import FloatingField from "@components/common/FloatingField"
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined"
import { createUser, updateUser } from "@api/admin"
import { mensajeDeError } from "@utils/apiError"
import { useCan } from "@hooks/useCan"
import { KEY_PERMISSION, PERMISSION_TEMPLATES, effectivePermissions } from "@constants/permissions"
import PermissionEditor from "./PermissionEditor"

const PLANTILLA_POR_DEFECTO = PERMISSION_TEMPLATES.find((t) => t.key === "operario").permissions

// Alta / edición de usuario del tenant (modal propio).
// - SIN `user`: alta. Devuelve { user, tempPassword } vía onCreated (la temporal se muestra UNA vez).
// - CON `user`: edición. El email es el identificador, no se edita.
// Los tildes los ve y los edita solo quien tiene users.permissions. Con solo users.manage el alta
// sale con la plantilla operario (sin editor) y la edición cambia solo el nombre.
// Las reglas de la llave (siempre queda alguien con ella, nadie se la saca a sí mismo, solo se da
// lo que se tiene) las hace cumplir el backend: acá se muestra su mensaje ante un 400.
// `isSelf`: el usuario editado es quien está logueado (la llave queda bloqueada).
// `soleKeyHolder`: es la única persona activa con la llave.
const UserForm = ({ user, isSelf = false, soleKeyHolder = false, onClose, onCreated, onSaved }) => {
  const isEdit = Boolean(user)
  const can = useCan()
  const editaPermisos = can(KEY_PERMISSION)
  const [permissions, setPermissions] = useState(() => (isEdit ? effectivePermissions(user) : PLANTILLA_POR_DEFECTO))
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: isEdit ? user.email : "", name: isEdit ? user.name || "" : "" } })

  const onSubmit = async (data) => {
    try {
      if (isEdit) {
        const body = { name: data.name }
        if (editaPermisos) body.permissions = permissions
        const updated = await updateUser(user._id, body)
        onSaved(updated)
      } else {
        const result = await createUser({ email: data.email, name: data.name, permissions })
        onCreated(result)
      }
      onClose()
    } catch (err) {
      showToast("error", mensajeDeError(err, (isEdit ? "No se pudo actualizar el usuario" : "No se pudo crear el usuario")))
    }
  }

  // El pie usa los MISMOS botones que los diálogos de DialogHost (overlayTokens): antes Cancelar
  // media 43px con radio 9 y el primario 40px con radio 10, pegados uno al lado del otro.
  const footer = (
    <div className="flex justify-end gap-2.5 px-[22px] py-4" style={{ borderTop: "1px solid var(--bd-soft)" }}>
      <button type="button" onClick={onClose} style={neutralBtn}>
        Cancelar
      </button>
      <button type="submit" disabled={isSubmitting} style={{ ...primaryBtn, opacity: isSubmitting ? 0.6 : 1, cursor: isSubmitting ? "not-allowed" : "pointer" }}>
        {isSubmitting ? (isEdit ? "Guardando…" : "Creando…") : isEdit ? "Guardar cambios" : "Crear usuario"}
      </button>
    </div>
  )

  return (
    <Modal
      title={isEdit ? "Editar usuario" : "Nuevo usuario"}
      onClose={onClose}
      portal
      onSubmit={handleSubmit(onSubmit)}
      footer={footer}
      bodyClassName="flex flex-col gap-[15px] p-[22px]"
      maxWidth={editaPermisos ? 760 : undefined}
      bodyStyle={editaPermisos ? { maxHeight: "68vh", overflowY: "auto" } : undefined}
    >
      <FloatingField
        label="Email"
        type="email"
        autoComplete="off"
        required={!isEdit}
        disabled={isEdit}
        error={!isEdit ? errors.email?.message : false}
        {...register("email", isEdit ? {} : { required: "Ingresá el email" })}
      />

      <FloatingField label="Nombre" type="text" autoComplete="off" {...register("name")} />

      {editaPermisos && (
        <>
          {soleKeyHolder && (
            <Callout Icon={InfoOutlinedIcon} tone="var(--ink-orange)" className="">
              Es la única persona activa que puede dar permisos. Si le quitás la llave el sistema no te lo va a dejar: primero tiene que haber otra.
            </Callout>
          )}
          <PermissionEditor
            value={permissions}
            onChange={setPermissions}
            actorCan={can}
            lockedKeys={isSelf ? [KEY_PERMISSION] : []}
          />
        </>
      )}

      {/* Nota de contraseña temporal, solo en alta */}
      {!isEdit && (
        // Ámbar: el design system no tiene var ámbar, se conserva el hex del diseño como tono.
        <Callout Icon={InfoOutlinedIcon} tone="var(--ink-orange)" className="">
          Al crear, el sistema genera una <b style={{ color: "var(--ink-orange)" }}>contraseña temporal</b>; el usuario la cambia en su primer ingreso.
        </Callout>
      )}
    </Modal>
  )
}

export default UserForm
