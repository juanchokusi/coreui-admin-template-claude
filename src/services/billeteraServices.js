import { supabase } from './supabase'

export const billeteraService = {
  // Aquí irán nuestras funciones
  listarBilleteras: async (token) => {
    // Usamos rpc() para ejecutar el procedimiento almacenado y pasarle el token
    const { data, error } = await supabase.rpc('sp_listar_billeteras', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las billeteras.')
    }

    return data || []
  },

  listarBilleterasActivas: async (token) => {
    // Usamos rpc() para ejecutar el procedimiento almacenado y pasarle el token
    const { data, error } = await supabase.rpc('sp_listar_billeteras_activas', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las billeteras.')
    }

    return data || []
  },

  guardarBilletera: async (token, billetera) => {
    const { data, error } = await supabase.rpc('sp_guardar_billetera', {
      p_token: token,
      p_id_billetera: billetera.id_billetera || null, //si es null se inserta uno nuevo
      p_nombre: billetera.nombre,
      p_activo: billetera.activo !== false,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la billetera.')
    }

    return data || []
  },

  verificarTelefonoBilletera: async (numeroTelefono, idCliente = null) => {
    try {
      const { data, error } = await supabase.rpc('sp_verificar_telefono_billetera', {
        p_numero_telefono: numeroTelefono,
        p_id_cliente: idCliente,
      })
      if (error) {
        console.error('Error al verificar teléfono:', error)
        return { existe: false, mensaje: error.message }
      }
      return data || { existe: false, mensaje: 'Error desconocido' }
    } catch (err) {
      console.error('Error en verificarTelefonoBilletera:', err)
      return { existe: false, mensaje: err.message }
    }
  },
}
