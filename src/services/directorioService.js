import { supabase } from './supabase'

/**
 * Resuelve el token de sesión activa.
 * @param {string|null} tokenArg
 * @returns {string}
 */
const resolverTokenSesion = (tokenArg) => {
  const token =
    tokenArg ||
    sessionStorage.getItem('session_token') ||
    localStorage.getItem('token')
  if (!token) {
    throw new Error('Sesión no válida o expirada. Inicie sesión nuevamente.')
  }
  return token
}

/**
 * Servicio de Directorio Corporativo y Alertas de Cumpleaños (MOD-17 / RN-RH-12).
 */
export const directorioService = {
  /**
   * Lista el directorio de colaboradores de la empresa con filtros por sucursal y texto libre.
   * Incluye cálculo dinámico de días faltantes para su próximo cumpleaños.
   *
   * @param {Object} params
   * @param {number|null} params.idSucursal
   * @param {string|null} params.busqueda
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarDirectorio: async ({ idSucursal = null, busqueda = null } = {}, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_directorio_personal', {
        p_token: tokenEfectivo,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
        p_busqueda: busqueda ? String(busqueda).trim() : null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en directorioService.listarDirectorio:', err)
      throw new Error(err.message || 'No se pudo cargar el directorio corporativo.')
    }
  },

  /**
   * Obtiene las alertas de cumpleaños (hoy, próximos 7 días y mes actual) para el Header y Dashboard.
   *
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  obtenerAlertasCumpleanos: async (token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('fn_obtener_cumpleanos_alertas', {
        p_token: tokenEfectivo,
      })

      if (error) throw error
      return data || { total_alertas: 0, hoy: [], proximos_7_dias: [], mes: [] }
    } catch (err) {
      console.error('Error en directorioService.obtenerAlertasCumpleanos:', err)
      return { total_alertas: 0, hoy: [], proximos_7_dias: [], mes: [] }
    }
  },
}

