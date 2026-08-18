// authService.js - Simulación completa de la base de datos y stored procedures del schema_RH.sql

// Catálogos y datos iniciales de la base de datos (Semillas)
const MOCK_EMPRESAS = [
  {
    id_empresa: 'empresa-pyme-1',
    razon_social: 'Corporación Initech S.A.C.',
    ruc: '20123456789',
    direccion: 'Av. Las Camelias 456, San Isidro',
    telefono: '01-4445555',
    email: 'contacto@initech.com',
    activo: true,
  },
  {
    id_empresa: 'empresa-pyme-2',
    razon_social: 'Servicios Logísticos del Sur S.A.',
    ruc: '20987654321',
    direccion: 'Av. Industrial 789, Arequipa',
    telefono: '054-332211',
    email: 'operaciones@logisticasur.com',
    activo: true,
  }
]

const MOCK_SUCURSALES = [
  {
    id_sucursal: 'sucursal-lima-centro',
    id_empresa: 'empresa-pyme-1',
    nombre: 'Sede Central - Lima',
    direccion: 'Jr. de la Unión 789, Lima Centro',
    activo: true,
  },
  {
    id_sucursal: 'sucursal-lima-norte',
    id_empresa: 'empresa-pyme-1',
    nombre: 'Sucursal Norte - Los Olivos',
    direccion: 'Av. Alfredo Mendiola 1234, Los Olivos',
    activo: true,
  },
  {
    id_sucursal: 'sucursal-arequipa',
    id_empresa: 'empresa-pyme-2',
    nombre: 'Sede Principal - Arequipa',
    direccion: 'Calle Mercaderes 123, Arequipa',
    activo: true,
  }
]

// Listado inicial de empleados (equivalente a la tabla empleados antes de cambios dinámicos)
const INITIAL_EMPLEADOS = [
  {
    id_empleado: '30000000-0000-0000-0000-000000000001',
    id_empresa: 'empresa-pyme-1',
    codigo_empleado: 'ADM001',
    tipo_documento: 'DNI',
    numero_documento: '10000001',
    password_hash: 'Password123', // En BD real encriptado por sp_set_password (crypt)
    huella_id: 'HUELLA_ADM001',
    nombres: 'Carlos (Admin)',
    apellidos: 'Administrador Pérez',
    rol: 'ADMIN',
    activo: true,
  },
  {
    id_empleado: '30000000-0000-0000-0000-000000000002',
    id_empresa: 'empresa-pyme-1',
    codigo_empleado: 'SUP001',
    tipo_documento: 'DNI',
    numero_documento: '20000001',
    password_hash: 'Password123',
    huella_id: 'HUELLA_SUP001',
    nombres: 'María (Supervisor)',
    apellidos: 'Sánchez Gómez',
    rol: 'SUPERVISOR',
    activo: true,
  },
  {
    id_empleado: '30000000-0000-0000-0000-000000000003',
    id_empresa: 'empresa-pyme-1',
    codigo_empleado: 'OPE001',
    tipo_documento: 'DNI',
    numero_documento: '30000001',
    password_hash: 'Password123',
    huella_id: 'HUELLA_OPE001',
    nombres: 'Juan (Operador)',
    apellidos: 'Operador Castro',
    rol: 'OPERADOR', // 'EMPLEADO' renombrado a 'OPERADOR' en 05_roles_menu.sql
    activo: true,
  },
  {
    id_empleado: '30000000-0000-0000-0000-000000000004',
    id_empresa: 'empresa-pyme-2',
    codigo_empleado: 'OPE002',
    tipo_documento: 'DNI',
    numero_documento: '40000001',
    password_hash: 'Password123',
    huella_id: 'HUELLA_OPE002',
    nombres: 'Ana (Operador Sur)',
    apellidos: 'Gómez López',
    rol: 'OPERADOR',
    activo: true,
  }
]

// Relación N a N de empleado a sucursales
const MOCK_EMPLEADO_SUCURSAL = [
  // Carlos (Admin) tiene acceso a Lima Centro y Lima Norte
  { id_empleado: '30000000-0000-0000-0000-000000000001', id_sucursal: 'sucursal-lima-centro', activo: true },
  { id_empleado: '30000000-0000-0000-0000-000000000001', id_sucursal: 'sucursal-lima-norte', activo: true },
  
  // María (Supervisor) tiene acceso a Lima Centro
  { id_empleado: '30000000-0000-0000-0000-000000000002', id_sucursal: 'sucursal-lima-centro', activo: true },
  
  // Juan (Operador) tiene acceso a Lima Norte
  { id_empleado: '30000000-0000-0000-0000-000000000003', id_sucursal: 'sucursal-lima-norte', activo: true },
  
  // Ana (Operador Sur) tiene acceso a Arequipa
  { id_empleado: '30000000-0000-0000-0000-000000000004', id_sucursal: 'sucursal-arequipa', activo: true }
]

