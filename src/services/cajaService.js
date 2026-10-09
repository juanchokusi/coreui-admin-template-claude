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
}
