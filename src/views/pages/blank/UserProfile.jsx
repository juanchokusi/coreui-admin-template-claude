import React from 'react'
import { useSession } from '../../../hooks/useSession' // Importamos el hook de sesión

const UserProfile = () => {
  // Obtenemos los datos de la sesión actual
  const session = useSession()

  // Construimos el nombre completo si existen nombres y apellidos
  const nombreCompleto =
    session.nombres && session.apellidos
      ? `${session.nombres} ${session.apellidos}`
      : 'Usuario no autenticado'

  return (
    <div className="p-3 border rounded bg-light mb-3">
      {/* Mostramos el nombre completo obtenido de la sesión */}
      <h5 className="text-primary">{nombreCompleto}</h5>

      {/* 
        PASO DESAFÍO:
        1. Muestra el rol del usuario (session.rol) usando un párrafo u otro tag de texto.
        2. Muestra la empresa (session.empresa).
        3. Muestra la sucursal (session.sucursal).
      */}
      <p className="mt-2 text-muted">Rol: {session.rol || 'N/A'}</p>
      <p className="mt-2 text-muted">Empresa: {session.empresa || 'N/A'}</p>
      <p className="mt-2 text-muted">Sucursal: {session.sucursal || 'N/A'}</p>
      <p className="mt-2 text-muted">ID Empleado: {session.id_empleado || 'N/A'}</p>
    </div>
  )
}

export default UserProfile
