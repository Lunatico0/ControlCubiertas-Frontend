import { Navigate } from "react-router-dom"
import { useCan } from "@hooks/useCan"
import { firstAllowedRoute } from "@utils/permissions"

// Gatea una ruta por permiso: con al menos uno de `any` entra; si no, redirige al primer
// destino permitido (nunca a una pantalla vacía ni a una que también le negaría el paso).
const RequirePermission = ({ any, children }) => {
  const can = useCan()
  if (!any.some(can)) return <Navigate to={firstAllowedRoute(can)} replace />
  return children
}

export default RequirePermission
