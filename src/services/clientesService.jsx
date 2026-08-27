import { supabase } from './supabase'

// Exportamos una función asíncrona que recibe el "termino" y el "tipoBusqueda"
export const buscarCliente = async (termino, tipoBusqueda = 'DNI') => {
  try {
    // Usamos el procedimiento almacenado (RPC) que acabamos de crear
    const { data, error } = await supabase
      .rpc('sp_buscar_cliente', { p_termino: termino, p_tipo_busqueda: tipoBusqueda })
      .single() // Usamos .single() si esperamos un solo resultado

    if (error) {
      console.log('Error o cliente no encontrado:', error.message)
      return null // Retornamos null si no se encuentra
    }

    return data // Retornamos los datos del cliente encontrado
  } catch (error) {
    console.error('Error de conexión:', error)
    return null
  }
}
