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

/**
 * Helper para escapar valores en CSV
 */
const escapeCSV = (val) => {
  if (val === null || val === undefined) return '""'
  const str = String(val).replace(/"/g, '""').replace(/\n/g, ' ')
  return `"${str}"`
}

const descargarCSV = (headers, rows, nombreArchivo) => {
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
}

export const gerencialService = {
  /**
   * Pestaña 1: Flujo de Caja Efectivo Real (Consolidado Ejecutivo).
   */
  obtenerFlujoCajaReal: async (token, fechaDesde, fechaHasta, idSucursal = null) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_reporte_gerencial_flujo_caja_real', {
      p_token: token,
      p_fecha_desde: fechaDesde,
      p_fecha_hasta: fechaHasta,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Pestaña 2: Ingresos por Sucursal (Matriz de Entradas de Efectivo).
   */
  obtenerIngresosSucursal: async (token, fechaDesde, fechaHasta, idSucursal = null) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_reporte_gerencial_ingresos_sucursal', {
      p_token: token,
      p_fecha_desde: fechaDesde,
      p_fecha_hasta: fechaHasta,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Pestaña 3: Gastos por Sucursal (Matriz Clasificada de Salidas de Efectivo).
   */
  obtenerGastosSucursal: async (token, fechaDesde, fechaHasta, idSucursal = null) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_reporte_gerencial_gastos_sucursal', {
      p_token: token,
      p_fecha_desde: fechaDesde,
      p_fecha_hasta: fechaHasta,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Pestaña 4: Movimientos de Agentes Corresponsales (Metas, ITF, Utilidades).
   */
  obtenerMovimientosAgentes: async (token, fechaDesde, fechaHasta, idAgente = null) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_reporte_gerencial_movimientos_agentes', {
      p_token: token,
      p_fecha_desde: fechaDesde,
      p_fecha_hasta: fechaHasta,
      p_id_agente: idAgente ? Number(idAgente) : null,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Pestaña 5: Movimientos Asociados (Cuentas Empresa).
   */
  obtenerMovimientosAsociados: async (token, fechaDesde, fechaHasta, idCuentaEmpresa = null) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_reporte_gerencial_movimientos_asociados', {
      p_token: token,
      p_fecha_desde: fechaDesde,
      p_fecha_hasta: fechaHasta,
      p_id_cuenta_empresa: idCuentaEmpresa ? Number(idCuentaEmpresa) : null,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Guardar / Editar Meta Mensual de un Agente Bancario.
   */
  guardarMetaAgente: async (token, idAgente, anio, mes, meta) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_guardar_meta_agente', {
      p_token: token,
      p_id_agente: Number(idAgente),
      p_anio: Number(anio),
      p_mes: Number(mes),
      p_meta: Number(meta),
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Listar Metas de Agentes por Año y Mes.
   */
  listarMetasAgente: async (token, anio, mes) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_listar_metas_agente', {
      p_token: token,
      p_anio: Number(anio),
      p_mes: Number(mes),
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Exportador CSV de Flujo de Caja Efectivo Real (BOM UTF-8).
   */
  exportarFlujoCajaCSV: (registros, nombreArchivo = 'Flujo_Caja_Real.csv') => {
    if (!registros || registros.length === 0) return false
    const headers = [
      'Fecha',
      'Sucursal',
      'Ingresos (S/.)',
      'Egresos (S/.)',
      'Saldo Total (S/.)',
      'Pendientes (S/.)',
      'Efectivo Neto (S/.)',
      'Utilidad x Sucursal (S/.)',
      'Gastos Netos (S/.)',
      'Ingreso Pasivo (S/.)',
    ]

    const rows = registros.map((r) => [
      escapeCSV(r.fecha),
      escapeCSV(r.sucu),
      escapeCSV(Number(r.ingresos || 0).toFixed(2)),
      escapeCSV(Number(r.egresos || 0).toFixed(2)),
      escapeCSV(Number(r.saldo_total || 0).toFixed(2)),
      escapeCSV(Number(r.pendientes || 0).toFixed(2)),
      escapeCSV(Number(r.efectivo_neto || 0).toFixed(2)),
      escapeCSV(Number(r.utilidad_sucursal || 0).toFixed(2)),
      escapeCSV(Number(r.gastos_netos || 0).toFixed(2)),
      escapeCSV(Number(r.ingreso_pasivo || 0).toFixed(2)),
    ])

    return descargarCSV(headers, rows, nombreArchivo)
  },

  /**
   * Exportador CSV de Ingresos por Sucursal (BOM UTF-8).
   */
  exportarIngresosCSV: (registros, nombreArchivo = 'Ingresos_Sucursal.csv') => {
    if (!registros || registros.length === 0) return false
    const headers = [
      'Fecha',
      'Sucursal',
      'Saldo Inicial (S/.)',
      'Importe Remesas (S/.)',
      'Cargo (S/.)',
      'Otros (S/.)',
      'Transf. Recibidas (S/.)',
      'Ajustes (S/.)',
      'Otros Ingresos (S/.)',
      'Comision (S/.)',
      'Recargas (S/.)',
      'Retiro Agte-Asoc (S/.)',
      'Traslado Efe Agte>>Sucu (S/.)',
      'Traslado Efe Sucu>>Sucu (S/.)',
      'Total Ingreso (S/.)',
    ]

    const rows = registros.map((r) => [
      escapeCSV(r.fecha),
      escapeCSV(r.sucursal),
      escapeCSV(Number(r.saldo_inicial || 0).toFixed(2)),
      escapeCSV(Number(r.importe || 0).toFixed(2)),
      escapeCSV(Number(r.cargo || 0).toFixed(2)),
      escapeCSV(Number(r.otros || 0).toFixed(2)),
      escapeCSV(Number(r.transf_recibidas || 0).toFixed(2)),
      escapeCSV(Number(r.ajustes || 0).toFixed(2)),
      escapeCSV(Number(r.otros_ing || 0).toFixed(2)),
      escapeCSV(Number(r.comision || 0).toFixed(2)),
      escapeCSV(Number(r.recargas || 0).toFixed(2)),
      escapeCSV(Number(r.retiro_agte_asoc || 0).toFixed(2)),
      escapeCSV(Number(r.traslado_efe_agte_sucu || 0).toFixed(2)),
      escapeCSV(Number(r.traslado_efe_sucu_sucu || 0).toFixed(2)),
      escapeCSV(Number(r.total_ingreso || 0).toFixed(2)),
    ])

    return descargarCSV(headers, rows, nombreArchivo)
  },

  /**
   * Exportador CSV de Gastos por Sucursal (BOM UTF-8).
   */
  exportarGastosCSV: (registros, nombreArchivo = 'Gastos_Sucursal.csv') => {
    if (!registros || registros.length === 0) return false
    const headers = [
      'Fecha',
      'Sucursal',
      'Pendientes (S/.)',
      'Giro Bancos (S/.)',
      'Comisión Giros (S/.)',
      'Comisión Retiro (S/.)',
      'Transporte (S/.)',
      'Letras Bancos (S/.)',
      'Útiles y Mante. (S/.)',
      'Servicios (S/.)',
      'Alimentación (S/.)',
      'Viáticos (S/.)',
      'Honorarios (S/.)',
      'Imprevistos (S/.)',
      'Impuestos (S/.)',
      'Alquiler (S/.)',
      'Entregas Giros (S/.)',
      'Tras. Cta. Agte (S/.)',
      'Tras. Efec. Sucu (S/.)',
      'Tras. Efec. Agte (S/.)',
      'Otros (S/.)',
      'Total Gastos (S/.)',
    ]

    const rows = registros.map((r) => [
      escapeCSV(r.fecha),
      escapeCSV(r.sucu),
      escapeCSV(Number(r.pendientes || 0).toFixed(2)),
      escapeCSV(Number(r.giro_bancos || 0).toFixed(2)),
      escapeCSV(Number(r.comision_giros || 0).toFixed(2)),
      escapeCSV(Number(r.comision_retiro || 0).toFixed(2)),
      escapeCSV(Number(r.transporte || 0).toFixed(2)),
      escapeCSV(Number(r.letras_bancos || 0).toFixed(2)),
      escapeCSV(Number(r.utiles_mante || 0).toFixed(2)),
      escapeCSV(Number(r.servicios || 0).toFixed(2)),
      escapeCSV(Number(r.alimentacion || 0).toFixed(2)),
      escapeCSV(Number(r.viaticos || 0).toFixed(2)),
      escapeCSV(Number(r.honors || 0).toFixed(2)),
      escapeCSV(Number(r.imprevistos || 0).toFixed(2)),
      escapeCSV(Number(r.impuestos || 0).toFixed(2)),
      escapeCSV(Number(r.alquiler || 0).toFixed(2)),
      escapeCSV(Number(r.entregas || 0).toFixed(2)),
      escapeCSV(Number(r.tras_cta_agte || 0).toFixed(2)),
      escapeCSV(Number(r.tras_efec_sucu || 0).toFixed(2)),
      escapeCSV(Number(r.tras_efec_agte || 0).toFixed(2)),
      escapeCSV(Number(r.otros || 0).toFixed(2)),
      escapeCSV(Number(r.total_gastos || 0).toFixed(2)),
    ])

    return descargarCSV(headers, rows, nombreArchivo)
  },

  /**
   * Exportador CSV de Movimientos de Agentes Corresponsales (BOM UTF-8).
   */
  exportarMovimientosAgentesCSV: (registros, nombreArchivo = 'Movimientos_Agentes.csv') => {
    if (!registros || registros.length === 0) return false
    const headers = [
      'Fecha',
      'Banco',
      'Agente',
      'Nro Cuenta',
      'Comision ITF (S/.)',
      'Comision Atencion (S/.)',
      'Otros Gastos (S/.)',
      'Saldo Cuenta (S/.)',
      'Saldo Efectivo (S/.)',
      'Gastos Agente (S/.)',
      'Utilidad Agente (S/.)',
      'Movimientos',
      'Acumulado Mes',
      'Meta Mensual',
      'Diferencia',
    ]

    const rows = registros.map((r) => [
      escapeCSV(r.fecha),
      escapeCSV(r.banco),
      escapeCSV(r.nombre_agente),
      escapeCSV(r.nro_cuenta),
      escapeCSV(Number(r.comision_itf || 0).toFixed(2)),
      escapeCSV(Number(r.comision_atencion_agente || 0).toFixed(2)),
      escapeCSV(Number(r.otros_gastos || 0).toFixed(2)),
      escapeCSV(Number(r.saldo_cuenta || 0).toFixed(2)),
      escapeCSV(Number(r.saldo_efectivo || 0).toFixed(2)),
      escapeCSV(Number(r.gastos_agente || 0).toFixed(2)),
      escapeCSV(Number(r.utilidad_agente || 0).toFixed(2)),
      escapeCSV(r.movimientos || 0),
      escapeCSV(r.acumulado || 0),
      escapeCSV(r.meta || 0),
      escapeCSV(r.diferencia || 0),
    ])

    return descargarCSV(headers, rows, nombreArchivo)
  },

  /**
   * Exportador CSV de Movimientos de Asociados (Cuentas Empresa) (BOM UTF-8).
   */
  exportarMovimientosAsociadosCSV: (registros, nombreArchivo = 'Movimientos_Asociados.csv') => {
    if (!registros || registros.length === 0) return false
    const headers = [
      'Fecha',
      'Usuario',
      'Banco',
      'Nro Cuenta',
      'Otros Gastos (S/.)',
      'Cant Giros',
      'Comision Telegiro (S/.)',
      'Comision ITF (S/.)',
      'Saldo Cuenta (S/.)',
      'Gastos (S/.)',
      'Utilidad (S/.)',
    ]

    const rows = registros.map((r) => [
      escapeCSV(r.fecha),
      escapeCSV(r.usuario),
      escapeCSV(r.banco),
      escapeCSV(r.nro_cuenta),
      escapeCSV(Number(r.otros_gastos || 0).toFixed(2)),
      escapeCSV(r.cant_giros || 0),
      escapeCSV(Number(r.comision_telegiro || 0).toFixed(2)),
      escapeCSV(Number(r.comision_itf || 0).toFixed(2)),
      escapeCSV(Number(r.saldo || 0).toFixed(2)),
      escapeCSV(Number(r.gastos || 0).toFixed(2)),
      escapeCSV(Number(r.utilidad || 0).toFixed(2)),
    ])

    return descargarCSV(headers, rows, nombreArchivo)
  },
}
