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
    id_empresa: sessionStorage.getItem('session_id_empresa'), // <-- Agregado
    id_sucursal: sessionStorage.getItem('session_id_sucursal'), // <-- Agregado
    sucursal: sessionStorage.getItem('session_nombre_sucursal'),
    foto_url: sessionStorage.getItem('session_foto_url'), // <-- Agregado
    logo_url: sessionStorage.getItem('session_logo_url'), // <-- Agregado (RN-LOG-01)
    theme_slug: sessionStorage.getItem('session_theme_slug'), // <-- Agregado
  })

  // Sincronizar el estado en todos los componentes cuando cambia la sesión
  useEffect(() => {
    const handleSessionUpdate = () => {
      setSession({
        token: sessionStorage.getItem('session_token'),
        id_empleado: sessionStorage.getItem('session_id_empleado'),
        nombres: sessionStorage.getItem('session_nombres'),
        apellidos: sessionStorage.getItem('session_apellidos'),
        rol: sessionStorage.getItem('session_rol'),
        empresa: sessionStorage.getItem('session_nombre_empresa'),
        id_empresa: sessionStorage.getItem('session_id_empresa'),
        id_sucursal: sessionStorage.getItem('session_id_sucursal'),
        sucursal: sessionStorage.getItem('session_nombre_sucursal'),
        foto_url: sessionStorage.getItem('session_foto_url'),
        logo_url: sessionStorage.getItem('session_logo_url'),
        theme_slug: sessionStorage.getItem('session_theme_slug'),
      })
    }

    window.addEventListener('sessionUpdated', handleSessionUpdate)
    return () => window.removeEventListener('sessionUpdated', handleSessionUpdate)
  }, [])

  // Helper para persistencia de la última empresa seleccionada en el equipo (RN-LOG-02)
  const getLastSelectedEmpresa = () => {
    try {
      const saved = localStorage.getItem('last_selected_empresa')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  }

  const setLastSelectedEmpresa = (empresaData) => {
    try {
      if (empresaData) {
        localStorage.setItem('last_selected_empresa', JSON.stringify(empresaData))
      } else {
        localStorage.removeItem('last_selected_empresa')
      }
    } catch (e) {
      console.warn('No se pudo guardar la última empresa seleccionada en este equipo:', e)
    }
  }

  // Función para guardar una nueva sesión (login o selección de sucursal)
  const loginSession = (sessionData) => {
    sessionStorage.setItem('session_token', sessionData.token || '')
    sessionStorage.setItem('session_id_empleado', sessionData.id_empleado || '')
    sessionStorage.setItem('session_nombres', sessionData.nombres || '')
    sessionStorage.setItem('session_apellidos', sessionData.apellidos || '')
    sessionStorage.setItem('session_rol', sessionData.rol || '')
    sessionStorage.setItem('session_nombre_empresa', sessionData.nombre_empresa || '')
    sessionStorage.setItem('session_id_empresa', sessionData.id_empresa || '')
    sessionStorage.setItem('session_foto_url', sessionData.foto_url || '')
    sessionStorage.setItem('session_logo_url', sessionData.logo_url || '')

    // Guardar también como última empresa utilizada en este equipo
    if (sessionData.id_empresa) {
      setLastSelectedEmpresa({
        id_empresa: sessionData.id_empresa,
        razon_social: sessionData.nombre_empresa,
        logo_url: sessionData.logo_url || null,
      })
    }

    setSession({
      token: sessionData.token,
      id_empleado: sessionData.id_empleado,
      nombres: sessionData.nombres,
      apellidos: sessionData.apellidos,
      rol: sessionData.rol,
      empresa: sessionData.nombre_empresa,
      id_empresa: sessionData.id_empresa,
      sucursal: sessionStorage.getItem('session_nombre_sucursal'),
      foto_url: sessionData.foto_url,
      logo_url: sessionData.logo_url || null,
      theme_slug: sessionStorage.getItem('session_theme_slug'),
    })
    window.dispatchEvent(new Event('sessionUpdated'))
  }

  // Función para actualizar la sucursal seleccionada
  const setSucursalSession = (idSucursal, sucursalNombre, themeSlug) => {
    sessionStorage.setItem('session_id_sucursal', idSucursal)
    sessionStorage.setItem('session_nombre_sucursal', sucursalNombre)
    if (themeSlug) {
      sessionStorage.setItem('session_theme_slug', themeSlug)
    } else {
      sessionStorage.removeItem('session_theme_slug')
    }
    sessionStorage.setItem('user_logged', 'true')
    setSession((prev) => ({
      ...prev,
      id_sucursal: idSucursal,
      sucursal: sucursalNombre,
      theme_slug: themeSlug || null,
    }))
    window.dispatchEvent(new Event('sessionUpdated'))
  }

  // Función para cerrar la sesión y limpiar storage
  const logoutSession = () => {
    sessionStorage.clear()
    setSession({
      token: null,
      id_empleado: null,
      nombres: null,
      apellidos: null,
      rol: null,
      empresa: null,
      id_empresa: null,
      sucursal: null,
      foto_url: null,
      logo_url: null,
      theme_slug: null,
    })
    window.dispatchEvent(new Event('sessionUpdated'))
  }

  return {
    ...session,
    loginSession,
    setSucursalSession,
    logoutSession,
    getLastSelectedEmpresa,
    setLastSelectedEmpresa,
  }
}
