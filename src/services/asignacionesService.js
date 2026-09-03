import { supabase } from './supabase'

export const asignacionesService = {
  // --------------------------------------------------------------------------
  // AGENTES A SUCURSAL
  // --------------------------------------------------------------------------
  listarAsignacionesAgentesSucursal: async (token, idSucursal) => {
    const { data, error } = await supabase.rpc('sp_listar_asignaciones_agentes_sucursal', {
      p_token: token,
      p_id_sucursal: idSucursal,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los agentes asignados a la sucursal.')
    }
    return data || []
  },

  guardarAsignacionesAgentesSucursal: async (token, idSucursal, agentes) => {
    const { data, error } = await supabase.rpc('sp_guardar_asignaciones_agentes_sucursal', {
      p_token: token,
      p_id_sucursal: idSucursal,
      p_agentes: agentes, // array of objects { id_agente: '...' }
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar las asignaciones de agentes.')
    }
    return data
  },

  // --------------------------------------------------------------------------
  // CUENTAS A EMPLEADO
  // --------------------------------------------------------------------------
  listarAsignacionesCuentasEmpleado: async (token, idEmpleado) => {
    const { data, error } = await supabase.rpc('sp_listar_asignaciones_cuentas_empleado', {
      p_token: token,
      p_id_empleado_destino: idEmpleado,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las cuentas asignadas al empleado.')
    }
    return data || []
  },

  guardarAsignacionesCuentasEmpleado: async (token, idEmpleado, idCuentaEmpresa) => {
    const { data, error } = await supabase.rpc('sp_guardar_asignaciones_cuentas_empleado', {
      p_token: token,
      p_id_empleado_destino: idEmpleado,
      p_id_cuenta_empresa: idCuentaEmpresa || null, // UUID o null para quitar asignación
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la asignación de cuenta.')
    }
    return data
  },
}
