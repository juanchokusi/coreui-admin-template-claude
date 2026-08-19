import React from 'react'
import { Navigate } from 'react-router-dom'
import { useSession } from '../hooks/useSession' // Importamos el Hook

const ProtectedRoute = ({ children }) => {
  // Usamos las variables reactivas de sesión
  const { token, id_sucursal: sucursalId } = useSession()

  if (!token) {
    return <Navigate to="/login" replace />
  }

  if (!sucursalId) {
    return <Navigate to="/select-branch" replace />
  }

  return children
}

export default ProtectedRoute
