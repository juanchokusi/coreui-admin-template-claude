import { useState, useEffect } from 'react'

export const useSession = () => {
  // Estado para almacenar la información de sesión
  const [session, setSession] = useState({
    token: sessionStorage.getItem('session_token'),
    id_empleado: sessionStorage.getItem('session_id_empleado'),
    nombres: sessionStorage.getItem('session_nombres'),
    apellidos: sessionStorage.getItem('session_apellidos'),
    rol: sessionStorage.getItem('session_rol'),
    empresa: sessionStorage.getItem('session_nombre_empresa'),
    id_sucursal: sessionStorage.getItem('session_id_sucursal'), // <-- Agregado
    sucursal: sessionStorage.getItem('session_nombre_sucursal'),
    foto_url: sessionStorage.getItem('session_foto_url'), // <-- Agregado
  })


  // Función para guardar una nueva sesión (login o selección de sucursal)
  const loginSession = (sessionData) => {
    sessionStorage.setItem('session_token', sessionData.token || '')
    sessionStorage.setItem('session_id_empleado', sessionData.id_empleado || '')
    sessionStorage.setItem('session_nombres', sessionData.nombres || '')
    sessionStorage.setItem('session_apellidos', sessionData.apellidos || '')
    sessionStorage.setItem('session_rol', sessionData.rol || '')
    sessionStorage.setItem('session_nombre_empresa', sessionData.nombre_empresa || '')
    sessionStorage.setItem('session_foto_url', sessionData.foto_url || '') // <-- Agregado
    
    setSession({
      token: sessionData.token,
      id_empleado: sessionData.id_empleado,
      nombres: sessionData.nombres,
      apellidos: sessionData.apellidos,
      rol: sessionData.rol,
      empresa: sessionData.nombre_empresa,
      sucursal: sessionStorage.getItem('session_nombre_sucursal'),
      foto_url: sessionData.foto_url, // <-- Agregado
    })
  }

  // Función para actualizar la sucursal seleccionada
  const setSucursalSession = (idSucursal, sucursalNombre) => {
    sessionStorage.setItem('session_id_sucursal', idSucursal)
    sessionStorage.setItem('session_nombre_sucursal', sucursalNombre)
    sessionStorage.setItem('user_logged', 'true')
    setSession((prev) => ({ 
      ...prev, 
      id_sucursal: idSucursal,
      sucursal: sucursalNombre 
    }))
  }


  // Función para cerrar la sesión y limpiar localStorage
  const logoutSession = () => {
    sessionStorage.clear()
    setSession({
      token: null,
      id_empleado: null,
      nombres: null,
      apellidos: null,
      rol: null,
      empresa: null,
      sucursal: null,
      foto_url: null, // <-- Agregado
    })
  }

  return {
    ...session,
    loginSession,
    setSucursalSession,
    logoutSession,
  }
}
