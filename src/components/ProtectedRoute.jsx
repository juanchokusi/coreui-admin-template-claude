import React from 'react'
import { Navigate } from 'react-router-dom'

const ProtectedRoute = ({ children }) => {
  // Comprobamos si hay un token de sesión en el localStorage
  const token = localStorage.getItem('session_token')
  const sucursalId = localStorage.getItem('session_id_sucursal')

  if (!token) {
    // Si no hay token, lo redirigimos al Login
    return <Navigate to="/login" replace />
  }

  if (!sucursalId) {
    // Si tiene token pero no ha seleccionado sucursal, redirigir a la selección de sucursal
    return <Navigate to="/select-branch" replace />
  }

  // Si está completamente autenticado y con sucursal, renderizamos los componentes hijos
  return children
}

export default ProtectedRoute

