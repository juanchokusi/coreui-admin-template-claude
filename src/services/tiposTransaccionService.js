import { supabase } from './supabase'

/**
 * Llama a sp_listar_tipos_transaccion para obtener todos los tipos de transacción.
 * @param {string} token - Token de sesión (UUID del empleado validado)
 * @returns {Promise<Array>} Lista de tipos de transacción
 */
export const listarTiposTransaccion = async (token) => {
  try {
    const { data, error } = await supabase.rpc('sp_listar_tipos_transaccion', {
      p_token: token,
    })

    if (error) {
      console.error('Error en listarTiposTransaccion:', error)
      throw error
    }

    return data || []
  } catch (error) {
    console.error('Excepción en listarTiposTransaccion:', error)
    throw error
  }
}

/**
 * Llama a sp_guardar_tipo_transaccion para crear o actualizar.
 * @param {string} token - Token de sesión
 * @param {Object} tipoData - Datos del tipo de transacción
 * @returns {Promise<Object>} Respuesta del SP (JSON con éxito y mensaje)
 */
export const guardarTipoTransaccion = async (token, tipoData) => {
  try {
    const { data, error } = await supabase.rpc('sp_guardar_tipo_transaccion', {
      p_token: token,
      p_id_tipo_transaccion: tipoData.id_tipo_transaccion || null,
      p_nombre: tipoData.nombre,
      p_modulo_aplica: tipoData.modulo_aplica,
      p_naturaleza: tipoData.naturaleza,
      p_impacto_saldo: tipoData.impacto_saldo,
      p_activo: tipoData.activo,
    })

    if (error) {
      console.error('Error en guardarTipoTransaccion:', error)
      throw error
    }

    return data
  } catch (error) {
    console.error('Excepción en guardarTipoTransaccion:', error)
    throw error
  }
}
