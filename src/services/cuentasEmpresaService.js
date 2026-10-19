import { supabase } from './supabase'

export const cuentasEmpresaService = {
  listarCuentasEmpresa: async (token, p_id_empresa = null) => {
    const { data, error } = await supabase.rpc('fn_listar_cuentas_empresa', {
      p_token: token,
      p_id_empresa: p_id_empresa
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las cuentas empresa.')
    }

    return data || []
  },

  listarCuentasPorBanco: async (token, p_id_empresa, p_id_banco) => {
    const { data, error } = await supabase.rpc('fn_listar_cuentas_empresa_por_banco', {
      p_token: token,
      p_id_empresa: p_id_empresa || null,
      p_id_banco: p_id_banco
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las cuentas de empresa por banco.')
    }

    return data || []
  },

  listarCuentasPorEmpleado: async (token, p_id_empresa, p_id_banco) => {
    const { data, error } = await supabase.rpc('fn_listar_cuentas_empresa_por_empleado', {
      p_token: token,
      p_id_empresa: p_id_empresa || null,
      p_id_banco: p_id_banco || null
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las cuentas de empresa por empleado.')
    }

    return data || []
  },

  listarCuentasPorBancoSaldo: async (token, p_id_empresa, p_id_banco) => {
    const { data, error } = await supabase.rpc('fn_listar_cuentas_empresa_por_banco_saldo', {
      p_token: token,
      p_id_empresa: p_id_empresa || null,
      p_id_banco: p_id_banco
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las cuentas de empresa por banco con saldo.')
    }

    return data || []
  },

  crearCuentaEmpresa: async (token, cuenta) => {
    const { data, error } = await supabase.rpc('fn_crear_cuenta_empresa', {
      p_token: token,
      p_id_empresa: cuenta.id_empresa,
      p_id_banco: cuenta.id_banco,
      p_numero_cuenta: cuenta.numero_cuenta,
      p_moneda: cuenta.moneda,
      p_tipo_cuenta: cuenta.tipo_cuenta,
      p_cci: cuenta.cci || null,
      p_alias_cuenta: cuenta.alias_cuenta || null,
      p_saldo_inicial: cuenta.saldo_inicial || 0
    })

    if (error) {
      throw new Error(error.message || 'Error al crear la cuenta empresa.')
    }

    return data
  },

  actualizarCuentaEmpresa: async (token, cuenta) => {
    const { data, error } = await supabase.rpc('fn_actualizar_cuenta_empresa', {
      p_token: token,
      p_id_cuenta_empresa: cuenta.id_cuenta_empresa,
      p_id_banco: cuenta.id_banco,
      p_numero_cuenta: cuenta.numero_cuenta,
      p_moneda: cuenta.moneda,
      p_tipo_cuenta: cuenta.tipo_cuenta,
      p_cci: cuenta.cci || null,
      p_alias_cuenta: cuenta.alias_cuenta || null,
      p_activo: cuenta.activo
    })

    if (error) {
      throw new Error(error.message || 'Error al actualizar la cuenta empresa.')
    }

    return data
  },

  asignarCuentaEmpleado: async (token, id_cuenta_empresa, id_empleado) => {
    const { data, error } = await supabase.rpc('fn_asignar_cuenta_empleado', {
      p_token: token,
      p_id_cuenta_empresa: id_cuenta_empresa,
      p_id_empleado: id_empleado || null
    })

    if (error) {
      throw new Error(error.message || 'Error al asignar la cuenta al empleado.')
    }

    return data
  },

  listarTiposTransaccionEmpresa: async (token) => {
    const { data, error } = await supabase.rpc('sp_listar_tipos_transaccion_modocuenta', {
      p_token: token,
      p_modo_cuenta: 'EMPRESA'
    })

    if (error) {
      // Fallback en caso de que esté creada como sp_listar_tipos_transaccion_empresa
      const fallback = await supabase.rpc('sp_listar_tipos_transaccion_empresa', {
        p_token: token
      })
      if (fallback.error) {
        throw new Error(error.message || 'Error al listar los tipos de transacción para cuentas empresa.')
      }
      return fallback.data || []
    }

    return data || []
  },

  registrarMovimientoCuenta: async (token, movimiento) => {
    const idCuenta = Number(movimiento.id_cuenta_empresa)
    const idTipo = Number(movimiento.id_tipo_transaccion)

    if (!idCuenta || isNaN(idCuenta)) {
      throw new Error('ID de cuenta empresa inválido o no especificado.')
    }

    if (!idTipo || isNaN(idTipo)) {
      throw new Error('El tipo de transacción es inválido o no fue seleccionado.')
    }

    const { data, error } = await supabase.rpc('sp_registrar_movimiento_cuenta_empresa', {
      p_token: token,
      p_id_cuenta_empresa: idCuenta,
      p_id_tipo_transaccion: idTipo,
      p_monto: Number(movimiento.monto),
      p_nro_operacion: movimiento.nro_operacion ? String(movimiento.nro_operacion).trim() : null,
      p_observacion: movimiento.observacion ? String(movimiento.observacion).trim() : null
    })

    if (error) {
      throw new Error(error.message || 'Error al registrar el movimiento en la cuenta empresa.')
    }

    return data
  },

  listarMovimientosCuenta: async (token, id_cuenta_empresa, fecha = null) => {
    const { data, error } = await supabase.rpc('sp_listar_movimientos_cuenta_empresa', {
      p_token: token,
      p_id_cuenta_empresa: id_cuenta_empresa,
      p_fecha: fecha || null
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los movimientos de la cuenta empresa.')
    }

    return data || []
  },

  anularMovimientoCuenta: async (token, id_transaccion_cuenta, motivo) => {
    const { data, error } = await supabase.rpc('sp_anular_movimiento_cuenta_empresa', {
      p_token: token,
      p_id_transaccion_cuenta: id_transaccion_cuenta,
      p_motivo: motivo ? String(motivo).trim() : null
    })

    if (error) {
      throw new Error(error.message || 'Error al anular el movimiento de la cuenta empresa.')
    }

    return data
  }
}

