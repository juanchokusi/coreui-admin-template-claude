import { supabase } from './supabase'

export const comprobantesService = {
  /**
   * Obtiene la lista de tipos de comprobante filtrado por empresa
   */
  listarTiposComprobante: async (token, idEmpresa = null) => {
    try {
      if (!token) {
        let query = supabase.from('tipo_comprobante').select('*').order('id_tipo_comprobante', { ascending: true })
        if (idEmpresa) query = query.eq('id_empresa', idEmpresa)
        const { data, error } = await query
        if (error) throw error
        return data || []
      }

      const { data, error } = await supabase.rpc('sp_listar_tipos_comprobante', {
        p_token: token,
        p_id_empresa: idEmpresa ? Number(idEmpresa) : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al listar tipos de comprobante.')
      }

      return data?.datos || []
    } catch (err) {
      console.error('Error en listarTiposComprobante:', err)
      throw new Error(err.message || 'Error al obtener tipos de comprobante.')
    }
  },

  /**
   * Registra o actualiza un tipo de comprobante
   */
  guardarTipoComprobante: async (token, tipoData) => {
    try {
      const { data, error } = await supabase.rpc('sp_guardar_tipo_comprobante', {
        p_token: token,
        p_id_tipo_comprobante: tipoData.id_tipo_comprobante ? Number(tipoData.id_tipo_comprobante) : null,
        p_id_empresa: Number(tipoData.id_empresa),
        p_nombre: tipoData.nombre,
        p_es_fiscal: Boolean(tipoData.es_fiscal),
        p_genera_correlativo: Boolean(tipoData.genera_correlativo),
        p_activo: tipoData.activo !== false,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al guardar el tipo de comprobante.')
      }

      return data
    } catch (err) {
      console.error('Error en guardarTipoComprobante:', err)
      throw new Error(err.message || 'Error al procesar el tipo de comprobante.')
    }
  },

  /**
   * Activa o desactiva lógicamente un tipo de comprobante
   */
  cambiarEstadoTipoComprobante: async (token, idTipoComprobante, activo) => {
    try {
      const { data, error } = await supabase.rpc('sp_cambiar_estado_tipo_comprobante', {
        p_token: token,
        p_id_tipo_comprobante: Number(idTipoComprobante),
        p_activo: Boolean(activo),
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al cambiar estado del tipo de comprobante.')
      }

      return data
    } catch (err) {
      console.error('Error en cambiarEstadoTipoComprobante:', err)
      throw new Error(err.message || 'Error al cambiar estado.')
    }
  },

  /**
   * Obtiene la lista de numeraciones y series para un tipo de comprobante
   */
  listarNumeraciones: async (token, idTipoComprobante, idSucursal = null) => {
    try {
      if (!token) {
        let query = supabase
          .from('numeracion_comprobantes')
          .select('*, sucursales(nombre, codigo)')
          .eq('id_tipo_comprobante', idTipoComprobante)
        if (idSucursal) query = query.eq('id_sucursal', idSucursal)
        const { data, error } = await query
        if (error) throw error
        return (data || []).map((row) => ({
          ...row,
          sucursal_nombre: row.sucursales?.nombre || '',
          sucursal_codigo: row.sucursales?.codigo || '',
        }))
      }

      const { data, error } = await supabase.rpc('sp_listar_numeracion_comprobantes', {
        p_token: token,
        p_id_tipo_comprobante: Number(idTipoComprobante),
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al listar numeraciones.')
      }

      return data?.datos || []
    } catch (err) {
      console.error('Error en listarNumeraciones:', err)
      throw new Error(err.message || 'Error al obtener series y numeraciones.')
    }
  },

  /**
   * Guarda o edita una numeración/serie para una sucursal y tipo de comprobante
   */
  guardarNumeracion: async (token, numeracionData) => {
    try {
      const { data, error } = await supabase.rpc('sp_guardar_numeracion_comprobante', {
        p_token: token,
        p_id_numeracion: numeracionData.id_numeracion ? Number(numeracionData.id_numeracion) : null,
        p_id_empresa: Number(numeracionData.id_empresa),
        p_id_sucursal: Number(numeracionData.id_sucursal),
        p_id_tipo_comprobante: Number(numeracionData.id_tipo_comprobante),
        p_serie: numeracionData.serie,
        p_correlativo_actual: Number(numeracionData.correlativo_actual || 0),
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al guardar la numeración.')
      }

      return data
    } catch (err) {
      console.error('Error en guardarNumeracion:', err)
      throw new Error(err.message || 'Error al guardar la numeración.')
    }
  },

  /**
   * Elimina una serie si no tiene comprobantes emitidos
   */
  eliminarNumeracion: async (token, idNumeracion) => {
    try {
      const { data, error } = await supabase.rpc('sp_eliminar_numeracion_comprobante', {
        p_token: token,
        p_id_numeracion: Number(idNumeracion),
      })

      if (error) throw error
      if (data && data.exito === false) {
        throw new Error(data.mensaje || 'Error al eliminar la serie.')
      }

      return true
    } catch (err) {
      console.error('Error en eliminarNumeracion:', err)
      throw new Error(err.message || 'Error al eliminar la serie.')
    }
  },
}
