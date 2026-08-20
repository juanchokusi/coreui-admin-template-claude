import { supabase } from './supabase'

export const menuService = {
  /**
   * Obtiene todas las opciones de menú (para la tabla de administración)
   */
  getTodasLasOpciones: async (token) => {
    const { data, error } = await supabase.rpc('fn_listar_todas_opciones_menu', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al obtener las opciones de menú.')
    }

    return data || []
  },

  /**
   * Guarda o edita una opción de menú y sincroniza sus roles
   */
  guardarOpcion: async (token, menuData) => {
    const { data, error } = await supabase.rpc('sp_guardar_opcion_menu', {
      p_token: token,
      p_id_opcion: menuData.id_opcion || null, // NULL para nuevos, UUID para editar
      p_codigo: menuData.codigo,
      p_nombre: menuData.nombre,
      p_ruta: menuData.ruta || '',
      p_icono: menuData.icono || 'Puzzle',
      p_orden: parseInt(menuData.orden, 10) || 0,
      p_activo: menuData.activo !== false,
      p_id_padre: menuData.id_padre || null,
      p_roles: menuData.roles || [], // Array de strings ['ADMIN', 'SUPERVISOR', 'OPERADOR']
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la opción de menú.')
    }

    return data
  },

  /**
   * Elimina una opción de menú
   */
  eliminarOpcion: async (token, idOpcion) => {
    // COMPLETA AQUÍ: Invoca la función RPC 'sp_eliminar_opcion_menu' enviando p_token y p_id_opcion
    const { data, error } = await supabase.rpc('sp_eliminar_opcion_menu', {
      p_token: token,
      p_id_opcion: idOpcion,
    })

    if (error) {
      throw new Error(error.message || 'Error al eliminar la opción de menú.')
    }

    return data
  },
}
