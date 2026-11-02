import { supabase } from './supabase'

/**
 * Llama a sp_listar_conceptos para obtener todos los conceptos.
 * @param {string} token - Token de sesión (UUID del empleado validado)
 * @returns {Promise<Array>} Lista de conceptos
 */
export const listarConceptos = async (token) => {
  try {
    const { data, error } = await supabase.rpc('sp_listar_conceptos', {
      p_token: token,
    })

    if (error) {
      console.error('Error en listarConceptos:', error)
      throw error
    }

    return data || []
  } catch (error) {
    console.error('Excepción en listarConceptos:', error)
    throw error
  }
}

/**
 * Llama a sp_guardar_concepto para crear o actualizar.
 * @param {string} token - Token de sesión
 * @param {Object} conceptoData - Datos del concepto
 * @returns {Promise<Object>} Respuesta del SP (JSON con éxito y mensaje)
 */
export const guardarConcepto = async (token, conceptoData) => {
  try {
    const { data, error } = await supabase.rpc('sp_guardar_concepto', {
      p_token: token,
      p_id_concepto: conceptoData.id_concepto || null,
      p_nombre: conceptoData.nombre,
      p_naturaleza: conceptoData.naturaleza,
      p_activo: conceptoData.activo,
      p_visible: conceptoData.visible !== undefined ? conceptoData.visible : true,
    })

    if (error) {
      console.error('Error en guardarConcepto:', error)
      throw error
    }

    return data
  } catch (error) {
    console.error('Excepción en guardarConcepto:', error)
    throw error
  }
}

/**
 * Llama a sp_cambiar_visibilidad_concepto para alternar visibilidad en ventanilla.
 * @param {string} token - Token de sesión
 * @param {number} idConcepto - ID del concepto
 * @param {boolean} visible - Nuevo estado visible
 * @returns {Promise<Object>} Respuesta del SP
 */
export const cambiarVisibilidadConcepto = async (token, idConcepto, visible) => {
  try {
    const { data, error } = await supabase.rpc('sp_cambiar_visibilidad_concepto', {
      p_token: token,
      p_id_concepto: idConcepto,
      p_visible: visible,
    })

    if (error) {
      console.error('Error en cambiarVisibilidadConcepto:', error)
      throw error
    }

    return data
  } catch (error) {
    console.error('Excepción en cambiarVisibilidadConcepto:', error)
    throw error
  }
}
