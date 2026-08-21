import { supabase } from './supabase'

export const storageService = {
  /**
   * Sube un archivo (Blob o File) al bucket 'avatars' de Supabase Storage.
   * @param {Blob|File} file - El archivo de imagen (redimensionado).
   * @returns {Promise<string>} La URL pública del archivo subido.
   */
  uploadAvatar: async (file) => {
    // Generar un nombre de archivo único
    const fileExt = file.type === 'image/jpeg' ? 'jpg' : 'png'
    const fileName = `avatar_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`
    const filePath = `${fileName}`

    // Subir el archivo al bucket 'avatars'
    const { data, error } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      })

    if (error) {
      throw new Error(error.message || 'Error al subir la imagen al almacenamiento.')
    }

    // Obtener la URL pública del archivo subido
    const { data: publicUrlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath)

    if (!publicUrlData || !publicUrlData.publicUrl) {
      throw new Error('No se pudo generar la URL pública de la imagen.')
    }

    return publicUrlData.publicUrl
  }
}
