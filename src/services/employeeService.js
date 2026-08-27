import { supabase } from './supabase'

export const employeeService = {
  /** Obtiene la lista de todos los empleados de la empresa del token provisto. */
  listarEmpleados: async (token) => {
    const { data, error } = await supabase.rpc('fn_listar_empleados_por_token', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar los empleados.')
    }

    return data || []
  },

  /** Guarda o edita un empleado en la base de datos. */
  guardarEmpleado: async (token, empleado) => {
    const { data, error } = await supabase.rpc('sp_guardar_empleado', {
      p_token: token,
      p_id_empleado: empleado.id_empleado || null, // NULL para nuevos, UUID para editar
      p_nombres: empleado.nombres,
      p_apellidos: empleado.apellidos,
      p_tipo_doc: empleado.tipo_documento,
      p_num_doc: empleado.numero_documento,
      p_codigo: empleado.codigo_empleado,
      p_rol: empleado.rol,
      p_activo: empleado.activo !== false,
      p_huella_id: empleado.huella_id || null,
      p_fecha_nacimiento: empleado.fecha_nacimiento || null,
      p_genero: empleado.genero || null,
      p_direccion: empleado.direccion || null,
      p_telefono: empleado.telefono || null,
      p_email: empleado.email || null,
      p_cargo: empleado.cargo || null,
      p_fecha_ingreso: empleado.fecha_ingreso || null,
      p_fecha_cese: empleado.fecha_cese || null,
      p_salario: parseFloat(empleado.salario) || 0,
      p_foto_url: empleado.foto_url || null,
    })

    if (error) {
      throw new Error(error.message || 'Error al guardar el empleado.')
    }

    return data
  },

  /**
   * Desactiva un empleado.
   * RETO: Debes implementar esta función consumiendo el procedimiento 'sp_desactivar_empleado'.
   */
  desactivarEmpleado: async (token, idEmpleado) => {
    // COMPLETA AQUÍ: Invoca la función RPC 'sp_desactivar_empleado' enviando p_token y p_id_empleado
    const { error } = await supabase.rpc('sp_desactivar_empleado', {
      p_token: token,
      p_id_empleado: idEmpleado,
    })

    if (error) {
      throw new Error(error.message || 'Error al desactivar el empleado.')
    }

    return true
  },

  /** Lista las sucursales asignadas a un empleado. */
  listarSucursalesEmpleado: async (token, idEmpleado) => {
    const { data, error } = await supabase.rpc('fn_listar_sucursales_empleado', {
      p_token: token,
      p_id_empleado: idEmpleado,
    })

    if (error) {
      throw new Error(error.message || 'Error al listar sucursales del empleado.')
    }

    // Retorna una lista con objetos que contienen id_sucursal
    return data || []
  },

  /** Asigna sucursales a un empleado. */
  asignarSucursales: async (token, idEmpleado, sucursalesIds) => {
    const { error } = await supabase.rpc('sp_asignar_sucursales_empleado', {
      p_token: token,
      p_id_empleado: idEmpleado,
      p_sucursales: sucursalesIds, // Array de UUIDs
    })

    if (error) {
      throw new Error(error.message || 'Error al asignar sucursales.')
    }

    return true
  },

  /**
   * Lista todas las sucursales activas de la empresa del token.
   */
  listarTodasLasSucursales: async (token) => {
    const { data, error } = await supabase.rpc('fn_listar_todas_sucursales_por_token', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al obtener todas las sucursales.')
    }

    return data || []
  },

  /** Establece o actualiza la contraseña de un empleado. */
  cambiarPassword: async (idEmpleado, password) => {
    const { error } = await supabase.rpc('sp_set_password', {
      p_id_empleado: idEmpleado,
      p_password: password,
    })

    if (error) {
      throw new Error(error.message || 'Error al establecer la contraseña.')
    }

    return true
  },
}
