import { supabase } from './supabase'

const parseBigIntOrNull = (val) => {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isInteger(num) && num > 0 ? num : null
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
  }
}
