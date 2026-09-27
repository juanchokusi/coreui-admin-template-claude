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
    const { data, error } = await supabase.storage.from('avatars').upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })

    if (error) {
      throw new Error(error.message || 'Error al subir la imagen al almacenamiento.')
    }

    // Obtener la URL pública del archivo subido
    const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(filePath)

    if (!publicUrlData || !publicUrlData.publicUrl) {
      throw new Error('No se pudo generar la URL pública de la imagen.')
    }

    return publicUrlData.publicUrl
  },

  /**
   * Sube un archivo de voucher (imagen o PDF) al bucket 'vouchers' de Supabase Storage.
   * @param {File} file - El archivo del voucher.
   * @returns {Promise<string>} La URL pública del archivo subido.
   */
  uploadVoucher: async (file) => {
    // Generar un nombre de archivo único conservando la extensión original
    const fileExt = file.name.split('.').pop()
    const fileName = `voucher_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`
    const filePath = `${fileName}`

    // Subir el archivo al bucket 'vouchers'
    const { data, error } = await supabase.storage.from('vouchers').upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    })

    if (error) {
      throw new Error(error.message || 'Error al subir el voucher al almacenamiento.')
    }

    // Obtener la URL pública del archivo subido
    const { data: publicUrlData } = supabase.storage.from('vouchers').getPublicUrl(filePath)

    if (!publicUrlData || !publicUrlData.publicUrl) {
      throw new Error('No se pudo generar la URL pública del voucher.')
    }

    return publicUrlData.publicUrl
  },
}
