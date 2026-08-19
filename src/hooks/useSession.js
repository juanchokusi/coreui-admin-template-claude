import { useState, useEffect } from 'react'

export const useSession = () => {
  // Estado para almacenar la información de sesión
  const [session, setSession] = useState({
    token: localStorage.getItem('session_token'),
    id_empleado: localStorage.getItem('session_id_empleado'),
    nombres: localStorage.getItem('session_nombres'),
    apellidos: localStorage.getItem('session_apellidos'),
    rol: localStorage.getItem('session_rol'),
    empresa: localStorage.getItem('session_nombre_empresa'),
    id_sucursal: localStorage.getItem('session_id_sucursal'), // <-- Agregado
    sucursal: localStorage.getItem('session_nombre_sucursal'),
  })


  // Función para guardar una nueva sesión (login o selección de sucursal)
  const loginSession = (sessionData) => {
    localStorage.setItem('session_token', sessionData.token || '')
    localStorage.setItem('session_id_empleado', sessionData.id_empleado || '')
    localStorage.setItem('session_nombres', sessionData.nombres || '')
    localStorage.setItem('session_apellidos', sessionData.apellidos || '')
    localStorage.setItem('session_rol', sessionData.rol || '')
    localStorage.setItem('session_nombre_empresa', sessionData.nombre_empresa || '')
    
    setSession({
      token: sessionData.token,
      id_empleado: sessionData.id_empleado,
      nombres: sessionData.nombres,
      apellidos: sessionData.apellidos,
      rol: sessionData.rol,
      empresa: sessionData.nombre_empresa,
      sucursal: localStorage.getItem('session_nombre_sucursal'),
    })
  }

  // Función para actualizar la sucursal seleccionada
  const setSucursalSession = (idSucursal, sucursalNombre) => {
    localStorage.setItem('session_id_sucursal', idSucursal)
    localStorage.setItem('session_nombre_sucursal', sucursalNombre)
    localStorage.setItem('user_logged', 'true')
    setSession((prev) => ({ 
      ...prev, 
      id_sucursal: idSucursal,
      sucursal: sucursalNombre 
    }))
  }


  // Función para cerrar la sesión y limpiar localStorage
  const logoutSession = () => {
    localStorage.clear()
    setSession({
      token: null,
      id_empleado: null,
      nombres: null,
      apellidos: null,
      rol: null,
      empresa: null,
      sucursal: null,
    })
  }

  return {
    ...session,
    loginSession,
    setSucursalSession,
    logoutSession,
  }
}
