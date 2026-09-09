import { supabase } from './supabase'

export const bancoService = {
  // Aquí irán nuestras funciones
  listarBancos: async (token) => {
    // Usamos rpc() para ejecutar el procedimiento almacenado y pasarle el token
    const { data, error } = await supabase.rpc('sp_listar_bancos', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los bancos.')
    }

    return data || []
  },

  listarBancosActivos: async (token) => {
    // Usamos rpc() para ejecutar el procedimiento almacenado y pasarle el token
    // este procedimeinto se usa en el modulo remesas, solo lista bancos activos
    const { data, error } = await supabase.rpc('sp_listar_bancos_activos', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los bancos.')
    }

    return data || []
  },

  guardarBanco: async (token, banco) => {
    const { data, error } = await supabase.rpc('sp_guardar_banco', {
      p_token: token,
      p_id_banco: banco.id_banco || null, //si es null se inserta uno nuevo
      p_nombre: banco.nombre,
      p_abreviatura: banco.abreviatura,
      p_activo: banco.activo !== false,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar el banco.')
    }

    return data || []
  },
}
