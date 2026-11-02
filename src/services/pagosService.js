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
 * Servicio de Pagos, Adelantos y Liquidación de Planilla (MOD-17 / Fase 4).
 * Cumple con RN-RH-09, RN-RH-10, RN-RH-11, RN-FIN-01 y RN-AUD-01/02.
 */
export const pagosService = {
  /**
   * Obtiene la nómina y el cálculo atómico de pre-liquidación para un período (YYYY-MM).
   * Computa salario base, adelantos pagados, días sin goce, descuento proporcional y neto a pagar.
   *
   * @param {string} periodo - 'YYYY-MM'
   * @param {number|null} idSucursal
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  calcularPrepayrollMes: async (periodo, idSucursal = null, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_calcular_prepayroll_mes', {
        p_token: tokenEfectivo,
        p_periodo: periodo,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en pagosService.calcularPrepayrollMes:', err)
      throw new Error(err.message || 'No se pudo calcular la planilla del período.')
    }
  },

  /**
   * Registra un adelanto de sueldo con débito bancario automático en la cuenta corporativa.
   *
   * @param {Object} params
   * @param {number} params.idEmpleado
   * @param {number} params.idCuentaEmpresa
   * @param {number} params.monto
   * @param {string} params.periodo - 'YYYY-MM'
   * @param {string} params.nroOperacion
   * @param {string|null} params.observacion
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  registrarPagoAdelanto: async (
    { idEmpleado, idCuentaEmpresa, monto, periodo, nroOperacion, observacion = null },
    token = null,
  ) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_registrar_pago_adelanto', {
        p_token: tokenEfectivo,
        p_id_empleado: Number(idEmpleado),
        p_id_cuenta_empresa: Number(idCuentaEmpresa),
        p_monto: Number(monto),
        p_periodo: periodo,
        p_nro_operacion: String(nroOperacion).trim(),
        p_observacion: observacion ? String(observacion).trim() : null,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en pagosService.registrarPagoAdelanto:', err)
      throw new Error(err.message || 'No se pudo procesar el adelanto de sueldo.')
    }
  },

  /**
   * Registra la liquidación mensual de sueldo (HONORARIO) debitando el neto pendiente de la cuenta corporativa.
   *
   * @param {Object} params
   * @param {number} params.idEmpleado
   * @param {number} params.idCuentaEmpresa
   * @param {string} params.periodo - 'YYYY-MM'
   * @param {string} params.nroOperacion
   * @param {string|null} params.observacion
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  registrarLiquidacionMensual: async (
    { idEmpleado, idCuentaEmpresa, periodo, nroOperacion, observacion = null },
    token = null,
  ) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_registrar_liquidacion_mensual', {
        p_token: tokenEfectivo,
        p_id_empleado: Number(idEmpleado),
        p_id_cuenta_empresa: idCuentaEmpresa ? Number(idCuentaEmpresa) : null,
        p_periodo: periodo,
        p_nro_operacion: nroOperacion ? String(nroOperacion).trim() : null,
        p_observacion: observacion ? String(observacion).trim() : null,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en pagosService.registrarLiquidacionMensual:', err)
      throw new Error(err.message || 'No se pudo procesar la liquidación mensual de sueldo.')
    }
  },

  /**
   * Lista el historial detallado de pagos, adelantos y liquidaciones de la empresa.
   *
   * @param {Object} filters
   * @param {string|null} filters.periodo
   * @param {string|null} filters.tipoPago
   * @param {number|null} filters.idEmpleado
   * @param {string|null} filters.estado
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarPagosEmpresa: async (
    { periodo = null, tipoPago = null, idEmpleado = null, estado = null } = {},
    token = null,
  ) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_pagos_empresa', {
        p_token: tokenEfectivo,
        p_periodo: periodo || null,
        p_tipo_pago: tipoPago || null,
        p_id_empleado: idEmpleado ? Number(idEmpleado) : null,
        p_estado: estado || null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en pagosService.listarPagosEmpresa:', err)
      throw new Error(err.message || 'No se pudo cargar el historial de pagos.')
    }
  },

  /**
   * Anula un pago o adelanto, restituyendo el saldo en la cuenta corporativa.
   *
   * @param {number} idPago
   * @param {string} motivo
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  anularPago: async (idPago, motivo, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_anular_pago', {
        p_token: tokenEfectivo,
        p_id_pago: Number(idPago),
        p_motivo: String(motivo).trim(),
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en pagosService.anularPago:', err)
      throw new Error(err.message || 'No se pudo anular el pago.')
    }
  },

  /**
   * Obtiene la estructura completa para emitir/imprimir el recibo o boleta simple de pago.
   *
   * @param {number} idPago
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  obtenerReciboPago: async (idPago, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_obtener_recibo_pago', {
        p_token: tokenEfectivo,
        p_id_pago: Number(idPago),
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en pagosService.obtenerReciboPago:', err)
      throw new Error(err.message || 'No se pudo obtener el recibo de pago.')
    }
  },
}