// Funciones auxiliares para simular el almacenamiento y estado de la BD en localStorage
const getDBState = () => {
  let empleados = localStorage.getItem('_mock_db_empleados')
  let sesiones = localStorage.getItem('_mock_db_sesiones')

  if (!empleados) {
    empleados = JSON.stringify(INITIAL_EMPLEADOS.map(emp => ({
      ...emp,
      sesion_activa: false,
      sucursal_actual_id: null
    })))
    localStorage.setItem('_mock_db_empleados', empleados)
  }

  if (!sesiones) {
    sesiones = JSON.stringify([])
    localStorage.setItem('_mock_db_sesiones', sesiones)
  }

  return {
    empleados: JSON.parse(empleados),
    sesiones: JSON.parse(sesiones)
  }
}

const saveDBState = (state) => {
  localStorage.setItem('_mock_db_empleados', JSON.stringify(state.empleados))
  localStorage.setItem('_mock_db_sesiones', JSON.stringify(state.sesiones))
}

export const authService = {
  /**
   * sp_login_empleado: Valida credenciales e inicia sesión (paso 1, sucursal es NULL inicialmente)
   * @param {string} identificador - código, DNI o huella_id
   * @param {string} metodo - 'CODIGO' | 'DNI' | 'HUELLA'
   * @param {string} password - contraseña (requerida para CODIGO y DNI)
   * @param {string} ip - IP de origen
   * @param {string} pc - Nombre del equipo / User Agent
   */
  login: async (identificador, metodo, password = null, ip = '127.0.0.1', pc = 'Navegador Web') => {
    // Retraso para simular comunicación de red
    await new Promise((resolve) => setTimeout(resolve, 600))

    const state = getDBState()

    // 1) Buscar al empleado según el método de login
    let empleado = null
    if (metodo === 'CODIGO') {
      empleado = state.empleados.find(e => e.codigo_empleado === identificador && e.activo)
    } else if (metodo === 'DNI') {
      empleado = state.empleados.find(e => e.numero_documento === identificador && e.activo)
    } else if (metodo === 'HUELLA') {
      empleado = state.empleados.find(e => e.huella_id === identificador && e.activo)
    }

    if (!empleado) {
      throw new Error('Credenciales inválidas o empleado inactivo.')
    }

    // 2) Si es por CODIGO o DNI, exigir contraseña
    if (metodo === 'CODIGO' || metodo === 'DNI') {
      if (!password || empleado.password_hash !== password) {
        throw new Error('Contraseña incorrecta.')
      }
    }

    // 3) Impedir sesión única (trigger trg_02_validar_sesion_unica)
    if (empleado.sesion_activa) {
      throw new Error('El empleado ya tiene una sesión activa en otra sucursal. Debe cerrar sesión primero.')
    }

    // Obtener datos de la empresa del empleado
    const empresa = MOCK_EMPRESAS.find(em => em.id_empresa === empleado.id_empresa)
    const nombre_empresa = empresa ? empresa.razon_social : 'Empresa Desconocida'

    // Generar un token único y crear el registro de sesión
    const token = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)
    const id_sesion = Date.now()

    const nuevaSesion = {
      id_sesion,
      token,
      id_empleado: empleado.id_empleado,
      id_sucursal: null, // Se selecciona en el Paso 2
      ip_address: ip,
      nombre_pc: pc,
      fecha_login: new Date().toISOString(),
      fecha_logout: null,
      activa: true
    }

    // Registrar sesión y marcar empleado como activo en sesión
    state.sesiones.push(nuevaSesion)
    const empIdx = state.empleados.findIndex(e => e.id_empleado === empleado.id_empleado)
    state.empleados[empIdx].sesion_activa = true
    state.empleados[empIdx].sucursal_actual_id = null

    saveDBState(state)

    return {
      id_sesion,
      token,
      id_empleado: empleado.id_empleado,
      nombres: empleado.nombres,
      apellidos: empleado.apellidos,
      rol: empleado.rol,
      nombre_empresa
    }
  },

  /**
   * fn_sucursales_por_token: Retorna las sucursales asignadas al empleado que posee el token
   */
  getSucursalesPorToken: async (token) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    const state = getDBState()

    const sesion = state.sesiones.find(s => s.token === token && s.activa)
    if (!sesion) {
      throw new Error('Token inválido o sesión cerrada.')
    }

    // Obtener sucursales asociadas al empleado
    const asignaciones = MOCK_EMPLEADO_SUCURSAL.filter(
      asig => asig.id_empleado === sesion.id_empleado && asig.activo
    )
    const sucursalesAsignadasIds = asignaciones.map(a => a.id_sucursal)

    return MOCK_SUCURSALES.filter(
      suc => sucursalesAsignadasIds.includes(suc.id_sucursal) && suc.activo
    )
  },

  /**
   * sp_seleccionar_sucursal: Guarda la sucursal elegida para la sesión
   */
  seleccionarSucursal: async (token, id_sucursal) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    const state = getDBState()

    const sesionIdx = state.sesiones.findIndex(s => s.token === token && s.activa)
    if (sesionIdx === -1) {
      throw new Error('Token inválido o sesión cerrada.')
    }

    const id_empleado = state.sesiones[sesionIdx].id_empleado

    // Validar acceso a la sucursal (trigger de validación de acceso)
    const tieneAcceso = MOCK_EMPLEADO_SUCURSAL.some(
      asig => asig.id_empleado === id_empleado && asig.id_sucursal === id_sucursal && asig.activo
    )

    if (!tieneAcceso) {
      throw new Error('No tiene acceso a la sucursal seleccionada.')
    }

    // Actualizar sesión y empleado
    state.sesiones[sesionIdx].id_sucursal = id_sucursal
    
    const empIdx = state.empleados.findIndex(e => e.id_empleado === id_empleado)
    if (empIdx !== -1) {
      state.empleados[empIdx].sucursal_actual_id = id_sucursal
    }

    saveDBState(state)

    // Obtener detalles para retornar
    const empleado = state.empleados[empIdx]
    const sucursal = MOCK_SUCURSALES.find(s => s.id_sucursal === id_sucursal)
    const empresa = MOCK_EMPRESAS.find(em => em.id_empresa === empleado.id_empresa)

    return {
      id_sesion: state.sesiones[sesionIdx].id_sesion,
      id_empleado: empleado.id_empleado,
      nombres: empleado.nombres,
      apellidos: empleado.apellidos,
      rol: empleado.rol,
      id_sucursal,
      nombre_sucursal: sucursal ? sucursal.nombre : 'Sucursal',
      nombre_empresa: empresa ? empresa.razon_social : 'Empresa'
    }
  },

  /**
   * fn_sesion_actual: Recupera los datos de la sesión actual a partir del token
   */
  fnSesionActual: async (token) => {
    const state = getDBState()

    const sesion = state.sesiones.find(s => s.token === token && s.activa)
    if (!sesion) {
      throw new Error('Token inválido o sesión cerrada.')
    }

    const empleado = state.empleados.find(e => e.id_empleado === sesion.id_empleado && e.activo)
    if (!empleado) {
      throw new Error('Empleado inactivo o no encontrado.')
    }

    const sucursal = MOCK_SUCURSALES.find(s => s.id_sucursal === sesion.id_sucursal)
    const empresa = MOCK_EMPRESAS.find(em => em.id_empresa === empleado.id_empresa)

    return {
      id_sesion: sesion.id_sesion,
      id_empleado: empleado.id_empleado,
      nombres: empleado.nombres,
      apellidos: empleado.apellidos,
      rol: empleado.rol,
      id_sucursal: sesion.id_sucursal,
      nombre_sucursal: sucursal ? sucursal.nombre : null,
      nombre_empresa: empresa ? empresa.razon_social : 'Empresa'
    }
  },

  /**
   * sp_logout_empleado: Cierra la sesión
   */
  logout: async (token) => {
    const state = getDBState()

    const sesionIdx = state.sesiones.findIndex(s => s.token === token && s.activa)
    if (sesionIdx !== -1) {
      state.sesiones[sesionIdx].activa = false
      state.sesiones[sesionIdx].fecha_logout = new Date().toISOString()

      const id_empleado = state.sesiones[sesionIdx].id_empleado
      const empIdx = state.empleados.findIndex(e => e.id_empleado === id_empleado)
      if (empIdx !== -1) {
        state.empleados[empIdx].sesion_activa = false
        state.empleados[empIdx].sucursal_actual_id = null
      }

      saveDBState(state)
    }
  },

  /**
   * Forzar liberación de sesión (Método administrativo útil para el simulador)
   * Si el usuario se queda bloqueado con "sesión activa", este método permite resetearlo.
   */
  forzarLiberarSesion: async (codigoOdocumento) => {
    const state = getDBState()
    const empleado = state.empleados.find(
      e => e.codigo_empleado === codigoOdocumento || e.numero_documento === codigoOdocumento
    )

    if (empleado) {
      empleado.sesion_activa = false
      empleado.sucursal_actual_id = null
      
      // Desactivar sesiones abiertas
      state.sesiones = state.sesiones.map(s => {
        if (s.id_empleado === empleado.id_empleado && s.activa) {
          return { ...s, activa: false, fecha_logout: new Date().toISOString() }
        }
        return s
      })

      saveDBState(state)
      return true
    }
    return false
  }
}
