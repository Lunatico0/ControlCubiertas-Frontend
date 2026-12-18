import { useMemo } from "react"
import { useAuth } from "@context/AuthContext"
import { effectivePermissions, LEGACY_ROLE_PERMISSIONS } from "@constants/permissions"

// Permisos del usuario actual: `can(key)`, `can.any(...keys)` y `can.permissions`. Se calcula
// desde `user` (no desde el Context) para poder probar un componente mockeando solo useAuth().
//
// Sin <AuthProvider> (solo pasa en tests que montan una pieza suelta) se asume el set del
// operario legacy, igual que un usuario sin array `permissions`. En la app real el provider
// siempre está: ahí, sin usuario, no hay permisos.
const SIN_PROVIDER = LEGACY_ROLE_PERMISSIONS.operator

export const useCan = () => {
  let user = null
  let conProvider = true
  try {
    // useAuth hace un solo useContext y recién después tira: el orden de hooks es estable.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    user = useAuth().user
  } catch {
    conProvider = false
  }
  const permissions = useMemo(() => {
    if (!conProvider) return SIN_PROVIDER
    return user ? effectivePermissions(user) : []
  }, [user, conProvider])
  return useMemo(() => {
    const can = (key) => permissions.includes(key)
    can.any = (...keys) => keys.some((k) => permissions.includes(k))
    can.permissions = permissions
    return can
  }, [permissions])
}

export default useCan
