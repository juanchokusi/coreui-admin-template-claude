import { supabase } from './supabase'

/**
 * Helper seguro para parsear respuestas de Supabase RPC cuando vienen serializadas en string.
 */
const safeJsonParse = (data) => {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch (e) {
      console.warn('Error parseando JSON de Supabase RPC:', e)
      return data
    }
  }
  return data
}

export const auditoriaService = {
  /**
   * Pestaña 1: Bitácora de anulaciones consolidadas (Remesas, Caja, Agente, Comprobantes, Cuentas).
   */
  obtenerAnulacionesConsolidadas: async (token, filtros = {}) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_auditoria_anulaciones_consolidadas', {
      p_token: token,
      p_filtros: filtros,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Pestaña 2: Monitor maestro y trazabilidad de códigos PIN de autorización (MOD-19).
   */
  obtenerAuditoriaPins: async (token, filtros = {}) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_auditoria_listar_pins', {
      p_token: token,
      p_filtros: filtros,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Pestaña 3: Bitácora de eventos de seguridad y sesiones (Cierres forzosos, bloqueos, reingresos).
   */
  obtenerAuditoriaSesiones: async (token, filtros = {}) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_auditoria_sesiones_seguridad', {
      p_token: token,
      p_filtros: filtros,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Exportación CSV con codificación UTF-8 con BOM (\uFEFF) para compatibilidad con Excel.
   */
  exportarAnulacionesCSV: (registros = [], nombreArchivo = 'anulaciones_auditoria.csv') => {
    if (!registros || registros.length === 0) return false

    const headers = [
      'Módulo',
      'Tipo Operación',
      'Código Operación',
      'Fecha Operación',
      'Fecha Anulación',
      'Sucursal',
      'Moneda',
      'Monto',
      'Responsable',
      'Motivo Anulación',
    ]

    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '""'
      const str = String(val).replace(/"/g, '""').replace(/\n/g, ' ')
      return `"${str}"`
    }

    const rows = registros.map((r) => [
      escapeCSV(r.modulo),
      escapeCSV(r.tipo_operacion),
      escapeCSV(r.codigo_operacion),
      escapeCSV(r.fecha_operacion ? new Date(r.fecha_operacion).toLocaleString() : ''),
      escapeCSV(r.fecha_anulacion ? new Date(r.fecha_anulacion).toLocaleString() : ''),
      escapeCSV(r.sucursal_nombre),
      escapeCSV(r.moneda),
      escapeCSV(Number(r.monto || 0).toFixed(2)),
      escapeCSV(r.responsable_nombre),
      escapeCSV(r.motivo_anulacion),
    ])

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', nombreArchivo)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    return true
  },

  /**
   * Exportación CSV de PINs con cabecera BOM.
   */
  exportarPinsCSV: (registros = [], nombreArchivo = 'auditoria_pins.csv') => {
    if (!registros || registros.length === 0) return false

    const headers = [
      'Código PIN',
      'Acción',
      'Estado',
      'Sucursal',
      'Emisor (Supervisor)',
      'Destino (Cajero)',
      'Fecha Emisión',
      'Fecha Expiración',
      'Consumido Por',
      'Fecha Consumo',
      'Ref Operación Desbloqueada',
      'Motivo',
    ]

    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '""'
      const str = String(val).replace(/"/g, '""').replace(/\n/g, ' ')
      return `"${str}"`
    }

    const rows = registros.map((p) => [
      escapeCSV(p.codigo),
      escapeCSV(p.accion),
      escapeCSV(p.estado),
      escapeCSV(p.sucursal_nombre),
      escapeCSV(p.emisor_nombre),
      escapeCSV(p.destino_nombre),
      escapeCSV(p.created_at ? new Date(p.created_at).toLocaleString() : ''),
      escapeCSV(p.expira_en ? new Date(p.expira_en).toLocaleString() : ''),
      escapeCSV(p.consumido_por_nombre || '-'),
      escapeCSV(p.consumido_en ? new Date(p.consumido_en).toLocaleString() : '-'),
      escapeCSV(p.referencia_operacion || '-'),
      escapeCSV(p.motivo),
    ])

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', nombreArchivo)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    return true
  },

  /**
   * Exportación CSV de Sesiones con cabecera BOM.
   */
  exportarSesionesCSV: (registros = [], nombreArchivo = 'auditoria_sesiones.csv') => {
    if (!registros || registros.length === 0) return false

    const headers = [
      'ID Auditoría',
      'Evento',
      'Código Empleado',
      'Empleado',
      'Rol',
      'IP Address',
      'Nombre PC',
      'Fecha y Hora',
      'Descripción / Detalle',
    ]

    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '""'
      const str = String(val).replace(/"/g, '""').replace(/\n/g, ' ')
      return `"${str}"`
    }

    const rows = registros.map((s) => [
      escapeCSV(s.id_auditoria),
      escapeCSV(s.evento),
      escapeCSV(s.codigo_empleado || '-'),
      escapeCSV(s.empleado_nombre || '-'),
      escapeCSV(s.empleado_rol || '-'),
      escapeCSV(s.ip_address || '-'),
      escapeCSV(s.nombre_pc || '-'),
      escapeCSV(s.created_at ? new Date(s.created_at).toLocaleString() : ''),
      escapeCSV(s.descripcion || '-'),
    ])

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((row) => row.join(';'))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', nombreArchivo)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    return true
  },
}
