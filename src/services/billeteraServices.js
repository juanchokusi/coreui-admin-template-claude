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
      p_logo_url: billetera.logo_url || null,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la billetera.')
    }

    return data || []
  },

  uploadBilleteraLogo: async (file, nombre) => {
    try {
      const fileExt = file.name ? file.name.split('.').pop() : 'png'
      const cleanName = (nombre || 'billetera').toLowerCase().replace(/[^a-z0-9]/g, '_')
      const filePath = `logo_${cleanName}_${Date.now()}.${fileExt}`

      // Intentar primero en bucket dedicado 'logos_billeteras'
      let bucket = 'logos_billeteras'
      let { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(filePath, file, { cacheControl: '3600', upsert: true })

      if (uploadError) {
        // Fallback a logos_ticket si logos_billeteras aún no está aprovisionado en Storage
        console.warn(`Aviso en bucket ${bucket}: ${uploadError.message}. Intentando fallback en logos_ticket...`)
        bucket = 'logos_ticket'
        const resFallback = await supabase.storage
          .from(bucket)
          .upload(filePath, file, { cacheControl: '3600', upsert: true })
        if (resFallback.error) {
          throw new Error(`Error al subir imagen a Supabase Storage: ${resFallback.error.message}`)
        }
      }

      const { data } = supabase.storage
        .from(bucket)
        .getPublicUrl(filePath)

      return data.publicUrl
    } catch (error) {
      console.error('Error al subir logo de billetera:', error)
      throw error
    }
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
