import { supabase } from './supabase'

// Exportamos función para listar los últimos 100 clientes con sus relaciones
// Exportamos función para listar los últimos 100 clientes usando nuestro Procedimiento Almacenado
// Agregamos el parámetro 'token'
export const listarClientes = async (token = null) => {
  try {
    // Enviamos el token como argumento al procedimiento almacenado
    const { data, error } = await supabase.rpc('sp_listar_clientes', {
      p_token: token,
    })

    if (error) {
      console.error('Error al ejecutar sp_listar_clientes:', error)
      return []
    }

    return data
  } catch (error) {
    console.error('Error de red al listar clientes:', error)
    return []
  }
}

// Exportamos una función asíncrona que recibe el "termino", el "tipoBusqueda" y el "token"
export const buscarCliente = async (termino, tipoBusqueda = 'DNI', token = null) => {
  try {
    console.log(
      `Ejecutando buscarCliente con termino: ${termino}, tipoBusqueda: ${tipoBusqueda}`,
    )

    // Para buscar por documento, DNI, CE o RUC usan la misma lógica en base de datos
    const spTipoBusqueda = tipoBusqueda === 'DOCUMENTO' || tipoBusqueda === 'DNI' ? 'DNI' : tipoBusqueda

    // Usamos el procedimiento almacenado (RPC) que acabamos de crear y le enviamos el token
    const response = await supabase.rpc('sp_buscar_cliente', {
      p_termino: termino,
      p_tipo_busqueda: spTipoBusqueda,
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

    // Retornamos un arreglo en caso de que vengan múltiples, sino el único cliente
    if (Array.isArray(data) && data.length > 1) {
      return data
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

// Exportamos una función asíncrona que busca múltiples clientes por nombres y apellidos
export const buscarClientesPorNombreYApellido = async (nombres, apellidos, token = null) => {
  try {
    console.log(
      `Ejecutando sp_buscar_clientes_por_nombre con nombres: ${nombres}, apellidos: ${apellidos}`,
    )

    const response = await supabase.rpc('sp_buscar_clientes_por_nombre', {
      p_nombres: nombres,
      p_apellidos: apellidos,
      p_token: token,
    })

    console.log('Respuesta cruda de Supabase (por nombre):', response)

    const { data, error } = response

    if (error) {
      console.error('Error desde Supabase al buscar clientes por nombre:', error)
      return [] 
    }

    if (!data || data.length === 0) {
      console.log('La consulta por nombre fue exitosa pero no retornó datos.')
      return []
    }

    return Array.isArray(data) ? data : [data]
  } catch (error) {
    console.error('Error de conexión o código en buscarClientesPorNombreYApellido:', error)
    return []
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

// Exportamos una función asíncrona que busca múltiples clientes de forma completa
export const buscarClienteCompleto = async (termino, tipoBusqueda, nombres = '', apellidos = '', token = null) => {
  try {
    console.log(
      `Ejecutando sp_buscar_cliente_completo con tipo: ${tipoBusqueda}, termino: ${termino}, nombres: ${nombres}, apellidos: ${apellidos}`,
    )

    const response = await supabase.rpc('sp_buscar_cliente_completo', {
      p_termino: termino,
      p_tipo_busqueda: tipoBusqueda === 'DOCUMENTO' ? 'DNI' : tipoBusqueda,
      p_nombres: nombres,
      p_apellidos: apellidos,
      p_token: token,
    })

    if (response.error) {
      console.error('Error desde Supabase al buscar cliente completo:', response.error)
      return [] 
    }

    return response.data || []
  } catch (error) {
    console.error('Error en buscarClienteCompleto:', error)
    return []
  }
}

// Función para crear o actualizar un cliente y sus relaciones (billeteras y cuentas) mediante RPC
export const guardarCliente = async (datosCliente, token) => {
  try {
    // 1. Preparamos el payload del Cliente principal (quitando los arrays)
    const payloadCliente = {
      tipo_cliente: datosCliente.tipo_cliente,
      tipo_documento: datosCliente.tipo_documento,
      numero_documento: datosCliente.numero_documento,
      nombres: datosCliente.tipo_cliente === 'NATURAL' ? datosCliente.nombres : null,
      apellidos: datosCliente.tipo_cliente === 'NATURAL' ? datosCliente.apellidos : null,
      razon_social: datosCliente.tipo_cliente === 'JURIDICA' ? datosCliente.razon_social : null,
      nombre_comercial:
        datosCliente.tipo_cliente === 'JURIDICA' ? datosCliente.nombre_comercial : null,
      digito_verificador: datosCliente.digito_verificador || null,
      direccion_fiscal: datosCliente.direccion_fiscal || null,
      correo: datosCliente.correo || null,
      telefono_fijo: datosCliente.telefono_fijo || null,
      ...(datosCliente.id_cliente ? { id_cliente: datosCliente.id_cliente } : {}),
    }

    // 2. Ejecutamos el Procedimiento Almacenado
    const { data, error } = await supabase.rpc('sp_guardar_cliente_completo', {
      p_token: token,
      p_cliente: payloadCliente,
      p_billeteras: datosCliente.billeteras || [],
      p_cuentas: datosCliente.cuentas || [],
    })

    if (error) {
      console.error('Error desde Supabase al guardar cliente completo:', error)
      return { exito: false, mensaje: error.message }
    }

    let parsedData = data
    if (typeof data === 'string' && data.startsWith('{')) {
      try {
        parsedData = JSON.parse(data)
      } catch (e) {
        console.error('Error parseando respuesta JSON de Supabase:', e)
      }
    }

    if (parsedData && parsedData.exito === false) {
      return { exito: false, mensaje: parsedData.mensaje || 'Error desconocido al guardar.' }
    }

    return { exito: true, data: parsedData?.id_cliente }
  } catch (error) {
    console.error('Error al guardar cliente completo:', error)
    return { exito: false, mensaje: error.message }
  }
}

// Función para cambiar el estado de admisión/bloqueo de un cliente en la empresa activa (RN-NAT-02)
export const cambiarEstadoClienteEmpresa = async (idCliente, estado, observaciones = '', token = null) => {
  try {
    const { data, error } = await supabase.rpc('sp_cambiar_estado_cliente_empresa', {
      p_token: token,
      p_id_cliente: idCliente,
      p_estado: estado,
      p_observaciones: observaciones,
    })

    if (error) {
      console.error('Error desde Supabase al cambiar estado del cliente:', error)
      return { exito: false, mensaje: error.message }
    }

    let parsedData = data
    if (typeof data === 'string' && data.startsWith('{')) {
      try {
        parsedData = JSON.parse(data)
      } catch (e) {
        console.error('Error parseando respuesta JSON de Supabase:', e)
      }
    }

    if (parsedData && parsedData.exito === false) {
      return { exito: false, mensaje: parsedData.mensaje || 'Error al cambiar estado.' }
    }

    return { exito: true, data: parsedData }
  } catch (error) {
    console.error('Error de red al cambiar estado del cliente:', error)
    return { exito: false, mensaje: error.message || 'Error inesperado de red.' }
  }
}

// Función para editar únicamente los datos básicos de un cliente existente
export const editarDatosBasicosCliente = async ({ idCliente, digitoVerificador, nombres, apellidos, razonSocial = null, token = null }) => {
  try {
    const { data, error } = await supabase.rpc('sp_editar_datos_basicos_cliente', {
      p_token: token,
      p_id_cliente: idCliente,
      p_digito_verificador: digitoVerificador || null,
      p_nombres: nombres || null,
      p_apellidos: apellidos || null,
      p_razon_social: razonSocial || null,
    })

    if (error) {
      console.error('Error desde Supabase al editar datos básicos del cliente:', error)
      return { exito: false, mensaje: error.message }
    }

    let parsedData = data
    if (typeof data === 'string' && data.startsWith('{')) {
      try {
        parsedData = JSON.parse(data)
      } catch (e) {
        console.error('Error parseando respuesta JSON de Supabase:', e)
      }
    }

    if (parsedData && parsedData.exito === false) {
      return { exito: false, mensaje: parsedData.mensaje || 'Error al editar datos básicos del cliente.' }
    }

    return { exito: true, data: parsedData }
  } catch (error) {
    console.error('Error de red al editar datos básicos del cliente:', error)
    return { exito: false, mensaje: error.message || 'Error inesperado de red.' }
  }
}


