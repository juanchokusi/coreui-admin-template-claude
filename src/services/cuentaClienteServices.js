import { supabase } from './supabase'

export const cuentaClienteService = {
  verificarCuentaCliente: async (numeroCuenta, idCliente = null) => {
    try {
      const { data, error } = await supabase.rpc('sp_verificar_cuenta_cliente', {
        p_numero_cuenta: numeroCuenta,
        p_id_cliente: idCliente,
      })
      if (error) {
        console.error('Error al verificar cuenta:', error)
        return { existe: false, mensaje: error.message }
      }
      return data || { existe: false, mensaje: 'Error desconocido' }
    } catch (err) {
      console.error('Error en verificarCuentaCliente:', err)
      return { existe: false, mensaje: err.message }
    }
  },
}
