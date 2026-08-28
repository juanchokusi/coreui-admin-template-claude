import { supabase } from './supabase'

// Exportamos una función asíncrona que recibe el "termino", el "tipoBusqueda" y el "token"
export const buscarCliente = async (termino, tipoBusqueda = 'DNI', token = null) => {
  try {
    console.log(`Ejecutando sp_buscar_cliente con termino: ${termino}, tipoBusqueda: ${tipoBusqueda}`)
    
    // Usamos el procedimiento almacenado (RPC) que acabamos de crear y le enviamos el token
    const response = await supabase
      .rpc('sp_buscar_cliente', { p_termino: termino, p_tipo_busqueda: tipoBusqueda, p_token: token })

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
