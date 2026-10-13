import { supabase } from './supabase'

export const branchService = {
  /** Obtiene todas las sucursales (activas e inactivas) de la empresa para módulos CRUD */
  listarSucursales: async (token) => {
    const { data, error } = await supabase.rpc('fn_listar_sucursales_crud', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las sucursales.')
    }

    return data || []
  },

  /** Obtiene las sucursales activas de la empresa excluyendo la sucursal especificada o la de la sesión */
  listarSucursalesActivas: async (token, idSucursalExcluir = null) => {
    const { data, error } = await supabase.rpc('fn_listar_sucursales_activas', {
      p_token: token,
      p_id_sucursal_excluir: idSucursalExcluir ? parseInt(idSucursalExcluir, 10) : null,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las sucursales activas.')
    }

    return data || []
  },

  /** Guarda o edita una sucursal en la base de datos */
  guardarSucursal: async (token, branch) => {
    const { data, error } = await supabase.rpc('sp_guardar_sucursal', {
      p_token: token,
      p_id_sucursal: branch.id_sucursal || null,
      p_codigo: branch.codigo,
      p_nombre: branch.nombre,
      p_direccion: branch.direccion || null,
      p_telefono: branch.telefono || null,
      p_activo: branch.activo !== false,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la sucursal.')
    }

    return data
  },

  /** Desactiva una sucursal */
  desactivarSucursal: async (token, idSucursal) => {
    const { error } = await supabase.rpc('sp_desactivar_sucursal', {
      p_token: token,
      p_id_sucursal: idSucursal,
    })

    if (error) {
      throw new Error(error.message || 'Error al desactivar la sucursal.')
    }

    return true
  },
}
