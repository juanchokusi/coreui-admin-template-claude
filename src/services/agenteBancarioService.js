import { supabase } from './supabase'

export const agenteBancarioService = {
  // --------------------------------------------------------------------------
  // MANTENIMIENTO MAESTRO (ADMINISTRACIÓN)
  // --------------------------------------------------------------------------
  listarAgentes: async (token) => {
    const { data, error } = await supabase.rpc('sp_listar_agentes_bancarios', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los agentes bancarios.')
    }

    return data || []
  },

  guardarAgente: async (token, agente) => {
    const { data, error } = await supabase.rpc('sp_guardar_agente_bancario', {
      p_token: token,
      p_id_agente: agente.id_agente || null,
      p_nombre_agente: agente.nombre_agente,
      p_id_empresa: agente.id_empresa,
      p_id_banco: agente.id_banco,
      p_numero_cuenta: agente.numero_cuenta,
      p_activo: agente.activo !== false,
      p_id_sucursal: agente.id_sucursal ? Number(agente.id_sucursal) : null,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar el agente.')
    }
    return data
  },

  // --------------------------------------------------------------------------
  // OPERACIONES / MOVIMIENTOS DE AGENTE EN SUCURSAL (FASE 2)
  // --------------------------------------------------------------------------

  /**
   * Obtiene la lista de agentes asignados activamente a la sucursal de la sesión,
   * incluyendo su estado de turno (ABIERTO / SIN_TURNO) y sus saldos en tiempo real (Cuenta y Efectivo).
   */
  listarAgentesPorSucursalTurno: async (token) => {
    const { data, error } = await supabase.rpc('sp_listar_agentes_sucursal_turno', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los agentes asignados a la sucursal.')
    }

    return data || []
  },

  /**
   * Obtiene la lista de agentes asignados a una sucursal específica con su estado de turno.
   */
  listarAgentesPorSucursal: async (token, idSucursal) => {
    const { data, error } = await supabase.rpc('sp_listar_agentes_por_sucursal', {
      p_token: token,
      p_id_sucursal: Number(idSucursal),
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los agentes de la sucursal.')
    }

    return data || []
  },

  /**
   * Obtiene la lista de todos los agentes activos de la empresa con sus saldos y estado de turno.
   */
  listarAgentesActivosEmpresa: async (token) => {
    const { data, error } = await supabase.rpc('sp_listar_agentes_activos_empresa', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los agentes activos de la empresa.')
    }

    return data || []
  },

  /**
   * Apertura un nuevo turno de agente con saldos iniciales de cuenta y efectivo.
   */
  aperturarTurnoAgente: async (token, idAgente, saldoCuentaInicial, saldoEfectivoInicial) => {
    const idAgenteNum = Number(idAgente)
    const saldoCuentaNum = Number(saldoCuentaInicial)
    const saldoEfectivoNum = Number(saldoEfectivoInicial)

    if (!idAgenteNum || isNaN(idAgenteNum)) {
      throw new Error('ID de agente bancario inválido.')
    }

    if (isNaN(saldoCuentaNum) || saldoCuentaNum < 0) {
      throw new Error('El saldo de cuenta inicial debe ser un número válido igual o mayor a cero.')
    }

    if (isNaN(saldoEfectivoNum) || saldoEfectivoNum < 0) {
      throw new Error('El saldo de efectivo inicial debe ser un número válido igual o mayor a cero.')
    }

    const { data, error } = await supabase.rpc('sp_aperturar_turno_agente', {
      p_token: token,
      p_id_agente: idAgenteNum,
      p_saldo_cuenta_inicial: saldoCuentaNum,
      p_saldo_efectivo_inicial: saldoEfectivoNum,
    })

    if (error) {
      throw new Error(error.message || 'Error al aperturar el turno del agente bancario.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo aperturar el turno del agente.')
    }

    return data
  },

  /**
   * Realiza el arqueo final y cierre del turno del agente bancario.
   */
  cerrarTurnoAgente: async (token, idTurnoAgente, saldoCuentaFinal, saldoEfectivoFinal, observaciones = '') => {
    const idTurnoNum = Number(idTurnoAgente)
    const saldoCuentaNum = Number(saldoCuentaFinal)
    const saldoEfectivoNum = Number(saldoEfectivoFinal)

    if (!idTurnoNum || isNaN(idTurnoNum)) {
      throw new Error('ID de turno inválido.')
    }

    if (isNaN(saldoCuentaNum)) {
      throw new Error('El saldo final de cuenta debe ser un valor numérico.')
    }

    if (isNaN(saldoEfectivoNum)) {
      throw new Error('El saldo final de efectivo contado debe ser un valor numérico.')
    }

    const { data, error } = await supabase.rpc('sp_cerrar_turno_agente', {
      p_token: token,
      p_id_turno_agente: idTurnoNum,
      p_saldo_cuenta_final: saldoCuentaNum,
      p_saldo_efectivo_final: saldoEfectivoNum,
      p_observaciones: observaciones ? String(observaciones).trim() : null,
    })

    if (error) {
      throw new Error(error.message || 'Error al cerrar el turno del agente bancario.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo cerrar el turno del agente.')
    }

    return data
  },

  /**
   * Lista los tipos de transacción aplicables a cuentas de agentes bancarios (AGENTE y AMBOS).
   */
  listarTiposTransaccionAgente: async (token) => {
    // Intenta primero con sp_listar_tipos_transaccion_agente
    const { data, error } = await supabase.rpc('sp_listar_tipos_transaccion_agente', {
      p_token: token,
    })

    if (error) {
      // Fallback a sp_listar_tipos_transaccion_modocuenta con filtro 'AGENTE'
      const fallback = await supabase.rpc('sp_listar_tipos_transaccion_modocuenta', {
        p_token: token,
        p_modo_cuenta: 'AGENTE',
      })
      if (fallback.error) {
        throw new Error(error.message || 'Error al listar los tipos de transacción para agentes.')
      }
      return fallback.data || []
    }

    return data || []
  },

  /**
   * Registra un movimiento transaccional sobre el agente con doble impacto (Cuenta + Efectivo).
   */
  registrarMovimientoAgente: async (token, movimiento) => {
    const idAgente = Number(movimiento.id_agente)
    const idTipo = Number(movimiento.id_tipo_transaccion)
    const monto = Number(movimiento.monto)

    if (!idAgente || isNaN(idAgente)) {
      throw new Error('ID de agente bancario inválido o no especificado.')
    }

    if (!idTipo || isNaN(idTipo)) {
      throw new Error('Debe seleccionar un tipo de transacción válido.')
    }

    if (isNaN(monto) || monto <= 0) {
      throw new Error('El monto de la operación debe ser un valor numérico mayor a cero.')
    }

    const { data, error } = await supabase.rpc('sp_registrar_movimiento_agente', {
      p_token: token,
      p_id_agente: idAgente,
      p_id_tipo_transaccion: idTipo,
      p_monto: monto,
      p_nro_operacion: movimiento.nro_operacion ? String(movimiento.nro_operacion).trim() : null,
      p_observacion: movimiento.observacion ? String(movimiento.observacion).trim() : null,
    })

    if (error) {
      throw new Error(error.message || 'Error al registrar el movimiento en el agente bancario.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el movimiento.')
    }

    return data
  },

  /**
   * Lista los movimientos de un agente filtrados por fecha o turno.
   */
  listarMovimientosAgente: async (token, idAgente, fecha = null, idTurno = null) => {
    const idAgenteNum = Number(idAgente)
    if (!idAgenteNum || isNaN(idAgenteNum)) {
      return []
    }

    const { data, error } = await supabase.rpc('sp_listar_movimientos_agente', {
      p_token: token,
      p_id_agente: idAgenteNum,
      p_fecha: fecha || null,
      p_id_turno: idTurno ? Number(idTurno) : null,
    })

    if (error) {
      throw new Error(error.message || 'Error al consultar los movimientos del agente bancario.')
    }

    return data || []
  },

  /**
   * Anula una transacción activa de agente y revierte automáticamente los saldos.
   * Solo permitido para roles ADMIN y SUPERVISOR si el turno permanece ABIERTO.
   */
  anularMovimientoAgente: async (token, idTransaccionAgente, motivo) => {
    const idTransaccionNum = Number(idTransaccionAgente)
    const motivoStr = motivo ? String(motivo).trim() : ''

    if (!idTransaccionNum || isNaN(idTransaccionNum)) {
      throw new Error('ID de transacción inválido.')
    }

    if (!motivoStr) {
      throw new Error('El motivo de anulación es obligatorio.')
    }

    const { data, error } = await supabase.rpc('sp_anular_movimiento_agente', {
      p_token: token,
      p_id_transaccion_agente: idTransaccionNum,
      p_motivo: motivoStr,
    })

    if (error) {
      throw new Error(error.message || 'Error al anular la transacción del agente bancario.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo anular la transacción.')
    }

    return data
  },
}
