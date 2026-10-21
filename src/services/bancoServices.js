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
    // este procedimiento se usa en el modulo remesas, solo lista bancos activos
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
      p_id_banco: banco.id_banco || null, // si es null se inserta uno nuevo
      p_nombre: banco.nombre,
      p_abreviatura: banco.abreviatura,
      p_activo: banco.activo !== false,
      p_logo_url: banco.logo_url || null,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar el banco.')
    }

    return data || []
  },

  uploadBancoLogo: async (file, nombre) => {
    try {
      const fileExt = file.name ? file.name.split('.').pop() : 'png'
      const cleanName = (nombre || 'banco').toLowerCase().replace(/[^a-z0-9]/g, '_')
      const filePath = `logo_banco_${cleanName}_${Date.now()}.${fileExt}`

      // Intentar primero en bucket dedicado 'logos_bancos'
      let bucket = 'logos_bancos'
      let { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(filePath, file, { cacheControl: '3600', upsert: true })

      if (uploadError) {
        // Fallback a logos_ticket si logos_bancos aún no está aprovisionado en Storage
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
      console.error('Error al subir logo de banco:', error)
      throw error
    }
  },
}
