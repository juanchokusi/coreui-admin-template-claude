import { supabase } from './supabase'

/**
 * Servicio de Mensajería Interna y Códigos PIN de Autorización (MOD-19)
 */
export const mensajeriaService = {
  /**
   * Genera un nuevo código PIN de autorización de un solo uso.
   * @param {string} token - Token de sesión del supervisor.
   * @param {object} params - { id_sucursal, id_empleado_destino, accion, motivo }
   */
  generarPinAutorizacion: async (token, { id_sucursal, id_empleado_destino, accion, motivo }) => {
    const { data, error } = await supabase.rpc('sp_generar_codigo_autorizacion', {
      p_token: token,
      p_id_sucursal: id_sucursal,
      p_id_empleado_destino: id_empleado_destino,
      p_accion: accion,
      p_motivo: motivo,
    })

    if (error) throw new Error(error.message || 'Error al generar el código de autorización.')
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo generar el código de autorización.')
    }
    return data
  },

  /**
   * Envía un mensaje informativo a un empleado de la sucursal.
   * @param {string} token
   * @param {object} params - { id_sucursal, id_empleado_receptor, titulo, contenido }
   */
  enviarMensajeInformativo: async (token, { id_sucursal, id_empleado_receptor, titulo, contenido }) => {
    const { data, error } = await supabase.rpc('sp_enviar_mensaje_informativo', {
      p_token: token,
      p_id_sucursal: id_sucursal,
      p_id_empleado_receptor: id_empleado_receptor,
      p_titulo: titulo,
      p_contenido: contenido,
    })

    if (error) throw new Error(error.message || 'Error al enviar el mensaje.')
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo enviar el mensaje.')
    }
    return data
  },

  /**
   * Lista los mensajes y códigos de autorización recibidos por el usuario en sesión.
   * @param {string} token
   * @param {boolean} soloNoLeidos
   */
  listarMensajesUsuario: async (token, soloNoLeidos = false) => {
    const { data, error } = await supabase.rpc('fn_listar_mensajes_usuario', {
      p_token: token,
      p_solo_no_leidos: soloNoLeidos,
    })

    if (error) throw new Error(error.message || 'Error al listar mensajes.')
    return data || { total_no_leidos: 0, mensajes: [] }
  },

  /**
   * Marca un mensaje como leído.
   * @param {string} token
   * @param {number|string} idMensaje
   */
  marcarMensajeLeido: async (token, idMensaje) => {
    const { data, error } = await supabase.rpc('sp_marcar_mensaje_leido', {
      p_token: token,
      p_id_mensaje: idMensaje,
    })

    if (error) throw new Error(error.message || 'Error al marcar como leído.')
    return data
  },

  /**
   * Valida y consume atómicamente un PIN de autorización en ventanilla.
   * @param {string} token
   * @param {object} params - { codigo, accion_esperada, id_caja, referencia }
   */
  validarYConsumirPin: async (token, { codigo, accion_esperada, id_caja = null, referencia = null }) => {
    const { data, error } = await supabase.rpc('fn_validar_y_consumir_pin', {
      p_token: token,
      p_codigo: codigo,
      p_accion_esperada: accion_esperada,
      p_id_caja: id_caja,
      p_referencia: referencia,
    })

    if (error) throw new Error(error.message || 'Error al validar el código de autorización.')
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'Código de autorización inválido.')
    }
    return data
  },

  /**
   * Revoca un código de autorización activo.
   * @param {string} token
   * @param {number|string} idCodigo
   * @param {string} motivo
   */
  revocarPin: async (token, idCodigo, motivo = null) => {
    const { data, error } = await supabase.rpc('sp_revocar_pin', {
      p_token: token,
      p_id_codigo: idCodigo,
      p_motivo: motivo,
    })

    if (error) throw new Error(error.message || 'Error al revocar el código.')
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo revocar el código.')
    }
    return data
  },

  /**
   * Lista el historial y auditoría de autorizaciones para el panel del supervisor.
   * @param {string} token
   * @param {object} params - { id_sucursal, fecha }
   */
  listarAutorizacionesSupervisor: async (token, { id_sucursal = null, fecha = null } = {}) => {
    const { data, error } = await supabase.rpc('fn_listar_autorizaciones_supervisor', {
      p_token: token,
      p_id_sucursal: id_sucursal,
      p_fecha: fecha,
    })

    if (error) throw new Error(error.message || 'Error al obtener auditoría de autorizaciones.')
    return data || { autorizaciones: [] }
  },
}
