import { supabase } from './supabase'

export const companyService = {
  /** Obtiene todas las empresas registradas */
  listarEmpresas: async (token) => {
    const { data, error } = await supabase.rpc('fn_listar_empresas_crud', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las empresas.')
    }

    return data || []
  },

  /** Guarda o edita una empresa en la base de datos */
  guardarEmpresa: async (token, company) => {
    const { data, error } = await supabase.rpc('sp_guardar_empresa', {
      p_token: token,
      p_id_empresa: company.id_empresa || null,
      p_razon_social: company.razon_social,
      p_ruc: company.ruc,
      p_direccion: company.direccion || null,
      p_telefono: company.telefono || null,
      p_email: company.email || null,
      p_activo: company.activo !== false,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la empresa.')
    }

    return data
  },

  /** Desactiva una empresa mediante eliminación lógica */
  desactivarEmpresa: async (token, idEmpresa) => {
    const { error } = await supabase.rpc('sp_desactivar_empresa', {
      p_token: token,
      p_id_empresa: idEmpresa,
    })

    if (error) {
      throw new Error(error.message || 'Error al desactivar la empresa.')
    }

    return true
  },

  /** Obtiene todas las cuentas de empresa registradas */
  listarCuentasEmpresa: async (token) => {
    const { data, error } = await supabase.rpc('sp_listar_cuentas_empresa', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las cuentas de empresa.')
    }

    return data || []
  },
}
