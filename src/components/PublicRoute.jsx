import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from '../hooks/useSession' // Importamos el Hook

const PublicRoute = ({ children }) => {
  const { token, id_sucursal: sucursalId } = useSession() // Usamos las variables reactivas
  const location = useLocation()

  // Si el usuario ya tiene token y sucursal, lo mandamos al dashboard
  if (token && sucursalId) {
    return <Navigate to="/dashboard" replace />
  }

  // 3. Modificamos la condición:
  // Si tiene token pero no ha seleccionado sucursal, lo redirigimos SOLO si no está ya en esa página
  if (token && !sucursalId && location.pathname !== '/select-branch') {
    return <Navigate to="/select-branch" replace />
  }

  return children
}

export default PublicRoute
