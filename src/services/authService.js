import { supabase } from './supabase'

export const authService = {
  /**
   * fn_empresas_login: Retorna empresas activas para alimentar el selector de login (RN-LOG-01, RN-LOG-02)
   */
  getEmpresasActivas: async () => {
    const { data, error } = await supabase.rpc('fn_empresas_login')
    if (error) {
      throw new Error(error.message || 'Error al obtener las empresas activas.')
    }
    return data || []
  },

  /**
   * sp_login_empleado: Valida credenciales e inicia sesión en la empresa seleccionada (RN-LOG-01, RN-LOG-08)
   * @param {number|string} idEmpresa - ID de la empresa seleccionada
   * @param {string} identificador - código, DNI o huella_id
   * @param {string} metodo - 'CODIGO' | 'DNI' | 'HUELLA'
   * @param {string} password - contraseña (requerida para CODIGO y DNI)
   * @param {string} ip - IP de origen
   * @param {string} pc - Nombre del equipo / User Agent
   */
  login: async (
    idEmpresa,
    identificador,
    metodo,
    password = null,
    ip = '127.0.0.1',
    pc = 'Navegador Web',
  ) => {
    if (!idEmpresa) {
      throw new Error('Debe seleccionar una empresa para iniciar sesión.')
    }

    const { data, error } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: Number(idEmpresa),
      p_identificador: identificador,
      p_metodo: metodo,
      p_ip: ip,
      p_pc: pc,
      p_password: password,
    })

    if (error) {
      throw new Error(error.message || 'Error en las credenciales o sesión ya activa.')
    }

    if (!data || data.length === 0) {
      throw new Error('Credenciales inválidas o empleado inactivo.')
    }

    return data[0]
  },

  /**
   * fn_sucursales_por_token: Retorna las sucursales asignadas al empleado que posee el token
   */
  getSucursalesPorToken: async (token) => {
    const { data, error } = await supabase.rpc('fn_sucursales_por_token', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al obtener las sucursales.')
    }

    return data || []
  },

  /**
   * sp_seleccionar_sucursal: Guarda la sucursal elegida para la sesión y retorna la info de la sesión completa
   */
  seleccionarSucursal: async (token, id_sucursal) => {
    const { error } = await supabase.rpc('sp_seleccionar_sucursal', {
      p_token: token,
      p_id_sucursal: id_sucursal,
    })

    if (error) {
      throw new Error(error.message || 'Error al seleccionar la sucursal.')
    }

    // Cargamos y retornamos la sesión actual completa para actualizar el estado del frontend
    return await authService.fnSesionActual(token)
  },

  /**
   * fn_sesion_actual: Recupera los datos de la sesión actual a partir del token
   */
  fnSesionActual: async (token) => {
    const { data, error } = await supabase.rpc('fn_sesion_actual', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Token inválido o sesión cerrada.')
    }

    if (!data || data.length === 0) {
      throw new Error('No se encontró la sesión activa.')
    }

    return data[0]
  },

  /**
   * sp_logout_empleado: Cierra la sesión activa
   */
  logout: async (token) => {
    const { error } = await supabase.rpc('sp_logout_empleado', {
      p_token: token,
    })

    if (error) {
      console.error('Error al ejecutar logout en base de datos:', error.message)
    }
  },

  /**
   * fn_menu_por_token: Retorna el menú de opciones asignadas al rol del empleado según su token
   */
  getMenuPorToken: async (token) => {
    const { data, error } = await supabase.rpc('fn_menu_por_token', {
      p_token: token,
    })

    if (error) {
      throw new Error(error.message || 'Error al obtener el menú.')
    }

    return data || []
  },

  /**
   * Forzar liberación de sesión (Método administrativo).
   * Dado que las tablas tienen RLS habilitado en Supabase, esta operación directa del lado del cliente
   * estará bloqueada si no hay políticas específicas. Si falla, se muestra al usuario la instrucción SQL.
   */
  forzarLiberarSesion: async (codigoOdocumento) => {
    try {
      // 1) Obtener empleado
      const { data: empleados, error: fetchError } = await supabase
        .from('empleados')
        .select('id_empleado')
        .or(`codigo_empleado.eq.${codigoOdocumento},numero_documento.eq.${codigoOdocumento}`)

      if (fetchError || !empleados || empleados.length === 0) {
        throw new Error(fetchError?.message || 'Empleado no encontrado.')
      }

      const idEmpleado = empleados[0].id_empleado

      // 2) Intentar actualizar sesion_activa
      const { error: updateError } = await supabase
        .from('empleados')
        .update({ sesion_activa: false, sucursal_actual_id: null })
        .eq('id_empleado', idEmpleado)

      if (updateError) {
        throw new Error('RLS_RESTRICTION')
      }

      // 3) Desactivar sesiones activas
      await supabase
        .from('sesiones')
        .update({ activa: false, fecha_logout: new Date().toISOString() })
        .eq('id_empleado', idEmpleado)
        .eq('activa', true)

      return true
    } catch (err) {
      if (err.message === 'RLS_RESTRICTION') {
        throw new Error(
          'Fallo de privilegios (RLS activo). Ejecute este comando SQL en la consola de Supabase:\n\n' +
            `UPDATE empleados SET sesion_activa = false, sucursal_actual_id = null WHERE codigo_empleado = '${codigoOdocumento}' OR numero_documento = '${codigoOdocumento}';`,
        )
      }
      throw err
    }
  },
}
