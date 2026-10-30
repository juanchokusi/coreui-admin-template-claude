import { supabase } from './supabase'

export const comprobantesService = {
  /**
   * Obtiene la lista de tipos de comprobante de la empresa de la sesión activa (RN-LOG-02)
   */
  listarTiposComprobante: async (token, idEmpresa = null) => {
    try {
      if (!token) {
        throw new Error('Sesión no válida. Inicie sesión nuevamente.')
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
   * Registra o actualiza un tipo de comprobante (RN-FAC-03, RN-FAC-17)
   */
  guardarTipoComprobante: async (token, tipoData) => {
    try {
      if (!token) {
        throw new Error('Sesión no válida. Inicie sesión nuevamente.')
      }

      const codigoSunat = String(tipoData.codigo_sunat || '00').trim()
      const esFiscalEfectivo = ['01', '03', '07', '08'].includes(codigoSunat)
        ? true
        : Boolean(tipoData.es_fiscal)

      let { data, error } = await supabase.rpc('sp_guardar_tipo_comprobante', {
        p_token: token,
        p_id_tipo_comprobante: tipoData.id_tipo_comprobante
          ? Number(tipoData.id_tipo_comprobante)
          : null,
        p_id_empresa: Number(tipoData.id_empresa),
        p_nombre: tipoData.nombre,
        p_es_fiscal: esFiscalEfectivo,
        p_genera_correlativo: Boolean(tipoData.genera_correlativo),
        p_activo: tipoData.activo !== false,
        p_codigo_sunat: codigoSunat,
      })

      // Fallback de compatibilidad mientras se despliega la firma nueva en Supabase
      if (
        error &&
        (error.code === 'PGRST202' ||
          error.message?.includes('p_codigo_sunat') ||
          error.message?.includes('schema cache'))
      ) {
        const fallback = await supabase.rpc('sp_guardar_tipo_comprobante', {
          p_token: token,
          p_id_tipo_comprobante: tipoData.id_tipo_comprobante
            ? Number(tipoData.id_tipo_comprobante)
            : null,
          p_id_empresa: Number(tipoData.id_empresa),
          p_nombre: tipoData.nombre,
          p_es_fiscal: esFiscalEfectivo,
          p_genera_correlativo: Boolean(tipoData.genera_correlativo),
          p_activo: tipoData.activo !== false,
        })
        if (!fallback.error) {
          data = fallback.data
          error = null
        }
      }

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
   * Activa o desactiva lógicamente un tipo de comprobante (RN-FAC-17)
   */
  cambiarEstadoTipoComprobante: async (token, idTipoComprobante, activo) => {
    try {
      if (!token) {
        throw new Error('Sesión no válida. Inicie sesión nuevamente.')
      }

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
   * Obtiene la lista de numeraciones y series para un tipo de comprobante (RN-LOG-02, RN-FAC-16)
   */
  listarNumeraciones: async (token, idTipoComprobante, idSucursal = null) => {
    try {
      if (!token) {
        throw new Error('Sesión no válida. Inicie sesión nuevamente.')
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
   * Guarda o edita una numeración/serie para una sucursal y tipo de comprobante (RN-FAC-17, RN-FAC-18)
   */
  guardarNumeracion: async (token, numeracionData) => {
    try {
      if (!token) {
        throw new Error('Sesión no válida. Inicie sesión nuevamente.')
      }

      let { data, error } = await supabase.rpc('sp_guardar_numeracion_comprobante', {
        p_token: token,
        p_id_numeracion: numeracionData.id_numeracion ? Number(numeracionData.id_numeracion) : null,
        p_id_empresa: Number(numeracionData.id_empresa),
        p_id_sucursal: Number(numeracionData.id_sucursal),
        p_id_tipo_comprobante: Number(numeracionData.id_tipo_comprobante),
        p_serie: numeracionData.serie,
        p_correlativo_actual: Number(numeracionData.correlativo_actual || 0),
        p_es_contingencia: Boolean(numeracionData.es_contingencia),
        p_activo: numeracionData.activo !== false,
      })

      // Fallback de compatibilidad mientras se despliega la firma nueva en Supabase
      if (
        error &&
        (error.code === 'PGRST202' ||
          error.message?.includes('p_es_contingencia') ||
          error.message?.includes('schema cache'))
      ) {
        const fallback = await supabase.rpc('sp_guardar_numeracion_comprobante', {
          p_token: token,
          p_id_numeracion: numeracionData.id_numeracion
            ? Number(numeracionData.id_numeracion)
            : null,
          p_id_empresa: Number(numeracionData.id_empresa),
          p_id_sucursal: Number(numeracionData.id_sucursal),
          p_id_tipo_comprobante: Number(numeracionData.id_tipo_comprobante),
          p_serie: numeracionData.serie,
          p_correlativo_actual: Number(numeracionData.correlativo_actual || 0),
        })
        if (!fallback.error) {
          data = fallback.data
          error = null
        }
      }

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
   * Elimina una serie si no tiene comprobantes emitidos (RN-FAC-17)
   */
  eliminarNumeracion: async (token, idNumeracion) => {
    try {
      if (!token) {
        throw new Error('Sesión no válida. Inicie sesión nuevamente.')
      }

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
