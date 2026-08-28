import { supabase } from './supabase'

// Exportamos una función asíncrona que recibe el "termino", el "tipoBusqueda" y el "token"
export const buscarCliente = async (termino, tipoBusqueda = 'DNI', token = null) => {
  try {
    console.log(
      `Ejecutando sp_buscar_cliente con termino: ${termino}, tipoBusqueda: ${tipoBusqueda}`,
    )

    // Usamos el procedimiento almacenado (RPC) que acabamos de crear y le enviamos el token
    const response = await supabase.rpc('sp_buscar_cliente', {
      p_termino: termino,
      p_tipo_busqueda: tipoBusqueda,
      p_token: token,
    })

    console.log('Respuesta cruda de Supabase:', response)

    const { data, error } = response

    if (error) {
      console.error('Error desde Supabase al buscar cliente:', error)
      return null // Retornamos null si no se encuentra
    }

    if (!data || data.length === 0) {
      console.log('La consulta fue exitosa pero no retornó datos.')
      return null
    }

    // Si retorna un arreglo (que es lo normal para RETURNS TABLE), tomamos el primer elemento
    const cliente = Array.isArray(data) ? data[0] : data
    console.log('Cliente procesado:', cliente)

    return cliente // Retornamos los datos del cliente encontrado
  } catch (error) {
    console.error('Error de conexión o código:', error)
    return null
  }
}
// Exportamos una función para crear rápidamente un cliente usando el RPC (Procedimiento Almacenado)
export const crearClienteRapido = async (datosCliente, empleadoId = null) => {
  try {
    console.log('Ejecutando fn_crear_cliente_rapido con datos:', datosCliente)

    // Llamamos al procedimiento almacenado de Supabase
    // Los nombres de las propiedades deben coincidir exactamente con los parámetros (p_...)
    // que definimos en SQL.
    const { data, error } = await supabase.rpc('fn_crear_cliente_rapido', {
      p_tipo_documento: 'DNI', // Por ahora lo dejamos fijo en DNI
      p_numero_documento: datosCliente.dni,
      p_nombres: datosCliente.nombres,
      p_apellidos: datosCliente.apellidos,
      p_telefono: datosCliente.telefono || null,
      p_id_banco_billetera: null, // Opcional: Aún no tenemos un selector de banco en la UI
      p_nro_cuenta: datosCliente.nroCuenta || null,
      p_id_banco_cuenta: null, // Opcional: Aún no tenemos selector
      p_created_by: empleadoId,
    })

    if (error) {
      console.error('Error desde Supabase al crear cliente:', error)
      return { exito: false, mensaje: error.message }
    }

    return { exito: true, data: data } // Retorna el UUID del cliente insertado
  } catch (error) {
    console.error('Error de red o ejecución:', error)
    return { exito: false, mensaje: 'Ocurrió un error inesperado al guardar.' }
  }
}
