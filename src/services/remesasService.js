import { supabase } from './supabase'

const parseBigIntOrNull = (val) => {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isInteger(num) && num > 0 ? num : null
}

const safeJsonParse = (data) => {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch (e) {
      console.warn('Error parseando respuesta JSON de Supabase RPC:', e)
      return data
    }
  }
  return data
}

export const remesasService = {
  guardarRemesa: async (token, datosRemesa, fracciones = []) => {
    // [MODO DESARROLLO] Bypass temporal si no hay token (aunque ya tenemos token global)
    if (!token) {
      console.warn('Llamando a guardar remesa sin token (bypass temporal)')
      const { data, error } = await supabase.from('remesas').insert([datosRemesa]).select()
      if (error) throw new Error(error.message)
      return { id_remesa: data[0]?.id_remesa, codigo_remesa: data[0]?.codigo_remesa }
    }

    if (fracciones && fracciones.length > 0) {
      // Usamos el nuevo RPC para remesas fraccionadas
      const { data, error } = await supabase.rpc('sp_registrar_remesa_fraccionada', {
        p_token: token,
        p_id_remitente: datosRemesa.id_remitente,
        p_id_beneficiario: datosRemesa.id_beneficiario,
        p_id_sucursal_origen: datosRemesa.id_sucursal_origen,
        p_id_sucursal_destino: datosRemesa.id_sucursal_destino,
        p_monto: datosRemesa.monto,
        p_comision: datosRemesa.comision,
        p_modo_entrega: datosRemesa.modo_entrega,
        p_id_cuenta_cliente: parseBigIntOrNull(datosRemesa.id_cuenta_cliente),
        p_id_billetera_digital: parseBigIntOrNull(datosRemesa.id_billetera_digital),
        p_observacion: datosRemesa.observacion || null,
        p_moneda: datosRemesa.moneda || 'PEN',
        p_otros_gastos: datosRemesa.otros_gastos || 0,
        p_moneda_pago: datosRemesa.moneda_pago || 'PEN',
        p_tipo_cambio: datosRemesa.tipo_cambio || 0.00,
        p_fracciones: fracciones
      })

      if (error) {
        throw new Error(error.message || 'Error al guardar la remesa fraccionada en BD.')
      }
      return data // Retorna el objeto JSON con id_remesa y codigo_remesa
    } else {
      // Llamamos al RPC oficial clásico
      const { data, error } = await supabase.rpc('sp_guardar_remesa', {
        p_token: token,
        p_id_remitente: datosRemesa.id_remitente,
        p_id_beneficiario: datosRemesa.id_beneficiario,
        p_id_sucursal_origen: datosRemesa.id_sucursal_origen,
        p_id_sucursal_destino: datosRemesa.id_sucursal_destino,
        p_monto: datosRemesa.monto,
        p_comision: datosRemesa.comision,
        p_modo_entrega: datosRemesa.modo_entrega,
        p_id_cuenta_cliente: parseBigIntOrNull(datosRemesa.id_cuenta_cliente),
        p_id_billetera_digital: parseBigIntOrNull(datosRemesa.id_billetera_digital),
        p_observacion: datosRemesa.observacion || null,
        p_moneda: datosRemesa.moneda || 'PEN',
        p_otros_gastos: datosRemesa.otros_gastos || 0,
        p_moneda_pago: datosRemesa.moneda_pago || 'PEN',
        p_tipo_cambio: datosRemesa.tipo_cambio || 0.00,
      })

      if (error) {
        throw new Error(error.message || 'Error al guardar la remesa en BD.')
      }

      return data // Retorna el objeto JSON con id_remesa y codigo_remesa
    }
  },

  listarRemesasDelDia: async (token) => {
    if (!token) throw new Error('No hay token de sesión para listar remesas.')

    const { data, error } = await supabase.rpc('sp_listar_remesas_dia', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las remesas del día.')
    }

    return data
  },

  listarRemesasPendientes: async (token, idSucursal, idEmpresa = null) => {
    if (!token) throw new Error('No hay token de sesión para listar remesas.')

    const { data, error } = await supabase.rpc('sp_listar_remesas_pendientes', {
      p_token: token,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      p_id_empresa: idEmpresa ? Number(idEmpresa) : null
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las remesas pendientes de entrega.')
    }

    return data
  },

  listarRemesasFiltros: async (token, filtros) => {
    if (!token) throw new Error('No hay token de sesión para listar remesas.')

    const { data, error } = await supabase.rpc('sp_listar_remesas_filtros', {
      p_token: token,
      p_fecha_inicio: filtros?.fechaInicio || null,
      p_fecha_fin: filtros?.fechaFin || null,
      p_id_sucursal: filtros?.idSucursal || null,
      p_id_empresa: filtros?.idEmpresa || null
    })

    if (error) {
      throw new Error(error.message || 'Error al listar las remesas por filtros.')
    }

    return data
  },

  anularRemesa: async (token, idRemesa, motivo) => {
    if (!token) throw new Error('No hay token de sesión para anular la remesa.')

    const { data, error } = await supabase.rpc('sp_anular_remesa', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_motivo: motivo,
    })

    if (error) {
      throw new Error(error.message || 'Error al anular la remesa.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo anular la remesa.')
    }

    return data
  },

  registrarVoucherRemesa: async (token, idRemesa, imagenUrl) => {
    if (!token) throw new Error('No hay token de sesión para registrar el voucher.')

    const { data, error } = await supabase.rpc('sp_registrar_voucher_remesa', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_imagen_url: imagenUrl,
    })

    if (error) {
      throw new Error(error.message || 'Error al registrar el voucher.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el voucher.')
    }

    return data
  },

  actualizarRemesa: async (token, idRemesa, datosEdicion, JSONAuditoria) => {
    if (!token) throw new Error('No hay token de sesión para actualizar la remesa.')

    const { data, error } = await supabase.rpc('sp_actualizar_remesa', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_remitente: datosEdicion.id_remitente,
      p_id_beneficiario: datosEdicion.id_beneficiario,
      p_id_sucursal_destino: datosEdicion.id_sucursal_destino,
      p_monto: datosEdicion.monto,
      p_comision: datosEdicion.comision,
      p_otros_gastos: datosEdicion.otros_gastos || 0,
      p_modo_entrega: datosEdicion.modo_entrega,
      p_id_cuenta_cliente: parseBigIntOrNull(datosEdicion.id_cuenta_cliente),
      p_id_billetera_digital: parseBigIntOrNull(datosEdicion.id_billetera_digital),
      p_observacion: datosEdicion.observacion || null,
      p_moneda_pago: datosEdicion.moneda_pago || 'PEN',
      p_tipo_cambio: datosEdicion.tipo_cambio || 0.00,
      p_datos_pago_edicion: JSONAuditoria,
    })

    if (error) {
      throw new Error(error.message || 'Error al actualizar la remesa.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo actualizar la remesa.')
    }

    return data
  },

  obtenerDatosTicketRemesa: async (token, idRemesa) => {
    const { data, error } = await supabase.rpc('sp_obtener_datos_ticket_remesa', {
      p_token: token,
      p_id_remesa: idRemesa
    })

    if (error) {
      throw new Error(error.message || 'Error al obtener los datos de la remesa para el ticket.')
    }

    return data
  },

  pagarFraccionRemesaEfectivo: async (token, idRemesa, idFraccion, idSucursal, formaPago, idCuentaEmpresa) => {
    if (!token) throw new Error('No hay token de sesión para pagar la fracción.')

    const { data, error } = await supabase.rpc('sp_pagar_fraccion_remesa_efectivo', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_fraccion: idFraccion,
      p_id_sucursal: idSucursal || null,
      p_forma_pago: formaPago || null,
      p_id_cuenta_empresa: idCuentaEmpresa || null
    })

    if (error) {
      throw new Error(error.message || 'Error al pagar la fracción de la remesa.')
    }

    return data
  },

  pagarRemesaEfectivo: async (token, idRemesa, idCaja) => {
    if (!token) throw new Error('No hay token de sesión para pagar la remesa en efectivo.')

    const { data, error } = await supabase.rpc('sp_pagar_remesa_efectivo', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_caja: idCaja || null
    })

    if (error) {
      throw new Error(error.message || 'Error al pagar la remesa en efectivo.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el pago en efectivo.')
    }

    return data
  },

  pagarRemesaAsociado: async (token, idRemesa, idCuentaEmpresa, nroOperacion) => {
    if (!token) throw new Error('No hay token de sesión para pagar la remesa vía asociado.')

    const { data, error } = await supabase.rpc('sp_pagar_remesa_asociado', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_cuenta_empresa: idCuentaEmpresa,
      p_nro_operacion: nroOperacion || null
    })

    if (error) {
      throw new Error(error.message || 'Error al pagar la remesa vía asociado.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el pago asociado.')
    }

    return data
  },

  pagarRemesaAsociadoFraccion: async (token, idRemesa, idFraccion, idCuentaEmpresa, nroOperacion) => {
    if (!token) throw new Error('No hay token de sesión para pagar la fracción vía asociado.')

    const { data, error } = await supabase.rpc('sp_pagar_remesa_asociado_fraccion', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_fraccion: idFraccion,
      p_id_cuenta_empresa: idCuentaEmpresa,
      p_nro_operacion: nroOperacion || null
    })

    if (error) {
      throw new Error(error.message || 'Error al pagar la fracción vía asociado.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el pago asociado de la fracción.')
    }

    return data
  },

  pagarRemesaAgente: async (token, idRemesa, idAgente, nroOperacion) => {
    if (!token) throw new Error('No hay token de sesión para pagar la remesa vía agente.')

    const { data, error } = await supabase.rpc('sp_pagar_remesa_agente', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_agente: idAgente,
      p_nro_operacion: nroOperacion || null
    })

    if (error) {
      throw new Error(error.message || 'Error al pagar la remesa vía agente.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el pago desde agente.')
    }

    return data
  },

  pagarRemesaAgenteFraccion: async (token, idRemesa, idFraccion, idAgente, nroOperacion) => {
    if (!token) throw new Error('No hay token de sesión para pagar la fracción vía agente.')

    const { data, error } = await supabase.rpc('sp_pagar_remesa_agente_fraccion', {
      p_token: token,
      p_id_remesa: idRemesa,
      p_id_fraccion: idFraccion,
      p_id_agente: idAgente,
      p_nro_operacion: nroOperacion || null
    })

    if (error) {
      throw new Error(error.message || 'Error al pagar la fracción vía agente.')
    }

    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'No se pudo registrar el pago desde agente de la fracción.')
    }

    return data
  },

  /**
   * Módulo 4: Marca automáticamente como VENCIDAS las remesas con más de 30 días sin cobrar (RN-REM-07).
   */
  marcarRemesasVencidas: async (idEmpresa) => {
    const { data, error } = await supabase.rpc('sp_marcar_remesas_vencidas_30dias', {
      p_id_empresa: Number(idEmpresa),
    })
    if (error) throw error
    return data
  },

  /**
   * Módulo 4: Reactiva una remesa vencida (Exclusivo Administrador/Supervisor con motivo) (RN-REM-07).
   */
  reactivarRemesaVencida: async (token, idRemesa, motivo) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_reactivar_remesa_vencida', {
      p_token: token,
      p_id_remesa: Number(idRemesa),
      p_motivo: motivo,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Módulo 4 (Pestaña 1): Resumen de captación de hoy agrupado por sucursal origen.
   */
  obtenerRemesasHoyPorSucursal: async (token) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_obtener_remesas_hoy_por_sucursal', {
      p_token: token,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Módulo 4 (Pestaña 2): Pasivo pendiente de pago vs saldo en efectivo de caja abierta hoy (Semáforo de Liquidez).
   */
  obtenerRemesasPendientesCobertura: async (token) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_obtener_remesas_pendientes_cobertura', {
      p_token: token,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Módulo 4 (Pestaña 3): Matriz cruzada de rutas (Origen vs Destino) para balanceo inter-sucursal.
   */
  obtenerMatrizRutasRemesas: async (token, fechaInicio = null, fechaFin = null) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_obtener_matriz_rutas_remesas', {
      p_token: token,
      p_fecha_inicio: fechaInicio || undefined,
      p_fecha_fin: fechaFin || undefined,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Módulo 4 (Pestaña 4): Buscador histórico multicriterio con detalle expandible (MOD-05).
   */
  buscarRemesasAvanzado: async (token, filtros = {}) => {
    if (!token) throw new Error('No hay sesión activa.')
    const { data, error } = await supabase.rpc('sp_buscar_remesas_avanzado', {
      p_token: token,
      p_filtros: filtros,
    })
    if (error) throw error
    return safeJsonParse(data)
  },

  /**
   * Utilidad de exportación CSV con codificación UTF-8 con BOM (\uFEFF) para compatibilidad con Excel (RN-REM-09).
   */
  exportarRemesasCSV: (remesas = [], nombreArchivo = 'historial_remesas.csv') => {
    if (!remesas || remesas.length === 0) return false

    const headers = [
      'Código Giro',
      'Fecha Emisión',
      'Estado',
      'Modo Entrega',
      'Monto',
      'Moneda',
      'Comisión',
      'Otros Gastos',
      'DNI Remitente',
      'Remitente',
      'DNI Beneficiario',
      'Beneficiario',
      'Sede Origen',
      'Sede Destino Prevista',
      'Sede Entrega Efectiva',
      'Registrado Por',
      'Entregado Por',
      'Observación',
    ]

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""'
      const str = String(val).replace(/"/g, '""')
      return `"${str}"`
    }

    const rows = remesas.map((r) => [
      escapeCsv(r.codigo_remesa),
      escapeCsv(r.fecha_creacion ? new Date(r.fecha_creacion).toLocaleString() : ''),
      escapeCsv(r.estado),
      escapeCsv(r.modo_entrega),
      escapeCsv(Number(r.monto || 0).toFixed(2)),
      escapeCsv(r.moneda),
      escapeCsv(Number(r.comision || 0).toFixed(2)),
      escapeCsv(Number(r.otros_gastos || 0).toFixed(2)),
      escapeCsv(r.remitente?.numero_documento || ''),
      escapeCsv(r.remitente?.nombre_completo || ''),
      escapeCsv(r.beneficiario?.numero_documento || ''),
      escapeCsv(r.beneficiario?.nombre_completo || ''),
      escapeCsv(r.sucursal_origen_nombre || ''),
      escapeCsv(r.sucursal_destino_nombre || ''),
      escapeCsv(r.sucursal_entrega_nombre || '-'),
      escapeCsv(r.creado_por_nombre || ''),
      escapeCsv(r.entregado_por_nombre || '-'),
      escapeCsv(r.observacion || ''),
    ])

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', nombreArchivo)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    return true
  },
}
