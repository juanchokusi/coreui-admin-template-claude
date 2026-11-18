import { supabase } from './supabase'

export const parametrosService = {
  /**
   * Registra o actualiza el tipo de cambio oficial de la fecha (RN-PAR-01).
   * @param {string} token - Token de sesión UUID
   * @param {Object} datos
   * @param {string} [datos.fecha] - Fecha en formato 'YYYY-MM-DD' (por defecto hoy)
   * @param {number} datos.compra - T/C Compra
   * @param {number} datos.venta - T/C Venta
   * @param {number} [datos.tcRemesas] - T/C Remesas pactado (opcional, por defecto igual a compra)
   * @param {string} [datos.observaciones] - Comentario o nota explicativa
   */
  guardarTipoCambio: async (token, { fecha = null, compra, venta, tcRemesas = null, observaciones = null }) => {
    const { data, error } = await supabase.rpc('sp_guardar_tipo_cambio', {
      p_token: token,
      p_fecha: fecha || null,
      p_compra: Number(compra),
      p_venta: Number(venta),
      p_tc_remesas: tcRemesas !== null ? Number(tcRemesas) : null,
      p_observaciones: observaciones ? String(observaciones).trim() : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Obtiene la tasa de cambio vigente de hoy o la última registrada con indicación de herencia (RN-PAR-02).
   * @param {string} token
   * @param {string|null} [fecha]
   */
  obtenerTipoCambioVigente: async (token, fecha = null) => {
    const params = { p_token: token }
    if (fecha) params.p_fecha = fecha

    const { data, error } = await supabase.rpc('sp_obtener_tipo_cambio_vigente', params)
    if (error) throw error
    return data
  },

  /**
   * Lista el histórico de tipos de cambio de los últimos N días.
   * @param {string} token
   * @param {number} [limite=30]
   */
  listarHistorialTipoCambio: async (token, limite = 30) => {
    const { data, error } = await supabase.rpc('sp_listar_historial_tipo_cambio', {
      p_token: token,
      p_limite: Number(limite) || 30,
    })
    if (error) throw error
    return data
  },

  /**
   * Guarda (crea o edita) un tramo tarifario de comisiones de remesas (RN-PAR-04, RN-PAR-05).
   * @param {string} token
   * @param {Object} payload - { idTarifa, montoMin, montoMax, tipoCalculo, comisionFija, porcentaje, descripcion, orden, activo }
   */
  guardarTarifaRemesa: async (token, payload) => {
    const { data, error } = await supabase.rpc('sp_guardar_tarifa_remesa', {
      p_token: token,
      p_id_tarifa: payload.idTarifa ? Number(payload.idTarifa) : null,
      p_monto_min: Number(payload.montoMin) || 0.0,
      p_monto_max: Number(payload.montoMax) || 0.0,
      p_tipo_calculo: payload.tipoCalculo || 'FIJO',
      p_comision_fija: Number(payload.comisionFija) || 0.0,
      p_porcentaje: Number(payload.porcentaje) || 0.0,
      p_descripcion: payload.descripcion ? String(payload.descripcion).trim() : null,
      p_orden: Number(payload.orden) || 0,
      p_activo: payload.activo !== undefined ? Boolean(payload.activo) : true,
    })
    if (error) throw error
    return data
  },

  /**
   * Lista todos los tramos tarifarios de comisiones de la empresa.
   * @param {string} token
   */
  listarTarifarioRemesas: async (token) => {
    const { data, error } = await supabase.rpc('sp_listar_tarifario_remesas', {
      p_token: token,
    })
    if (error) throw error
    return data
  },

  /**
   * Calcula la comisión sugerida en tiempo real para un monto y divisa dados (RN-PAR-04, RN-PAR-05).
   * @param {string} token
   * @param {number} monto
   * @param {'PEN'|'USD'} [moneda='PEN']
   * @param {number} [tipoCambio=0]
   */
  calcularComisionRemesa: async (token, monto, moneda = 'PEN', tipoCambio = 0) => {
    const { data, error } = await supabase.rpc('sp_calcular_comision_remesa', {
      p_token: token,
      p_monto: Number(monto) || 0,
      p_moneda: moneda,
      p_tipo_cambio: Number(tipoCambio) || 0,
    })
    if (error) throw error
    return data
  },

  /**
   * Cambia el estado activo/inactivo de un tramo tarifario.
   * @param {string} token
   * @param {number} idTarifa
   * @param {boolean} activo
   */
  cambiarEstadoTarifaRemesa: async (token, idTarifa, activo) => {
    const { data, error } = await supabase.rpc('sp_cambiar_estado_tarifa_remesa', {
      p_token: token,
      p_id_tarifa: Number(idTarifa),
      p_activo: Boolean(activo),
    })
    if (error) throw error
    return data
  },

  /**
   * Obtiene las políticas y umbrales operativos de supervisión por PIN de la empresa (RN-PAR-07).
   * @param {string} token
   */
  obtenerPoliticasEmpresa: async (token) => {
    const { data, error } = await supabase.rpc('sp_obtener_politicas_empresa', {
      p_token: token,
    })
    if (error) throw error
    return data
  },

  /**
   * Guarda o actualiza los umbrales operativos de supervisión por PIN (RN-PAR-07).
   * 0.00 = Sin límite.
   * @param {string} token
   * @param {{
   *   max_monto_envio_remesa: number,
   *   max_monto_pago_remesa: number,
   *   max_monto_egreso_caja: number,
   *   max_monto_agente: number,
   *   tolerancia_descuadre_caja: number
   * }} politicas
   */
  guardarPoliticasEmpresa: async (token, politicas) => {
    const { data, error } = await supabase.rpc('sp_guardar_politicas_empresa', {
      p_token: token,
      p_max_envio: Number(politicas.max_monto_envio_remesa) || 0,
      p_max_pago: Number(politicas.max_monto_pago_remesa) || 0,
      p_max_egreso: Number(politicas.max_monto_egreso_caja) || 0,
      p_max_agente: Number(politicas.max_monto_agente) || 0,
      p_tolerancia_caja: Number(politicas.tolerancia_descuadre_caja) || 0,
    })
    if (error) throw error
    return data
  },
}

