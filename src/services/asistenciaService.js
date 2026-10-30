import { supabase } from './supabase'

/**
 * Resuelve el token de sesión activa desde el argumento o desde el almacenamiento local.
 * @param {string|null} tokenArg
 * @returns {string}
 */
const resolverTokenSesion = (tokenArg) => {
  const token =
    tokenArg ||
    sessionStorage.getItem('session_token') ||
    localStorage.getItem('token')
  if (!token) {
    throw new Error('Sesión no válida o expirada. Inicie sesión nuevamente.')
  }
  return token
}

/**
 * Servicio de Asistencia y Recursos Humanos (MOD-17).
 * Gestiona marcaciones de jornada, estados del día, bitácora de asistencia,
 * gestión de permisos, vacaciones y calendario de feriados.
 * Cumple con RN-RH-01 a RN-RH-09.
 */
export const asistenciaService = {
  /**
   * Obtiene el estado actual de la jornada de hoy del usuario en sesión.
   * Devuelve estado ('SIN_ENTRADA', 'TRABAJANDO', 'EN_REFRIGERIO', 'JORNADA_FINALIZADA'),
   * horas de cada marca y permisos para cada acción.
   *
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  obtenerEstadoHoy: async (token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('fn_obtener_estado_asistencia_hoy', {
        p_token: tokenEfectivo,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.obtenerEstadoHoy:', err)
      throw new Error(err.message || 'No se pudo obtener el estado de asistencia actual.')
    }
  },

  /**
   * Registra una marcación de asistencia desde la app ('ENTRADA', 'INICIO_REFRIGERIO', 'FIN_REFRIGERIO', 'SALIDA').
   * Cumple con la secuencia RN-RH-03 y RN-RH-04.
   *
   * @param {string} tipo - 'ENTRADA' | 'INICIO_REFRIGERIO' | 'FIN_REFRIGERIO' | 'SALIDA'
   * @param {string|null} observacion
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  marcarAsistencia: async (tipo, observacion = null, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_marcar_asistencia_app', {
        p_token: tokenEfectivo,
        p_tipo: tipo,
        p_observacion: observacion || null,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.marcarAsistencia:', err)
      throw new Error(err.message || `Error al registrar la marcación de ${tipo}.`)
    }
  },

  /**
   * Verifica si el operador tiene ENTRADA hoy para emitir advertencia visible en Caja (RN-RH-06).
   *
   * @param {string|null} token
   * @returns {Promise<Object>} { tiene_entrada, jornada_finalizada, hora_entrada, hora_salida }
   */
  verificarAsistenciaCaja: async (token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('fn_verificar_asistencia_caja', {
        p_token: tokenEfectivo,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.verificarAsistenciaCaja:', err)
      return { tiene_entrada: true, error: err.message } // En caso de fallo de red, no bloquear
    }
  },

  /**
   * Obtiene la bitácora de asistencia mensual del colaborador.
   *
   * @param {number} anio
   * @param {number} mes (1 a 12)
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarMisMarcacionesMes: async (anio, mes, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_mis_marcaciones_mes', {
        p_token: tokenEfectivo,
        p_anio: Number(anio),
        p_mes: Number(mes),
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en asistenciaService.listarMisMarcacionesMes:', err)
      throw new Error(err.message || 'No se pudo cargar el historial de marcaciones del mes.')
    }
  },

  /**
   * Lista en tiempo real el estado de asistencia de los colaboradores de la sucursal o empresa para una fecha (RN-RH-07).
   *
   * @param {number|string|null} idSucursal - Opcional para ADMIN/SUPERVISOR (null = todas)
   * @param {string|null} fecha - Formato 'YYYY-MM-DD' (por defecto CURRENT_DATE)
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarAsistenciaSucursalDia: async (idSucursal = null, fecha = null, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_asistencia_sucursal_dia', {
        p_token: tokenEfectivo,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
        p_fecha: fecha || null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en asistenciaService.listarAsistenciaSucursalDia:', err)
      throw new Error(err.message || 'No se pudo cargar la consola de asistencia.')
    }
  },

  /**
   * Registra una marcación manual excepcional a nombre de un colaborador con auditoría inmutable (RN-RH-07).
   *
   * @param {Object} datos
   * @param {number|string} datos.idEmpleado
   * @param {number|string} datos.idSucursal
   * @param {string} datos.tipo - 'ENTRADA' | 'INICIO_REFRIGERIO' | 'FIN_REFRIGERIO' | 'SALIDA'
   * @param {string} datos.fechaHora - Formato ISO o 'YYYY-MM-DDTHH:mm:ss'
   * @param {string} datos.motivo - Justificación obligatoria
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  registrarMarcacionManual: async (datos, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_registrar_marcacion_manual', {
        p_token: tokenEfectivo,
        p_id_empleado: Number(datos.idEmpleado),
        p_id_sucursal: Number(datos.idSucursal),
        p_tipo: datos.tipo,
        p_fecha_hora: datos.fechaHora,
        p_motivo: datos.motivo,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.registrarMarcacionManual:', err)
      throw new Error(err.message || 'Error al registrar la marcación manual.')
    }
  },

  /**
   * Registra una solicitud de permiso o vacaciones por el colaborador autenticado (RN-RH-08).
   *
   * @param {Object} datos
   * @param {string} datos.tipo - 'VACACIONES' | 'ENFERMEDAD' | 'PERSONAL' | 'OTRO'
   * @param {string} datos.fechaInicio - 'YYYY-MM-DD'
   * @param {string} datos.fechaFin - 'YYYY-MM-DD'
   * @param {string} datos.motivo
   * @param {boolean} datos.conGoce
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  solicitarPermiso: async (datos, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_solicitar_permiso', {
        p_token: tokenEfectivo,
        p_tipo: datos.tipo,
        p_fecha_inicio: datos.fechaInicio,
        p_fecha_fin: datos.fechaFin,
        p_motivo: datos.motivo,
        p_con_goce: datos.conGoce !== undefined ? datos.conGoce : true,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.solicitarPermiso:', err)
      throw new Error(err.message || 'Error al enviar la solicitud de permiso.')
    }
  },

  /**
   * Lista las solicitudes de permiso del colaborador autenticado.
   *
   * @param {number|null} anio
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarMisPermisos: async (anio = null, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_mis_permisos', {
        p_token: tokenEfectivo,
        p_anio: anio ? Number(anio) : null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en asistenciaService.listarMisPermisos:', err)
      throw new Error(err.message || 'No se pudo listar sus permisos.')
    }
  },

  /**
   * Lista las solicitudes de permiso de toda la empresa para supervisión (RN-RH-08).
   *
   * @param {Object} filtros
   * @param {string|null} filtros.estado - 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | null
   * @param {number|null} filtros.anio
   * @param {number|null} filtros.idSucursal
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarPermisosEmpresa: async (filtros = {}, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_permisos_empresa', {
        p_token: tokenEfectivo,
        p_estado: filtros.estado || null,
        p_anio: filtros.anio ? Number(filtros.anio) : null,
        p_id_sucursal: filtros.idSucursal ? Number(filtros.idSucursal) : null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en asistenciaService.listarPermisosEmpresa:', err)
      throw new Error(err.message || 'No se pudo listar las solicitudes de la empresa.')
    }
  },

  /**
   * Resuelve una solicitud de permiso (Aprobar / Rechazar) con distinción Con/Sin Goce (RN-RH-08, RN-RH-09).
   *
   * @param {Object} datos
   * @param {number|string} datos.idPermiso
   * @param {string} datos.nuevoEstado - 'APROBADO' | 'RECHAZADO'
   * @param {boolean} datos.conGoce
   * @param {string|null} datos.observacion
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  evaluarPermiso: async (datos, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_evaluar_permiso', {
        p_token: tokenEfectivo,
        p_id_permiso: Number(datos.idPermiso),
        p_nuevo_estado: datos.nuevoEstado,
        p_con_goce: Boolean(datos.conGoce),
        p_observacion: datos.observacion || null,
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.evaluarPermiso:', err)
      throw new Error(err.message || 'Error al evaluar la solicitud de permiso.')
    }
  },

  /**
   * Lista los feriados y días no laborables del año.
   *
   * @param {number|null} anio
   * @param {string|null} token
   * @returns {Promise<Array>}
   */
  listarDiasNoLaborados: async (anio = null, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_listar_dias_no_laborados', {
        p_token: tokenEfectivo,
        p_anio: anio ? Number(anio) : null,
      })

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error en asistenciaService.listarDiasNoLaborados:', err)
      throw new Error(err.message || 'No se pudo listar el calendario de feriados.')
    }
  },

  /**
   * Registra un feriado o día no laborable corporativo o nacional.
   *
   * @param {Object} datos
   * @param {string} datos.fecha - 'YYYY-MM-DD'
   * @param {string} datos.motivo
   * @param {boolean} datos.esNacional
   * @param {string|null} token
   * @returns {Promise<Object>}
   */
  guardarDiaNoLaborado: async (datos, token = null) => {
    try {
      const tokenEfectivo = resolverTokenSesion(token)
      const { data, error } = await supabase.rpc('sp_guardar_dia_no_laborado', {
        p_token: tokenEfectivo,
        p_fecha: datos.fecha,
        p_motivo: datos.motivo,
        p_nacional: Boolean(datos.esNacional),
      })

      if (error) throw error
      return data
    } catch (err) {
      console.error('Error en asistenciaService.guardarDiaNoLaborado:', err)
      throw new Error(err.message || 'Error al registrar día no laborable.')
    }
  },
}
