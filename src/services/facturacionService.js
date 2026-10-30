import { supabase } from './supabase'
import { aCentavosEnteros, deCentavosAMonto } from '../utils/validaciones'

/**
 * Resuelve el token de sesión activa desde el argumento o desde localStorage.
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
 * Servicio transaccional del Módulo de Facturación y Comprobantes (MOD-16).
 * Consume exclusivamente los Procedimientos Almacenados blindados por empresa (RN-LOG-02).
 */
export const facturacionService = {
  /**
   * Obtiene el contexto operativo de emisión: estado de caja abierta del turno (RN-FAC-23),
   * configuración tributaria de la empresa (RN-FAC-12, RN-FAC-13), tipos de comprobante
   * activos y series activas según sucursal/rol (RN-FAC-16).
   * @param {string|null} token
   * @param {number|string|null} idSucursal
   */
  obtenerContextoEmision: async (token = null, idSucursal = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_obtener_contexto_emision_comprobante', {
        p_token: tokenEfectivo,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al obtener el contexto de facturación.')
      }

      return data
    } catch (err) {
      console.error('Error en facturacionService.obtenerContextoEmision:', err)
      throw new Error(err.message || 'No se pudo cargar el contexto de emisión de comprobantes.')
    }
  },

  /**
   * Obtiene los parámetros tributarios de la empresa de la sesión activa (RN-FAC-12, RN-FAC-13).
   * @param {string|null} token
   */
  obtenerConfiguracionTributariaEmpresa: async (token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_obtener_configuracion_tributaria_empresa', {
        p_token: tokenEfectivo,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al obtener la configuración tributaria.')
      }

      return data?.datos || null
    } catch (err) {
      console.error('Error en facturacionService.obtenerConfiguracionTributariaEmpresa:', err)
      throw new Error(err.message || 'Error al consultar la configuración tributaria de la empresa.')
    }
  },

  /**
   * Actualiza el régimen de afectación de IGV ('10', '20', '30') y porcentaje de IGV de la empresa (solo ADMIN — RN-FAC-13, RN-FAC-17).
   * @param {string|null} token
   * @param {Object} configData - { tipo_afectacion_igv, porcentaje_igv }
   */
  guardarConfiguracionTributariaEmpresa: async (token = null, configData = {}) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const porcentajeExacto = deCentavosAMonto(aCentavosEnteros(configData.porcentaje_igv ?? 18))

      const { data, error } = await supabase.rpc('sp_guardar_configuracion_tributaria_empresa', {
        p_token: tokenEfectivo,
        p_tipo_afectacion_igv: String(configData.tipo_afectacion_igv || '10').trim(),
        p_porcentaje_igv: porcentajeExacto,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al guardar la configuración tributaria.')
      }

      return data
    } catch (err) {
      console.error('Error en facturacionService.guardarConfiguracionTributariaEmpresa:', err)
      throw new Error(err.message || 'Error al actualizar la configuración tributaria.')
    }
  },

  /**
   * Lista las remesas pendientes de facturar (con comision > 0, no ANULADAS y sin comprobante vigente)
   * respetando el alcance de sucursal según el rol del usuario (RN-FAC-02, RN-FAC-05, RN-FAC-06, RN-FAC-16).
   * @param {string|null} token
   * @param {Object} filtros - { idSucursal, busqueda, fechaDesde, fechaHasta }
   */
  listarRemesasFacturables: async (token = null, filtros = {}) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_remesas_facturables', {
        p_token: tokenEfectivo,
        p_id_sucursal: filtros.idSucursal ? Number(filtros.idSucursal) : null,
        p_busqueda: filtros.busqueda ? String(filtros.busqueda).trim() : null,
        p_fecha_desde: filtros.fechaDesde || null,
        p_fecha_hasta: filtros.fechaHasta || null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al listar las remesas facturables.')
      }

      return data?.datos || []
    } catch (err) {
      console.error('Error en facturacionService.listarRemesasFacturables:', err)
      throw new Error(err.message || 'Error al obtener las remesas disponibles para facturar.')
    }
  },

  /**
   * Emite un comprobante de pago (Factura 01, Boleta 03 o Ticket Interno 00) sobre la comisión de una remesa (RN-FAC-01 a RN-FAC-18, RN-FAC-23).
   * @param {string|null} token
   * @param {Object} payload - { idRemesa, idTipoComprobante, idNumeracion, idCliente, tipoCambio, correlativoManual, clienteDireccion }
   */
  emitirComprobante: async (token = null, payload = {}) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const tipoCambioNum =
        payload.tipoCambio !== null &&
        payload.tipoCambio !== undefined &&
        String(payload.tipoCambio).trim() !== ''
          ? Number(Number(payload.tipoCambio).toFixed(4))
          : null

      const { data, error } = await supabase.rpc('sp_emitir_comprobante', {
        p_token: tokenEfectivo,
        p_id_remesa: Number(payload.idRemesa),
        p_id_tipo_comprobante: Number(payload.idTipoComprobante),
        p_id_numeracion: Number(payload.idNumeracion),
        p_id_cliente: payload.idCliente ? Number(payload.idCliente) : null,
        p_tipo_cambio: tipoCambioNum,
        p_correlativo_manual: payload.correlativoManual
          ? String(payload.correlativoManual).trim()
          : null,
        p_cliente_direccion: payload.clienteDireccion
          ? String(payload.clienteDireccion).trim()
          : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'No se pudo emitir el comprobante.')
      }

      return data
    } catch (err) {
      console.error('Error en facturacionService.emitirComprobante:', err)
      throw new Error(err.message || 'Error al emitir el comprobante de pago.')
    }
  },

  /**
   * Emite una Nota de Crédito (07) o Nota de Débito (08) sobre una Factura/Boleta vigente (RN-FAC-19 a RN-FAC-21).
   * Si es Nota de Crédito (07), anula automáticamente el comprobante referenciado y libera la remesa.
   * @param {string|null} token
   * @param {Object} payload - { idComprobanteReferencia, idTipoComprobante, idNumeracion, motivo, codigoPin, correlativoManual }
   */
  emitirNotaCreditoDebito: async (token = null, payload = {}) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_emitir_nota_credito_debito', {
        p_token: tokenEfectivo,
        p_id_comprobante_referencia: Number(payload.idComprobanteReferencia),
        p_id_tipo_comprobante: Number(payload.idTipoComprobante),
        p_id_numeracion: Number(payload.idNumeracion),
        p_motivo: String(payload.motivo || '').trim(),
        p_codigo_pin: payload.codigoPin ? String(payload.codigoPin).trim().toUpperCase() : null,
        p_correlativo_manual: payload.correlativoManual
          ? String(payload.correlativoManual).trim()
          : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'No se pudo emitir la Nota de Crédito/Débito.')
      }

      return data
    } catch (err) {
      console.error('Error en facturacionService.emitirNotaCreditoDebito:', err)
      throw new Error(err.message || 'Error al emitir la Nota de Crédito/Débito.')
    }
  },

  /**
   * Anula directamente un Ticket o Nota de venta interna no fiscal ('00') el mismo día de su emisión (RN-FAC-19 a RN-FAC-21).
   * @param {string|null} token
   * @param {Object} payload - { idComprobante, motivo, codigoPin }
   */
  anularComprobanteInterno: async (token = null, payload = {}) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_anular_comprobante_interno', {
        p_token: tokenEfectivo,
        p_id_comprobante: Number(payload.idComprobante),
        p_motivo: String(payload.motivo || '').trim(),
        p_codigo_pin: payload.codigoPin ? String(payload.codigoPin).trim().toUpperCase() : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'No se pudo anular el ticket interno.')
      }

      return data
    } catch (err) {
      console.error('Error en facturacionService.anularComprobanteInterno:', err)
      throw new Error(err.message || 'Error al anular el comprobante interno.')
    }
  },

  /**
   * Lista comprobantes emitidos/anulados y su resumen monetario (PEN y USD) para Historial y Registro de Ventas (RN-FAC-24, RN-FAC-26).
   * @param {string|null} token
   * @param {Object} filtros - { idSucursal, idTipoComprobante, estado, moneda, fechaDesde, fechaHasta, busqueda }
   */
  listarComprobantes: async (token = null, filtros = {}) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_comprobantes', {
        p_token: tokenEfectivo,
        p_id_sucursal: filtros.idSucursal ? Number(filtros.idSucursal) : null,
        p_id_tipo_comprobante: filtros.idTipoComprobante
          ? Number(filtros.idTipoComprobante)
          : null,
        p_estado: filtros.estado ? String(filtros.estado).trim() : null,
        p_moneda: filtros.moneda ? String(filtros.moneda).trim() : null,
        p_fecha_desde: filtros.fechaDesde || null,
        p_fecha_hasta: filtros.fechaHasta || null,
        p_busqueda: filtros.busqueda ? String(filtros.busqueda).trim() : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al listar los comprobantes.')
      }

      return {
        rol: data?.rol || null,
        datos: data?.datos || [],
        resumen: data?.resumen || {
          cantidad_total: 0,
          cantidad_emitidos: 0,
          cantidad_anulados: 0,
          pen_gravado: 0,
          pen_exonerado: 0,
          pen_inafecto: 0,
          pen_igv: 0,
          pen_total: 0,
          usd_gravado: 0,
          usd_exonerado: 0,
          usd_inafecto: 0,
          usd_igv: 0,
          usd_total: 0,
        },
      }
    } catch (err) {
      console.error('Error en facturacionService.listarComprobantes:', err)
      throw new Error(err.message || 'Error al consultar el listado de comprobantes.')
    }
  },

  /**
   * Obtiene el detalle íntegro de un comprobante junto con los datos fiscales de la empresa y
   * la plantilla térmica configurada en configuracion_ticket para impresión 80mm / PDF A4 (RN-FAC-25).
   * @param {string|null} token
   * @param {number|string} idComprobante
   */
  obtenerComprobanteDetalle: async (token = null, idComprobante) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_obtener_comprobante_detalle', {
        p_token: tokenEfectivo,
        p_id_comprobante: Number(idComprobante),
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al obtener el detalle del comprobante.')
      }

      return data
    } catch (err) {
      console.error('Error en facturacionService.obtenerComprobanteDetalle:', err)
      throw new Error(err.message || 'Error al obtener los datos del comprobante.')
    }
  },
}

