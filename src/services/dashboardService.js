import { supabase } from './supabase'

/**
 * Resuelve el token de sesión activa desde el argumento o desde el almacenamiento local.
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
 * Servicio transaccional y analítico del Módulo Dashboard (MOD-20).
 * Consume exclusivamente los Procedimientos Almacenados blindados por empresa y rol (RN-LOG-02, RN-DSH-01 a RN-DSH-05).
 */
export const dashboardService = {
  /**
   * Obtiene las 4 tarjetas KPI superiores, datos multi-divisa y alertas operativas inteligentes.
   * Cumple con RN-DSH-01 (filtro por rol), RN-DSH-03 (KPIs) y RN-DSH-05 (alertas).
   * 
   * @param {string|null} token
   * @param {number|string|null} idSucursal - Sucursal opcional para ADMIN/SUPERVISOR (null = consolidado empresa)
   * @returns {Promise<Object>}
   */
  obtenerKpisDashboard: async (token = null, idSucursal = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_obtener_kpis_dashboard', {
        p_token: tokenEfectivo,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al obtener los KPIs del Dashboard.')
      }

      return data
    } catch (err) {
      console.error('Error en dashboardService.obtenerKpisDashboard:', err)
      throw new Error(err.message || 'No se pudieron cargar los indicadores del Dashboard.')
    }
  },

  /**
   * Obtiene las series temporales de Remesas Enviadas, Entregadas y Operaciones de Agente,
   * más el resumen porcentual de distribución por canal de pago para el pie del gráfico.
   * Cumple con RN-DSH-04 (períodos 7D/MES/ANIO, moneda PEN/USD).
   * 
   * @param {string|null} token
   * @param {'7D'|'MES'|'ANIO'} periodo
   * @param {'PEN'|'USD'} moneda
   * @param {number|string|null} idSucursal
   * @returns {Promise<Object>}
   */
  obtenerGraficoDashboard: async (
    token = null,
    periodo = '7D',
    moneda = 'PEN',
    idSucursal = null,
  ) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_obtener_grafico_dashboard', {
        p_token: tokenEfectivo,
        p_periodo: String(periodo || '7D').toUpperCase(),
        p_moneda: String(moneda || 'PEN').toUpperCase(),
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al obtener los datos del gráfico analítico.')
      }

      return data
    } catch (err) {
      console.error('Error en dashboardService.obtenerGraficoDashboard:', err)
      throw new Error(err.message || 'No se pudieron cargar las series del gráfico analítico.')
    }
  },

  /**
   * Obtiene el estado operativo en vivo: Cajas del día, Agentes Corresponsales y Top Remesas Pendientes.
   * Cumple con RN-DSH-02 (reemplazo de apertura diferida) y RN-DSH-05 (monitor en vivo).
   * 
   * @param {string|null} token
   * @param {number|string|null} idSucursal
   * @returns {Promise<Object>}
   */
  obtenerMonitorOperativoDashboard: async (token = null, idSucursal = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const params = {
        p_token: tokenEfectivo,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      }
      const { data, error } = await supabase.rpc('sp_obtener_monitor_operativo_dashboard', params)

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al obtener el monitor operativo del Dashboard.')
      }

      return data
    } catch (err) {
      console.error('Error en dashboardService.obtenerMonitorOperativoDashboard:', err)
      throw new Error(err.message || 'No se pudo cargar el monitor operativo de cajas y agentes.')
    }
  },
}

