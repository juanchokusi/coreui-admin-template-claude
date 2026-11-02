import { supabase } from './supabase'

export const cajaService = {
  /**
   * Obtiene el resumen de la caja activa o histórica por fecha y sus saldos en la sucursal activa.
   */
  obtenerResumenCajaActiva: async (token, idCaja = null, idSucursal = null, fecha = null) => {
    const params = {
      p_token: token,
      p_id_caja: idCaja ? Number(idCaja) : null,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    }
    if (fecha) {
      params.p_fecha = fecha
    }

    const { data, error } = await supabase.rpc('sp_obtener_resumen_caja_activa', params)
    if (error) {
      // Fallback si el SP en base de datos aún tiene 3 parámetros antes de ejecutar el SQL
      if (fecha && error.message?.includes('sp_obtener_resumen_caja_activa')) {
        const { data: fallbackData, error: fallbackError } = await supabase.rpc(
          'sp_obtener_resumen_caja_activa',
          {
            p_token: token,
            p_id_caja: idCaja ? Number(idCaja) : null,
            p_id_sucursal: idSucursal ? Number(idSucursal) : null,
          }
        )
        if (fallbackError) throw fallbackError
        return fallbackData
      }
      throw error
    }
    return data
  },

  /**
   * Registra el voucher o sustento fotográfico/PDF de cierre de una caja.
   */
  registrarVoucherCaja: async (token, idCaja, imagenUrl) => {
    const { data, error } = await supabase.rpc('sp_registrar_voucher_caja', {
      p_token: token,
      p_id_caja: Number(idCaja),
      p_imagen_url: String(imagenUrl).trim(),
    })
    if (error) throw error
    return data
  },

  /**
   * Lista el resumen diario de cajas desde el primer hasta el último día del mes de la fecha indicada.
   */
  listarResumenCajasMes: async (token, fecha = null, idSucursal = null, idCajaReferencia = null) => {
    const { data, error } = await supabase.rpc('sp_listar_resumen_cajas_mes', {
      p_token: token,
      p_fecha: fecha || null,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      p_id_caja_referencia: idCajaReferencia ? Number(idCajaReferencia) : null,
    })
    if (error) throw error
    return data || []
  },

  /**
   * Verifica si el empleado ya cuenta con una caja abierta en la sucursal activa.
   */
  verificarCajaAbierta: async (token, idSucursal = null) => {
    const { data, error } = await supabase.rpc('fn_verificar_caja_abierta', {
      p_token: token,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Obtiene el saldo final del último turno de caja cerrado en la sucursal activa.
   */
  obtenerUltimoSaldoCaja: async (token, idSucursal = null) => {
    const { data, error } = await supabase.rpc('fn_obtener_ultimo_saldo_caja', {
      p_token: token,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return data != null ? Number(data) : 0
  },

  /**
   * Realiza la apertura de turno con arqueo físico por denominaciones en la sucursal activa.
   */
  aperturarCaja: async ({
    token,
    saldoInicial,
    diferencia,
    detalles,
    codigoSupervisor,
    idSucursal = null,
  }) => {
    const { data, error } = await supabase.rpc('sp_aperturar_caja', {
      p_token: token,
      p_saldo_inicial_efectivo: Number(Number(saldoInicial).toFixed(2)),
      p_diferencia: Number(Number(diferencia).toFixed(2)),
      p_detalles: detalles,
      p_codigo_supervisor: codigoSupervisor ? String(codigoSupervisor).trim() : null,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Realiza el Arqueo Ciego y Cierre de Caja del turno en la sucursal activa.
   */
  cerrarCaja: async ({
    token,
    montoFisico,
    detalles,
    idCaja = null,
    observaciones = null,
    idSucursal = null,
  }) => {
    const { data, error } = await supabase.rpc('sp_cerrar_caja', {
      p_token: token,
      p_monto_fisico_contado: Number(Number(montoFisico).toFixed(2)),
      p_detalles: detalles,
      p_id_caja: idCaja ? Number(idCaja) : null,
      p_observaciones: observaciones ? String(observaciones).trim() : null,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Obtiene todos los movimientos de una caja específica.
   */
  obtenerMovimientosCaja: async (token, id_caja) => {
    const { data, error } = await supabase.rpc('sp_obtener_movimientos_caja', {
      p_token: token,
      p_id_caja: Number(id_caja),
    })
    if (error) throw error
    return data
  },

  /**
   * Obtiene las remesas recibidas en el día por el cajero titular de la caja.
   */
  obtenerRemesasRecibidasCaja: async (token, id_caja) => {
    const { data, error } = await supabase.rpc('sp_obtener_remesas_recibidas_caja', {
      p_token: token,
      p_id_caja: Number(id_caja),
    })
    if (error) throw error
    return data || []
  },

  /**
   * Obtiene los conceptos activos para ingresos/egresos manuales.
   */
  obtenerConceptos: async (token) => {
    const { data, error } = await supabase.rpc('sp_obtener_conceptos_caja', {
      p_token: token,
    })

    if (error) throw error
    return data || []
  },

  /**
   * Registra un nuevo ingreso o egreso en la caja de la sucursal activa.
   */
  registrarMovimiento: async (params) => {
    // params: { p_token, p_monto, p_id_concepto, p_descripcion, p_responsable, p_id_sucursal }
    const { data, error } = await supabase.rpc('sp_registrar_movimiento_caja', params)
    if (error) throw error
    return data
  },

  /**
   * Registra un traslado de efectivo entre sucursales (egreso origen + ingreso destino).
   */
  registrarTrasladoEfectivo: async ({
    token,
    idSucursalDestino,
    monto,
    responsable,
    descripcion,
    idConceptoEgreso = 7,
    idConceptoIngreso = 22,
  }) => {
    const { data, error } = await supabase.rpc('sp_registrar_traslado_efectivo_sucursales', {
      p_token: token,
      p_id_sucursal_destino: Number(idSucursalDestino),
      p_monto: Number(Number(monto).toFixed(2)),
      p_responsable: String(responsable).trim(),
      p_descripcion: descripcion ? String(descripcion).trim() : null,
      p_id_concepto_egreso: Number(idConceptoEgreso),
      p_id_concepto_ingreso: Number(idConceptoIngreso),
    })
    if (error) throw error
    return data
  },

  /**
   * Registra un traslado de efectivo desde caja hacia un agente bancario (egreso en caja + ingreso en agente).
   */
  registrarTrasladoEfectivoAgente: async ({
    token,
    idSucursalDestino,
    idAgenteDestino,
    monto,
    observaciones,
    idConcepto = 21,
    idTipoTransaccion = 32,
  }) => {
    const { data, error } = await supabase.rpc('sp_registrar_traslado_efectivo_agente', {
      p_token: token,
      p_id_sucursal_destino: idSucursalDestino ? Number(idSucursalDestino) : null,
      p_id_agente_destino: Number(idAgenteDestino),
      p_monto: Number(Number(monto).toFixed(2)),
      p_observaciones: observaciones ? String(observaciones).trim() : null,
      p_id_concepto: Number(idConcepto),
      p_id_tipo_transaccion: Number(idTipoTransaccion),
    })
    if (error) throw error
    return data
  },

  /**
   * Registra un traslado de dinero desde caja hacia la cuenta de un agente bancario (egreso en caja + abono en cuenta agente).
   */
  registrarTrasladoCuentaAgente: async ({
    token,
    idAgenteDestino,
    monto,
    nroOperacion = null,
    observaciones = null,
    idConcepto = 9,
    idTipoTransaccion = 23,
  }) => {
    const { data, error } = await supabase.rpc('sp_registrar_traslado_cuenta_agente', {
      p_token: token,
      p_id_agente_destino: Number(idAgenteDestino),
      p_monto: Number(Number(monto).toFixed(2)),
      p_nro_operacion: nroOperacion ? String(nroOperacion).trim() : null,
      p_observaciones: observaciones ? String(observaciones).trim() : null,
      p_id_concepto: Number(idConcepto),
      p_id_tipo_transaccion: Number(idTipoTransaccion),
    })
    if (error) throw error
    return data
  },

  /**
   * Registra un traslado de dinero desde caja hacia la cuenta de un asociado/empresa (egreso en caja + abono en cuenta empresa).
   */
  registrarTrasladoCuentaEmpresa: async ({
    token,
    idCuentaDestino,
    monto,
    nroOperacion = null,
    observaciones = null,
    idConcepto = 8,
    idTipoTransaccion = 46,
  }) => {
    const { data, error } = await supabase.rpc('sp_registrar_traslado_cuenta_empresa', {
      p_token: token,
      p_id_cuenta_destino: Number(idCuentaDestino),
      p_monto: Number(Number(monto).toFixed(2)),
      p_nro_operacion: nroOperacion ? String(nroOperacion).trim() : null,
      p_observaciones: observaciones ? String(observaciones).trim() : null,
      p_id_concepto: Number(idConcepto),
      p_id_tipo_transaccion: Number(idTipoTransaccion),
    })
    if (error) throw error
    return data
  },

  /**
   * Anula un movimiento ordinario de caja registrando el motivo de auditoría.
   */
  anularMovimiento: async (token, id_movimiento, motivo = null) => {
    const { data, error } = await supabase.rpc('sp_anular_movimiento_caja', {
      p_token: token,
      p_id_movimiento: Number(id_movimiento),
      p_motivo: motivo ? String(motivo).trim() : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Anula un traslado de efectivo entre sucursales (origen y destino en cadena).
   */
  anularTrasladoSucursales: async (token, id_movimiento, motivo = null) => {
    const { data, error } = await supabase.rpc('sp_anular_traslado_efectivo_sucursales', {
      p_token: token,
      p_id_movimiento: Number(id_movimiento),
      p_motivo: motivo ? String(motivo).trim() : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Anula un traslado de efectivo hacia un agente bancario (revierte y descuenta del agente).
   */
  anularTrasladoAgente: async (token, id_movimiento, motivo = null) => {
    const { data, error } = await supabase.rpc('sp_anular_traslado_efectivo_agente', {
      p_token: token,
      p_id_movimiento: Number(id_movimiento),
      p_motivo: motivo ? String(motivo).trim() : null,
    })
    if (error) throw error
    return data
  },

  /**
   * Lista las cajas activas en una sucursal para auditoría (Admin / Supervisor).
   */
  listarCajasActivasSucursal: async (token, idSucursal = null) => {
    const { data, error } = await supabase.rpc('sp_listar_cajas_activas_sucursal', {
      p_token: token,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return data?.cajas || []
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
        p_id_sucursal: id_sucursal ? Number(id_sucursal) : null,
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
