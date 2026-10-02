import { supabase } from './supabase'

export const themeService = {
  /**
   * Obtiene el tema asignado a una sucursal específica.
   * @param {number} sucursalId - ID de la sucursal
   * @returns {Promise<string|null>} - Slug del tema o null si no hay ninguno asignado
   */
  getSucursalTheme: async (sucursalId) => {
    if (!sucursalId) return null;
    
    try {
      const { data, error } = await supabase
        .from('sucursal_thema')
        .select('theme_slug')
        .eq('sucursal_id', sucursalId)
        .single();
        
      if (error) {
        if (error.code !== 'PGRST116') { // PGRST116 is "JSON object requested, multiple (or no) rows returned"
          console.error('Error al obtener tema de sucursal:', error);
        }
        return null;
      }
      
      return data?.theme_slug || null;
    } catch (error) {
      console.error('Error inesperado al obtener tema:', error);
      return null;
    }
  },

  /**
   * Guarda o actualiza el tema para una sucursal usando RPC
   */
  setSucursalTheme: async (token, sucursalId, themeSlug) => {
    try {
      const { error } = await supabase.rpc('sp_asignar_tema_sucursal', {
        p_token: token,
        p_id_sucursal: sucursalId,
        p_theme_slug: themeSlug
      });
        
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error al guardar tema de sucursal:', error);
      throw new Error('Error al asignar el tema.');
    }
  }
}
