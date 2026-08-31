import { supabase } from './supabase'

export const agenteBancarioService = {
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
      p_id_sucursal: agente.id_sucursal || null,
      p_id_banco: agente.id_banco,
      p_numero_cuenta: agente.numero_cuenta,
      p_activo: agente.activo !== false,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar el agente.')
    }
    return data
  },
}
