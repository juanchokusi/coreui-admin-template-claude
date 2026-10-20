import { supabase } from './supabase'

export const cajaService = {
  /**
   * Obtiene el resumen de la caja activa y sus saldos.
   */
  obtenerResumenCajaActiva: async (token) => {
    const { data, error } = await supabase.rpc('sp_obtener_resumen_caja_activa', { p_token: token })
    if (error) throw error
    return data
  },

  /**
   * Obtiene todos los movimientos de una caja específica.
   */
  obtenerMovimientosCaja: async (token, id_caja) => {
    const { data, error } = await supabase.rpc('sp_obtener_movimientos_caja', {
      p_token: token,
      p_id_caja: id_caja
    })
    if (error) throw error
    return data
  },

  /**
   * Obtiene los conceptos activos para ingresos/egresos manuales.
   */
  obtenerConceptos: async (token) => {
    const { data, error } = await supabase.rpc('sp_obtener_conceptos_caja', {
      p_token: token
    })

    if (error) throw error
    return data || []
  },

  /**
   * Registra un nuevo ingreso o egreso en la caja.
   */
  registrarMovimiento: async (params) => {
    // params: { p_token, p_naturaleza, p_monto, p_categoria, p_descripcion, p_responsable }
    const { data, error } = await supabase.rpc('sp_registrar_movimiento_caja', params)
    if (error) throw error
    return data
  },

  /**
   * Anula un movimiento de caja (genera contra-asiento).
   */
  anularMovimiento: async (token, id_movimiento) => {
    const { data, error } = await supabase.rpc('sp_anular_movimiento_caja', {
      p_token: token,
      p_id_movimiento: id_movimiento,
    })
    if (error) throw error
    return data
  },

  /**
   * verificarEstadoCaja: Comprueba el estado de caja del operador para la sucursal (RN-LOG-10).
   * 1. Consulta fn_verificar_estado_caja (detecta si hay caja pendiente de cierre o sin caja hoy).
   * 2. Fallback con fn_verificar_caja_abierta si aplica.
   */
  verificarEstadoCaja: async (token, id_sucursal = null) => {
    try {
      const { data, error } = await supabase.rpc('fn_verificar_estado_caja', {
        p_token: token,
        p_id_sucursal: id_sucursal ? Number(id_sucursal) : null,
      })
      if (!error && data) return data
    } catch {
      // Ignorar para intentar fallback
    }

    try {
      const { data: tieneCaja, error } = await supabase.rpc('fn_verificar_caja_abierta', {
        p_token: token,
      })
      if (!error) {
        return {
          exito: true,
          estado_caja: tieneCaja ? 'ABIERTA_HOY' : 'SIN_CAJA_HOY',
          mensaje: tieneCaja ? 'Caja activa.' : 'Sin caja abierta hoy.',
        }
      }
    } catch (e) {
      console.warn('No se pudo verificar el estado de caja:', e.message)
    }

    return { exito: true, estado_caja: 'ABIERTA_HOY' }
  },
}
