import { supabase } from './supabase'

export const remesasService = {
  guardarRemesa: async (token, datosRemesa) => {
    // [MODO DESARROLLO] Bypass temporal si no hay token (aunque ya tenemos token global)
    if (!token) {
      console.warn('Llamando a guardar remesa sin token (bypass temporal)')
      const { data, error } = await supabase.from('remesas').insert([datosRemesa]).select()
      if (error) throw new Error(error.message)
      return { id_remesa: data[0]?.id_remesa, codigo_remesa: data[0]?.codigo_remesa }
    }

    // Llamamos al RPC oficial con el token
    const { data, error } = await supabase.rpc('sp_guardar_remesa', {
      p_token: token,
      p_id_remitente: datosRemesa.id_remitente,
      p_id_beneficiario: datosRemesa.id_beneficiario,
      p_id_sucursal_origen: datosRemesa.id_sucursal_origen,
      p_id_sucursal_destino: datosRemesa.id_sucursal_destino,
      p_monto: datosRemesa.monto,
      p_comision: datosRemesa.comision,
      p_modo_entrega: datosRemesa.modo_entrega,
      p_id_cuenta_cliente: datosRemesa.id_cuenta_cliente || null,
      p_id_billetera_digital: datosRemesa.id_billetera_digital || null,
      p_observacion: datosRemesa.observacion || null,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar la remesa en BD.')
    }

    return data // Retorna el objeto JSON con id_remesa y codigo_remesa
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
}
