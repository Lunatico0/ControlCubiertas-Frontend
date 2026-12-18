import { Navigate, useLocation } from "react-router-dom"
import { useAuth } from "@context/AuthContext"
import { useCan } from "@hooks/useCan"
import { hasAdminAccess } from "@utils/permissions"
import NotFound from "@components/NotFound.jsx"

// Protege rutas. Sin sesión → /login (recordando a dónde iba). Si la sesión exige
// cambio de contraseña, fuerza /cambiar-password. `requireAdmin` gatea el panel: alcanza con UN
// permiso de panel (comprobantes, editor, reportes, empresa o usuarios).
const RequireAuth = ({ children, requireAdmin = false }) => {
  const { isAuthenticated, mustChangePassword } = useAuth()
  const can = useCan()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (mustChangePassword && location.pathname !== "/cambiar-password") {
    return <Navigate to="/cambiar-password" replace />
  }
  if (requireAdmin && !hasAdminAccess(can)) {
    // t151: antes era un <Navigate to="/"> mudo. Si alguien le pasa la URL del panel a un
    // operario, un redirect sin explicación se lee como que la app se colgó. La ruta
    // inexistente ya mostraba un 404 prolijo con botón de volver: el 403 merece lo mismo.
    return (
      <NotFound
        codigo="403"
        titulo="No tenés permiso"
        mensaje="Tu usuario no tiene permisos para el panel de administración. Si lo necesitás, pedíselo a quien administra los permisos."
      />
    )
  }
  return children
}

export default RequireAuth
