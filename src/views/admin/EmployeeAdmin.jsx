import React, { useState, useEffect } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CFormSwitch,
  CAlert,
  CAvatar,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilUser, cilHome, cilBan } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { employeeService } from '../../services/employeeService'
import {
  isValidDNI,
  isValidEmployeeCode,
  isValidEmail,
  isValidNameOrLastName,
  isValidPhone,
  isValidAddress,
  isValidCargo,
  isValidSalario,
  isPartialSalario,
  isPartialNameOrLastName,
  isPartialAddress,
  isPartialEmployeeCode,
  isPartialPhone,
  toUpperCaseText,
} from '../../utils/validaciones'
import { AvatarUpload } from '../../components/index'

const EmployeeAdmin = () => {
  const { token } = useSession()

  // 1. Estados reactivos
  const [empleados, setEmpleados] = useState([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [modalEmpleadoVisible, setModalEmpleadoVisible] = useState(false)
  const [modalSucursalesVisible, setModalSucursalesVisible] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Estado para el formulario de Empleado
  const [formData, setFormData] = useState({
    id_empleado: null,
    nombres: '',
    apellidos: '',
    tipo_documento: 'DNI',
    numero_documento: '',
    codigo_empleado: '',
    rol: 'OPERADOR',
    activo: true,
    huella_id: '',
    fecha_nacimiento: '',
    genero: 'M',
    direccion: '',
    telefono: '',
    email: '',
    cargo: '',
    fecha_ingreso: new Date().toISOString().split('T')[0], // Fecha actual por defecto
    fecha_cese: '',
    salario: 0,
    foto_url: '',
    password: '',
  })

  // Estado para el formulario de Sucursales
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null)
  const [roles, setRoles] = useState([])
  const [sucursalesDisponibles, setSucursalesDisponibles] = useState([])

  const [confirmDesactivarVisible, setConfirmDesactivarVisible] = useState(false)
  const [empleadoADesactivar, setEmpleadoADesactivar] = useState(null)
  const [sucursalesAsignadas, setSucursalesAsignadas] = useState([]) // Array de IDs de sucursales

  const [alertasTeclado, setAlertasTeclado] = useState({})

  const handleValidacionEstricta = (e, field, validator) => {
    const valUpper = toUpperCaseText(e.target.value)

    if (valUpper === '' || validator(valUpper)) {
      setFormData({ ...formData, [field]: valUpper })
      if (alertasTeclado[field]) {
        setAlertasTeclado((prev) => ({ ...prev, [field]: false }))
      }
    } else {
      setAlertasTeclado((prev) => ({ ...prev, [field]: true }))
      setTimeout(() => {
        setAlertasTeclado((prev) => ({ ...prev, [field]: false }))
      }, 2500)
    }
  }

  // 2. Cargar listado de empleados
  const cargarEmpleados = async () => {
    if (!token) return
    try {
      setLoading(true)
      setError('')
      const data = await employeeService.listarEmpleados(token)
      setEmpleados(data)
    } catch (err) {
      setError(err.message || 'Error al cargar empleados.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarEmpleados()
  }, [token])

  // 3. Preparar formulario para nuevo empleado
  const handleNuevo = () => {
    setError('')
    setSuccess('')
    setFormData({
      id_empleado: null,
      nombres: '',
      apellidos: '',
      tipo_documento: 'DNI',
      numero_documento: '',
      codigo_empleado: '',
      rol: 'OPERADOR',
      activo: true,
      huella_id: '',
      fecha_nacimiento: '',
      genero: 'M',
      direccion: '',
      telefono: '',
      email: '',
      cargo: '',
      fecha_ingreso: new Date().toISOString().split('T')[0],
      fecha_cese: '',
      salario: 0,
      foto_url: '',
      password: '',
    })
    setModalEmpleadoVisible(true)
  }

  // 4. Preparar formulario para editar empleado
  const handleEditar = (emp) => {
    console.log('handleEditar emp:', emp)
    setError('')
    setSuccess('')
    setFormData({
      id_empleado: emp.id_empleado,
      nombres: emp.nombres,
      apellidos: emp.apellidos,
      tipo_documento: emp.tipo_documento,
      numero_documento: emp.numero_documento,
      codigo_empleado: emp.codigo_empleado,
      rol: emp.rol,
      activo: emp.activo,
      huella_id: emp.huella_id || '',
      // CARGAR CAMPOS NUEVOS:
      fecha_nacimiento: emp.fecha_nacimiento || '',
      genero: emp.genero || 'M',
      direccion: emp.direccion || '',
      telefono: emp.telefono || '',
      email: emp.email || '',
      cargo: emp.cargo || '',
      fecha_ingreso: emp.fecha_ingreso || '',
      fecha_cese: emp.fecha_cese || '',
      salario: emp.salario || 0,
      foto_url: emp.foto_url || '',
      password: '',
    })
    setModalEmpleadoVisible(true)
  }

  // 5. Desactivar un empleado
  const handleDesactivarClick = (emp) => {
    setEmpleadoADesactivar(emp)
    setConfirmDesactivarVisible(true)
  }

  const handleConfirmDesactivar = async () => {
    if (!empleadoADesactivar) return
    setError('')
    setSuccess('')
    try {
      await employeeService.desactivarEmpleado(token, empleadoADesactivar.id_empleado)
      setSuccess('Empleado desactivado con éxito.')
      cargarEmpleados()
    } catch (err) {
      setError(err.message || 'Error al desactivar.')
    } finally {
      setConfirmDesactivarVisible(false)
      setEmpleadoADesactivar(null)
    }
  }

  // 6. Abrir modal de Sucursales y cargar asignaciones
  const handleAbrirSucursales = async (emp) => {
    setError('')
    setSuccess('')
    setEmpleadoSeleccionado(emp)
    try {
      // Cargar todas las sucursales activas de la empresa
      const todas = await employeeService.listarTodasLasSucursales(token)
      setSucursalesDisponibles(todas)

      // Cargar las asignaciones actuales de este empleado
      const asignadas = await employeeService.listarSucursalesEmpleado(token, emp.id_empleado)
      // Guardar solo los IDs en el estado
      setSucursalesAsignadas(asignadas.map((s) => s.id_sucursal))

      setModalSucursalesVisible(true)
    } catch (err) {
      setError(err.message || 'Error al cargar sucursales.')
    }
  }

  // 7. Manejar checkboxes de Sucursales
  const handleSucursalCheckboxChange = (idSucursal) => {
    const current = [...sucursalesAsignadas]
    const index = current.indexOf(idSucursal)
    if (index > -1) {
      current.splice(index, 1) // Desmarcar
    } else {
      current.push(idSucursal) // Marcar
    }
    setSucursalesAsignadas(current)
  }

  // 8. Guardar asignaciones de sucursales
  const handleGuardarSucursales = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      await employeeService.asignarSucursales(
        token,
        empleadoSeleccionado.id_empleado,
        sucursalesAsignadas,
      )
      setSuccess('Sucursales asignadas con éxito.')
      setModalSucursalesVisible(false)
      cargarEmpleados()
    } catch (err) {
      setError(err.message || 'Error al guardar sucursales.')
    }
  }

  // 9. Guardar cambios del formulario (Creación / Edición)
  const handleSubmitEmpleado = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    // Validar DNI con validaciones.js
    if (formData.tipo_documento === 'DNI' && !isValidDNI(formData.numero_documento)) {
      setError('El DNI debe tener exactamente 8 caracteres numéricos.')
      return
    }

    // Validar Código con validaciones.js
    if (!isValidEmployeeCode(formData.codigo_empleado)) {
      setError('El Código de empleado debe ser alfanumérico sin espacios.')
      return
    }

    // Validar formato de Email si se ha provisto
    if (formData.email && !isValidEmail(formData.email)) {
      setError('El formato del correo electrónico es inválido.')
      return
    }

    // Validar coherencia de fechas (Ingreso vs Cese)
    if (
      formData.fecha_cese &&
      formData.fecha_ingreso &&
      formData.fecha_cese < formData.fecha_ingreso
    ) {
      setError('La fecha de cese no puede ser anterior a la fecha de ingreso.')
      return
    }

    // Validar salario no negativo
    if (parseFloat(formData.salario) < 0) {
      setError('El salario no puede ser un valor negativo.')
      return
    }

    console.log('handleSubmitEmpleado formData:', formData)
    try {
      const idRetornado = await employeeService.guardarEmpleado(token, formData)

      // Guardar o cambiar contraseña si se ha provisto en el formulario
      if (formData.password && formData.password.trim() !== '') {
        const idEmpleado = formData.id_empleado || idRetornado
        await employeeService.cambiarPassword(idEmpleado, formData.password.trim())
      }

      setSuccess(
        formData.id_empleado ? 'Empleado actualizado con éxito.' : 'Empleado registrado con éxito.',
      )
      setModalEmpleadoVisible(false)
      cargarEmpleados()
    } catch (err) {
      let msg = err.message || 'Error al guardar empleado.'
      if (msg.includes('empleados_numero_documento_key') || msg.includes('numero_documento')) {
        msg = 'Ya existe un empleado registrado con este número de documento.'
      } else if (msg.includes('empleados_codigo_empleado_key') || msg.includes('codigo_empleado')) {
        msg = 'Ya existe un empleado registrado con este código de empleado.'
      } else if (msg.includes('empleados_huella_id_key') || msg.includes('huella_id')) {
        msg = 'Este ID de huella ya está asignado a otro empleado.'
      }
      setError(msg)
    }
  }

  // Filtrar lista por búsqueda en tiempo real
  const empleadosFiltrados = empleados.filter((emp) => {
    const termino = busqueda.toLowerCase()
    return (
      emp.nombres.toLowerCase().includes(termino) ||
      emp.apellidos.toLowerCase().includes(termino) ||
      emp.numero_documento.includes(termino) ||
      emp.codigo_empleado.toLowerCase().includes(termino)
    )
  })

  return (
    <CRow style={{ height: 'calc(100vh - 120px)' }}>
      <CCol xs={12} className="h-100">
        <CCard className="mb-4 shadow-sm border-0 h-100 d-flex flex-column">
          <CCardHeader className="d-flex justify-content-between align-items-center py-3">
            <h5 className="mb-0 text-primary">
              <CIcon icon={cilUser} className="me-2" />
              Administración de Empleados
            </h5>
            <CButton color="primary" onClick={handleNuevo}>
              <CIcon icon={cilPlus} className="me-1" /> Nuevo Empleado
            </CButton>
          </CCardHeader>
          <CCardBody className="d-flex flex-column overflow-hidden">
            {error && (
              <CAlert color="danger" dismissible onClose={() => setError('')}>
                {error}
              </CAlert>
            )}
            {success && (
              <CAlert color="success" dismissible onClose={() => setSuccess('')}>
                {success}
              </CAlert>
            )}
            {/* Buscador */}
            <div className="mb-3 flex-shrink-0">
              <CFormInput
                type="text"
                placeholder="Buscar por nombres, apellidos, código o DNI..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="text-center py-4">Cargando empleados...</div>
            ) : (
              <div className="flex-grow-1 overflow-auto">
                <CTable align="middle" hover className="mb-0 text-nowrap">
                  <CTableHead
                    className="text-muted fw-semibold"
                    style={{ position: 'sticky', top: 0, zIndex: 2 }}
                  >
                  <CTableRow>
                    <CTableHeaderCell>Código</CTableHeaderCell>
                    <CTableHeaderCell>Empleado</CTableHeaderCell>
                    <CTableHeaderCell>Documento</CTableHeaderCell>
                    <CTableHeaderCell>Cargo</CTableHeaderCell>
                    <CTableHeaderCell>Contacto</CTableHeaderCell>
                    <CTableHeaderCell>F.Ingreso</CTableHeaderCell>
                    <CTableHeaderCell>Salario</CTableHeaderCell>
                    <CTableHeaderCell>Rol</CTableHeaderCell>
                    <CTableHeaderCell>Estado</CTableHeaderCell>
                    <CTableHeaderCell>Sesión Activa</CTableHeaderCell>
                    <CTableHeaderCell>Auditoría</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Acciones</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {empleadosFiltrados.map((emp) => (
                    <CTableRow key={emp.id_empleado}>
                      <CTableDataCell>
                        <small className="text-monospace bg-secondary text-white px-1 rounded">
                          {emp.codigo_empleado}
                        </small>
                      </CTableDataCell>
                      <CTableDataCell className="fw-semibold">
                        <div className="d-flex align-items-center gap-2">
                          <CAvatar
                            src={
                              emp.foto_url ||
                              'https://dplrcyictawagreaubjq.supabase.co/storage/v1/object/public/avatars/default-avatar.png'
                            }
                            size="sm"
                            className="border shadow-sm"
                          />
                          <span>
                            {emp.apellidos}, {emp.nombres}
                          </span>
                        </div>
                      </CTableDataCell>
                      <CTableDataCell>
                        <span className="text-muted small">{emp.tipo_documento}:</span>{' '}
                        {emp.numero_documento}
                      </CTableDataCell>
                      <CTableDataCell className="small">
                        {emp.cargo || (
                          <span className="text-muted">
                            <em>No asignado</em>
                          </span>
                        )}
                      </CTableDataCell>
                      <CTableDataCell className="small">
                        {emp.email && <div>{emp.email}</div>}
                        {emp.telefono && <div className="text-muted">{emp.telefono}</div>}
                        {!emp.email && !emp.telefono && (
                          <span className="text-muted">
                            <em>Sin contacto</em>
                          </span>
                        )}
                      </CTableDataCell>
                      <CTableDataCell className="small">{emp.fecha_ingreso}</CTableDataCell>
                      <CTableDataCell className="small text-nowrap">
                        ${parseFloat(emp.salario || 0).toFixed(2)}
                      </CTableDataCell>
                      <CTableDataCell>
                        <CBadge
                          color={
                            emp.rol === 'ADMIN'
                              ? 'danger'
                              : emp.rol === 'SUPERVISOR'
                                ? 'warning'
                                : 'info'
                          }
                        >
                          {emp.rol}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={emp.activo ? 'success' : 'secondary'}>
                          {emp.activo ? 'Activo' : 'Inactivo'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CBadge
                          color={emp.sesion_activa ? 'success' : 'light'}
                          className={emp.sesion_activa ? '' : 'text-dark border'}
                        >
                          {emp.sesion_activa ? 'Activa' : 'Inactiva'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <div
                          className="small text-muted text-nowrap"
                          style={{ fontSize: '0.70rem', minWidth: '100px' }}
                        >
                          <div>
                            <strong>C:</strong> {emp.creado_por || 'Sistema'}
                          </div>
                          <div>
                            <strong>M:</strong> {emp.actualizado_por || '-'}
                          </div>
                        </div>
                      </CTableDataCell>
                      <CTableDataCell className="text-center">
                        <CButton
                          color="link"
                          size="sm"
                          onClick={() => handleEditar(emp)}
                          title="Editar datos"
                        >
                          <CIcon icon={cilPencil} size="sm" />
                        </CButton>
                        <CButton
                          color="link"
                          size="sm"
                          className="text-success"
                          onClick={() => handleAbrirSucursales(emp)}
                          title="Asignar sucursales"
                        >
                          <CIcon icon={cilHome} size="sm" />
                        </CButton>
                        {emp.activo && (
                          <CButton
                            color="danger"
                            variant="outline"
                            size="sm"
                            title="Desactivar Empleado"
                            onClick={() => handleDesactivarClick(emp)}
                          >
                            <CIcon icon={cilBan} />
                          </CButton>
                        )}
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                </CTableBody>
              </CTable>
              </div>
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal de Crear / Editar Empleado */}
      <CModal
        visible={modalEmpleadoVisible}
        onClose={() => setModalEmpleadoVisible(false)}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle>
            {formData.id_empleado ? 'Editar Datos del Empleado' : 'Nuevo Registro de Empleado'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmitEmpleado}>
          <CModalBody>
            {error && (
              <CAlert color="danger" dismissible onClose={() => setError('')}>
                {error}
              </CAlert>
            )}

            {/* 1. Información Personal */}
            <div className="mb-4">
              <h6 className="text-primary border-bottom pb-2 mb-3 fw-semibold">
                1. Información Personal
              </h6>
              <CRow className="align-items-center">
                <CCol md={4} className="text-center mb-3 mb-md-0">
                  <AvatarUpload
                    value={formData.foto_url}
                    onUploadSuccess={(url) => setFormData({ ...formData, foto_url: url })}
                  />
                </CCol>
                <CCol md={8}>
                  <CRow className="g-3">
                    <CCol md={6}>
                      <CFormLabel htmlFor="nombres">Nombres *</CFormLabel>
                      <CFormInput
                        type="text"
                        id="nombres"
                        value={formData.nombres}
                        onChange={(e) =>
                          handleValidacionEstricta(e, 'nombres', isPartialNameOrLastName)
                        }
                        invalid={
                          alertasTeclado.nombres ||
                          (formData.nombres !== '' && !isValidNameOrLastName(formData.nombres))
                        }
                        feedbackInvalid="Solo letras y números, sin espacios."
                        placeholder="Ej. JuanCarlos"
                        required
                      />
                    </CCol>
                    <CCol md={6}>
                      <CFormLabel htmlFor="apellidos">Apellidos *</CFormLabel>
                      <CFormInput
                        type="text"
                        id="apellidos"
                        value={formData.apellidos}
                        onChange={(e) =>
                          handleValidacionEstricta(e, 'apellidos', isPartialNameOrLastName)
                        }
                        invalid={
                          alertasTeclado.apellidos ||
                          (formData.apellidos !== '' && !isValidNameOrLastName(formData.apellidos))
                        }
                        feedbackInvalid="Solo letras y números, sin espacios."
                        placeholder="Ej. PerezGomez"
                        required
                      />
                    </CCol>
                    <CCol md={6}>
                      <CFormLabel htmlFor="genero">Género</CFormLabel>
                      <CFormSelect
                        id="genero"
                        value={formData.genero}
                        onChange={(e) => setFormData({ ...formData, genero: e.target.value })}
                      >
                        <option value="M">Masculino</option>
                        <option value="F">Femenino</option>
                      </CFormSelect>
                    </CCol>
                    <CCol md={6}>
                      <CFormLabel htmlFor="fecha_nacimiento">Fecha de Nacimiento</CFormLabel>
                      <CFormInput
                        type="date"
                        id="fecha_nacimiento"
                        value={formData.fecha_nacimiento}
                        onChange={(e) =>
                          setFormData({ ...formData, fecha_nacimiento: e.target.value })
                        }
                      />
                    </CCol>
                    <CCol md={6}>
                      <CFormLabel htmlFor="tipo_documento">Tipo Documento</CFormLabel>
                      <CFormSelect
                        id="tipo_documento"
                        value={formData.tipo_documento}
                        onChange={(e) =>
                          setFormData({ ...formData, tipo_documento: e.target.value })
                        }
                      >
                        <option value="DNI">DNI</option>
                        <option value="CE">C.E.</option>
                        <option value="PASAPORTE">PASAPORTE</option>
                      </CFormSelect>
                    </CCol>
                    <CCol md={6}>
                      <CFormLabel htmlFor="numero_documento">Número Documento *</CFormLabel>
                      <CFormInput
                        type="text"
                        id="numero_documento"
                        value={formData.numero_documento}
                        onChange={(e) => {
                          // Validar números únicamente si es DNI
                          const val = e.target.value
                          if (formData.tipo_documento === 'DNI') {
                            if (/^\d*$/.test(val) && val.length <= 8) {
                              setFormData({ ...formData, numero_documento: val })
                            }
                          } else {
                            setFormData({ ...formData, numero_documento: val })
                          }
                        }}
                        placeholder="Ej. 12345678"
                        required
                      />
                    </CCol>
                  </CRow>
                </CCol>
              </CRow>
            </div>

            {/* 2. Información de Contacto */}
            <div className="mb-4">
              <h6 className="text-primary border-bottom pb-2 mb-3 fw-semibold">
                2. Información de Contacto
              </h6>
              <CRow className="g-3">
                <CCol md={6}>
                  <CFormLabel htmlFor="email">Correo Electrónico</CFormLabel>
                  <CFormInput
                    type="email"
                    id="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    invalid={formData.email !== '' && !isValidEmail(formData.email)}
                    feedbackInvalid="Formato de correo inválido (no se permiten espacios)."
                    placeholder="correo@empresa.com"
                  />
                </CCol>
                <CCol md={6}>
                  <CFormLabel htmlFor="telefono">Teléfono</CFormLabel>
                  <CFormInput
                    type="text"
                    id="telefono"
                    value={formData.telefono}
                    onChange={(e) => handleValidacionEstricta(e, 'telefono', isPartialPhone)}
                    invalid={
                      alertasTeclado.telefono ||
                      (formData.telefono !== '' && !isValidPhone(formData.telefono))
                    }
                    feedbackInvalid="Solo números, letras y guión (-), sin espacios."
                    placeholder="987654321-1"
                  />
                </CCol>
                <CCol xs={12}>
                  <CFormLabel htmlFor="direccion">Dirección habitual</CFormLabel>
                  <CFormInput
                    type="text"
                    id="direccion"
                    value={formData.direccion}
                    onChange={(e) => handleValidacionEstricta(e, 'direccion', isPartialAddress)}
                    invalid={
                      alertasTeclado.direccion ||
                      (formData.direccion !== '' && !isValidAddress(formData.direccion))
                    }
                    feedbackInvalid="Solo letras, números y caracteres especiales: - / . : # ° (sin espacios)."
                    placeholder="Ej. Urb. Primavera"
                  />
                </CCol>
              </CRow>
            </div>

            {/* 3. Información Laboral y Credenciales */}
            <div className="mb-4">
              <h6 className="text-primary border-bottom pb-2 mb-3 fw-semibold">
                3. Información Laboral y Credenciales
              </h6>
              <CRow className="g-3">
                <CCol md={4}>
                  <CFormLabel htmlFor="codigo_empleado">Código Empleado *</CFormLabel>
                  <CFormInput
                    type="text"
                    id="codigo_empleado"
                    value={formData.codigo_empleado}
                    onChange={(e) =>
                      handleValidacionEstricta(e, 'codigo_empleado', isPartialEmployeeCode)
                    }
                    invalid={
                      alertasTeclado.codigo_empleado ||
                      (formData.codigo_empleado !== '' &&
                        !isValidEmployeeCode(formData.codigo_empleado))
                    }
                    feedbackInvalid="Código inválido: solo letras y números, sin espacios."
                    placeholder="Ej. EMP123"
                    required
                  />
                </CCol>
                <CCol md={4}>
                  <CFormLabel htmlFor="cargo">Cargo / Puesto</CFormLabel>
                  <CFormSelect
                    id="cargo"
                    value={formData.cargo}
                    onChange={(e) => setFormData({ ...formData, cargo: e.target.value })}
                    required
                  >
                    <option value="">Seleccione un cargo...</option>
                    <option value="GERENTE">GERENTE</option>
                    <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                    <option value="SUPERVISOR">SUPERVISOR</option>
                    <option value="CONTADOR">CONTADOR</option>
                    <option value="OPERADOR">OPERADOR</option>
                    <option value="CAJERO">CAJERO</option>
                    <option value="VENDEDOR">VENDEDOR</option>
                    <option value="ALMACEN">ALMACÉN</option>
                    <option value="FACTURACION">FACTURACIÓN</option>
                    <option value="TESORERIA">TESORERÍA</option>
                    <option value="SOPORTE TECNICO">SOPORTE TÉCNICO</option>
                  </CFormSelect>
                </CCol>
                <CCol md={4}>
                  <CFormLabel htmlFor="salario">Salario Mensual</CFormLabel>
                  <CFormInput
                    type="text"
                    id="salario"
                    value={formData.salario}
                    onChange={(e) => handleValidacionEstricta(e, 'salario', isPartialSalario)}
                    invalid={
                      alertasTeclado.salario ||
                      (formData.salario !== '' && !isValidSalario(formData.salario))
                    }
                    feedbackInvalid="El salario debe ser un número entero o decimal válido."
                    placeholder="Ej. 1800.00"
                  />
                </CCol>
                <CCol md={4}>
                  <CFormLabel htmlFor="rol">Rol en el Sistema</CFormLabel>
                  <CFormSelect
                    id="rol"
                    value={formData.rol}
                    onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
                  >
                    <option value="OPERADOR">OPERADOR</option>
                    <option value="SUPERVISOR">SUPERVISOR</option>
                    <option value="ADMIN">ADMIN</option>
                  </CFormSelect>
                </CCol>
                <CCol md={4}>
                  <CFormLabel htmlFor="fecha_ingreso">Fecha de Ingreso *</CFormLabel>
                  <CFormInput
                    type="date"
                    id="fecha_ingreso"
                    value={formData.fecha_ingreso}
                    onChange={(e) => setFormData({ ...formData, fecha_ingreso: e.target.value })}
                    required
                  />
                </CCol>
                <CCol md={4}>
                  <CFormLabel htmlFor="fecha_cese">Fecha de Cese (Término)</CFormLabel>
                  <CFormInput
                    type="date"
                    id="fecha_cese"
                    value={formData.fecha_cese}
                    onChange={(e) => setFormData({ ...formData, fecha_cese: e.target.value })}
                  />
                </CCol>
                <CCol md={6}>
                  <CFormLabel htmlFor="password">
                    {formData.id_empleado ? 'Nueva Contraseña (Opcional)' : 'Contraseña de Login *'}
                  </CFormLabel>
                  <CFormInput
                    type="password"
                    id="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={
                      formData.id_empleado
                        ? 'Dejar en blanco para mantener actual'
                        : 'Ej. ClaveSecreta123'
                    }
                    required={!formData.id_empleado}
                  />
                </CCol>
                <CCol md={6}>
                  <CFormLabel htmlFor="huella_id">ID de Huella (Biometría)</CFormLabel>
                  <CFormInput
                    type="text"
                    id="huella_id"
                    value={formData.huella_id}
                    onChange={(e) => setFormData({ ...formData, huella_id: e.target.value })}
                    placeholder="ID asignado por el lector USB"
                  />
                </CCol>
                <CCol xs={12} className="d-flex align-items-center mt-2">
                  <CFormSwitch
                    id="activo"
                    label="El empleado está activo y habilitado para operar"
                    checked={formData.activo}
                    onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                  />
                </CCol>
              </CRow>
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" type="button" onClick={() => setModalEmpleadoVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit">
              Guardar
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* Modal de Asignación de Sucursales */}
      <CModal
        visible={modalSucursalesVisible}
        onClose={() => setModalSucursalesVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>
            Sucursales de {empleadoSeleccionado?.nombres} {empleadoSeleccionado?.apellidos}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGuardarSucursales}>
          <CModalBody>
            {error && (
              <CAlert color="danger" dismissible onClose={() => setError('')}>
                {error}
              </CAlert>
            )}
            <CFormLabel>Selecciona las sucursales habilitadas para este trabajador:</CFormLabel>
            <div className=" p-3 rounded d-flex flex-column gap-2">
              {sucursalesDisponibles.length === 0 ? (
                <div className="text-muted small">
                  No hay sucursales registradas en esta empresa.
                </div>
              ) : (
                sucursalesDisponibles.map((suc) => (
                  <CFormSwitch
                    key={suc.id_sucursal}
                    id={`suc-${suc.id_sucursal}`}
                    label={`${suc.nombre} (${suc.direccion || 'Sin dirección'})`}
                    checked={sucursalesAsignadas.includes(suc.id_sucursal)}
                    onChange={() => handleSucursalCheckboxChange(suc.id_sucursal)}
                  />
                ))
              )}
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton
              color="secondary"
              type="button"
              onClick={() => setModalSucursalesVisible(false)}
            >
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={sucursalesDisponibles.length === 0}>
              Guardar Asignaciones
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* Modal Confirmar Desactivación */}
      <CModal
        visible={confirmDesactivarVisible}
        onClose={() => setConfirmDesactivarVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Confirmar Desactivación</CModalTitle>
        </CModalHeader>
        <CModalBody>
          ¿Está seguro de desactivar a{' '}
          <strong>
            {empleadoADesactivar?.nombres} {empleadoADesactivar?.apellidos}
          </strong>
          ?
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setConfirmDesactivarVisible(false)}>
            Cancelar
          </CButton>
          <CButton color="danger" onClick={handleConfirmDesactivar}>
            Desactivar
          </CButton>
        </CModalFooter>
      </CModal>
    </CRow>
  )
}

export default EmployeeAdmin
