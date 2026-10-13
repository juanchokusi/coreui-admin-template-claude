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
  }
}
