import React, { useState, useEffect } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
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
  CAvatar,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilPlus,
  cilMinus,
  cilPencil,
  cilUser,
  cilHome,
  cilBan,
  cilCheckCircle,
  cilWarning,
  cilInfo,
} from '@coreui/icons'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../components/common/FilaExpandibleGenerica'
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
  const { token, empresa } = useSession()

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
  const [busquedaSucDisponibles, setBusquedaSucDisponibles] = useState('')
  const [busquedaSucAsignadas, setBusquedaSucAsignadas] = useState('')

  const [alertasTeclado, setAlertasTeclado] = useState({})

  const handleValidacionEstricta = (e, field, validator, forceUpper = true) => {
    const valFinal = forceUpper ? toUpperCaseText(e.target.value) : e.target.value

    if (valFinal === '' || validator(valFinal)) {
      setFormData({ ...formData, [field]: valFinal })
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

  const misAcciones = [
    {
      id: 'editar',
      icono: cilPencil,
      color: 'info',
      title: 'Editar datos',
      onClick: (row) => handleEditar(row),
    },
    {
      id: 'sucursales',
      icono: cilHome,
      color: 'success',
      title: 'Asignar sucursales',
      onClick: (row) => handleAbrirSucursales(row),
    },
    {
      id: 'desactivar',
      icono: cilBan,
      color: 'danger',
      title: 'Desactivar Empleado',
      show: (row) => row.activo,
      onClick: (row) => handleDesactivarClick(row),
    },
  ]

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
    setBusquedaSucDisponibles('')
    setBusquedaSucAsignadas('')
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

  const ExpandedComponent = ({ data }) => (
    <FilaExpandibleGenerica>
      <CRow>
        <CCol md={6}>
          <p className="mb-1">
            <strong>Dirección:</strong> {data.direccion || 'No especificada'}
          </p>
          <p className="mb-1">
            <strong>Teléfono:</strong> {data.telefono || 'No especificado'}
          </p>
          <p className="mb-0">
            <strong>Email:</strong> {data.email || 'No especificado'}
          </p>
          <p className="mb-1">
            <strong>Sesion Activa:</strong> {data.sesion_activa ? 'Activa' : 'Inactiva'}
          </p>
        </CCol>
        <CCol md={6}>
          <p className="mb-1">
            <strong>Fecha Nacimiento:</strong> {data.fecha_nacimiento || 'No especificada'}
          </p>
          <p className="mb-1">
            <strong>Fecha Ingreso:</strong> {data.fecha_ingreso || 'No especificada'}
          </p>
          <p className="mb-0">
            <strong>Fecha Cese:</strong> {data.fecha_cese || 'No especificada'}
          </p>
          <p className="mb-0">
            <strong>Auditoria:</strong> {data.creado_por || 'No especificado'} -{' '}
            {data.actualizado_por || 'No especificado'}
          </p>
        </CCol>
      </CRow>
    </FilaExpandibleGenerica>
  )

  const columns = [
    {
      name: 'Código',
      selector: (row) => row.codigo_empleado,
      sortable: true,
      minWidth: '140px',
      cell: (row) => (
        <CBadge color="secondary" style={{ fontSize: '0.9rem', letterSpacing: '0.5px', padding: '0.4em 0.6em' }}>
          {row.codigo_empleado}
        </CBadge>
      ),
    },
    {
      name: 'Empleado',
      selector: (row) => row.apellidos + ' ' + row.nombres,
      sortable: true,
      grow: 1.5,
      minWidth: '250px',
      cell: (row) => (
        <div className="d-flex align-items-center gap-2">
          <CAvatar
            src={
              row.foto_url ||
              // 'https://stolgrlhxpdicejcprtk.supabase.co/storage/v1/object/public/avatars/panterita.jpg'
              'https://stolgrlhxpdicejcprtk.supabase.co/storage/v1/object/public/avatars/green_1.png'
            }
            size="sm"
            style={{ width: '36px', height: '36px' }}
            className="border shadow-sm"
          />
          <span>
            {row.apellidos}, {row.nombres}
          </span>
        </div>
      ),
    },
    {
      name: 'Documento',
      selector: (row) => row.numero_documento,
      sortable: true,
      cell: (row) => (
        <span>
          <span className="text-muted small">{row.tipo_documento}:</span> {row.numero_documento}
        </span>
      ),
    },
    {
      name: 'Cargo',
      selector: (row) => row.cargo,
      sortable: true,
      cell: (row) => (
        <span className="small">
          {row.cargo || (
            <span className="text-muted">
              <em>No asignado</em>
            </span>
          )}
        </span>
      ),
    },

    {
      name: 'F.Ingreso',
      selector: (row) => row.fecha_ingreso,
      sortable: true,
      cell: (row) => <span className="small">{row.fecha_ingreso}</span>,
    },
    {
      name: 'Salario',
      selector: (row) => parseFloat(row.salario || 0),
      sortable: true,
      cell: (row) => (
        <span className="small text-nowrap">${parseFloat(row.salario || 0).toFixed(2)}</span>
      ),
    },
    {
      name: 'Rol',
      selector: (row) => row.rol,
      sortable: true,
      cell: (row) => (
        <CBadge
          color={row.rol === 'ADMIN' ? 'danger' : row.rol === 'SUPERVISOR' ? 'warning' : 'info'}
        >
          {row.rol}
        </CBadge>
      ),
    },
    {
      name: 'Estado',
      selector: (row) => row.activo,
      sortable: true,
      cell: (row) => (
        <CBadge color={row.activo ? 'success' : 'secondary'}>
          {row.activo ? 'Activo' : 'Inactivo'}
        </CBadge>
      ),
    },
  ]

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
            {error && !modalEmpleadoVisible && !modalSucursalesVisible && (
              <CAlert
                color="danger"
                dismissible
                onClose={() => setError('')}
                className="d-flex align-items-center shadow-sm mb-3"
              >
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" size="lg" />
                <div>{error}</div>
              </CAlert>
            )}
            {success && (
              <CAlert
                color="success"
                dismissible
                onClose={() => setSuccess('')}
                className="d-flex align-items-center shadow-sm mb-3"
              >
                <CIcon icon={cilCheckCircle} className="me-2 flex-shrink-0" size="lg" />
                <div>{success}</div>
              </CAlert>
            )}
            <DataTableGenerico
              columns={columns}
              data={empleados}
              cargando={loading}
              buscador={true}
              exportar={true}
              nombreExportacion="empleados_reporte"
              mostrarNumeracion={true}
              accionesFila={misAcciones}
              maxColumnasAcciones={3}
              paginationPerPage={15}
              expandableRows
              expandableRowsComponent={ExpandedComponent}
              noDataText="No se encontraron empleados."
            />
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal de Crear / Editar Empleado */}
      <CModal
        visible={modalEmpleadoVisible}
        onClose={() => {
          setModalEmpleadoVisible(false)
          setError('')
        }}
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
              <CAlert
                color="danger"
                dismissible
                onClose={() => setError('')}
                className="d-flex align-items-center shadow-sm mb-3"
              >
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" size="lg" />
                <div>{error}</div>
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
                      handleValidacionEstricta(e, 'codigo_empleado', isPartialEmployeeCode, false)
                    }
                    invalid={
                      alertasTeclado.codigo_empleado ||
                      (formData.codigo_empleado !== '' &&
                        !isValidEmployeeCode(formData.codigo_empleado))
                    }
                    feedbackInvalid="Código inválido: Usa letras, números, '-' o '_'. No inicies ni termines con caracteres especiales."
                    placeholder="Ej. JQUISPE"
                    maxLength={20}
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
        onClose={() => {
          setModalSucursalesVisible(false)
          setError('')
          setBusquedaSucDisponibles('')
          setBusquedaSucAsignadas('')
        }}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle className="d-flex flex-wrap align-items-center gap-2">
            <span>
              Sucursales de {empleadoSeleccionado?.nombres} {empleadoSeleccionado?.apellidos}
            </span>
            {empresa && (
              <CBadge color="info" className="fw-normal">
                Empresa: {empresa}
              </CBadge>
            )}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGuardarSucursales}>
          <CModalBody>
            {error && (
              <CAlert
                color="danger"
                dismissible
                onClose={() => setError('')}
                className="d-flex align-items-center shadow-sm mb-3"
              >
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" size="lg" />
                <div>{error}</div>
              </CAlert>
            )}

            {empleadoSeleccionado?.rol === 'ADMIN' && (
              <CAlert color="info" className="d-flex align-items-center shadow-sm mb-3">
                <CIcon icon={cilInfo} className="me-2 flex-shrink-0" size="lg" />
                <div>
                  <strong>Nota:</strong> Los administradores tienen acceso a todas las sucursales por
                  defecto. No es necesario asignarlas manualmente.
                </div>
              </CAlert>
            )}

            {empleadoSeleccionado?.rol === 'OPERADOR' && (
              <CAlert color="warning" className="d-flex align-items-center shadow-sm mb-3">
                <CIcon icon={cilWarning} className="me-2 flex-shrink-0" size="lg" />
                <div>
                  <strong>Atención:</strong> A los operadores se les remueven las sucursales por
                  defecto al cambiar de rol. Deberá asignarlas manualmente.
                </div>
              </CAlert>
            )}

            <CRow>
              {/* Columna de Disponibles */}
              <CCol md={6}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="text-primary mb-0">
                    Sucursales Disponibles ({sucursalesDisponibles.filter((suc) => !sucursalesAsignadas.includes(suc.id_sucursal)).length})
                  </h6>
                </div>
                <div className="mb-2 position-relative">
                  <CFormInput
                    size="sm"
                    placeholder="Buscar disponible..."
                    value={busquedaSucDisponibles}
                    onChange={(e) => setBusquedaSucDisponibles(e.target.value)}
                    disabled={empleadoSeleccionado?.rol === 'ADMIN'}
                  />
                  {busquedaSucDisponibles && (
                    <button
                      type="button"
                      className="btn btn-sm text-muted position-absolute end-0 top-50 translate-middle-y me-1 p-0 border-0 bg-transparent"
                      style={{ fontSize: '1rem', lineHeight: 1 }}
                      onClick={() => setBusquedaSucDisponibles('')}
                      title="Limpiar búsqueda"
                    >
                      ×
                    </button>
                  )}
                </div>
                <div
                  className="border rounded p-2"
                  style={{ maxHeight: '300px', overflowY: 'auto' }}
                >
                  {sucursalesDisponibles
                    .filter((suc) => !sucursalesAsignadas.includes(suc.id_sucursal))
                    .filter((suc) => {
                      if (!busquedaSucDisponibles.trim()) return true
                      const term = busquedaSucDisponibles.toLowerCase()
                      return (
                        suc.nombre?.toLowerCase().includes(term) ||
                        suc.direccion?.toLowerCase().includes(term)
                      )
                    }).length === 0 ? (
                    <div className="text-muted small p-2 text-center">
                      {busquedaSucDisponibles.trim()
                        ? 'No se encontraron sucursales disponibles que coincidan.'
                        : 'No hay sucursales disponibles.'}
                    </div>
                  ) : (
                    sucursalesDisponibles
                      .filter((suc) => !sucursalesAsignadas.includes(suc.id_sucursal))
                      .filter((suc) => {
                        if (!busquedaSucDisponibles.trim()) return true
                        const term = busquedaSucDisponibles.toLowerCase()
                        return (
                          suc.nombre?.toLowerCase().includes(term) ||
                          suc.direccion?.toLowerCase().includes(term)
                        )
                      })
                      .map((suc) => (
                        <div
                          key={suc.id_sucursal}
                          className="d-flex justify-content-between align-items-center p-2 border-bottom"
                        >
                          <div>
                            <div className="fw-semibold small">{suc.nombre}</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                              {suc.direccion || 'Sin dirección'}
                            </div>
                          </div>
                          <CButton
                            color="light"
                            size="sm"
                            className="text-success rounded-circle p-1 ms-2"
                            title="Asignar"
                            onClick={() => handleSucursalCheckboxChange(suc.id_sucursal)}
                            disabled={empleadoSeleccionado?.rol === 'ADMIN'}
                          >
                            <CIcon icon={cilPlus} />
                          </CButton>
                        </div>
                      ))
                  )}
                </div>
              </CCol>

              {/* Columna de Asignadas */}
              <CCol md={6}>
                <div className="d-flex justify-content-between align-items-center mb-2 mt-3 mt-md-0">
                  <h6 className="text-success mb-0">
                    Sucursales Asignadas ({sucursalesAsignadas.length})
                  </h6>
                </div>
                <div className="mb-2 position-relative">
                  <CFormInput
                    size="sm"
                    placeholder="Buscar asignada..."
                    value={busquedaSucAsignadas}
                    onChange={(e) => setBusquedaSucAsignadas(e.target.value)}
                    disabled={empleadoSeleccionado?.rol === 'ADMIN'}
                  />
                  {busquedaSucAsignadas && (
                    <button
                      type="button"
                      className="btn btn-sm text-muted position-absolute end-0 top-50 translate-middle-y me-1 p-0 border-0 bg-transparent"
                      style={{ fontSize: '1rem', lineHeight: 1 }}
                      onClick={() => setBusquedaSucAsignadas('')}
                      title="Limpiar búsqueda"
                    >
                      ×
                    </button>
                  )}
                </div>
                <div
                  className="border rounded p-2"
                  style={{ maxHeight: '300px', overflowY: 'auto' }}
                >
                  {sucursalesDisponibles
                    .filter((suc) => sucursalesAsignadas.includes(suc.id_sucursal))
                    .filter((suc) => {
                      if (!busquedaSucAsignadas.trim()) return true
                      const term = busquedaSucAsignadas.toLowerCase()
                      return (
                        suc.nombre?.toLowerCase().includes(term) ||
                        suc.direccion?.toLowerCase().includes(term)
                      )
                    }).length === 0 ? (
                    <div className="text-muted small p-2 text-center">
                      {busquedaSucAsignadas.trim()
                        ? 'No se encontraron sucursales asignadas que coincidan.'
                        : 'Aún no hay sucursales asignadas.'}
                    </div>
                  ) : (
                    sucursalesDisponibles
                      .filter((suc) => sucursalesAsignadas.includes(suc.id_sucursal))
                      .filter((suc) => {
                        if (!busquedaSucAsignadas.trim()) return true
                        const term = busquedaSucAsignadas.toLowerCase()
                        return (
                          suc.nombre?.toLowerCase().includes(term) ||
                          suc.direccion?.toLowerCase().includes(term)
                        )
                      })
                      .map((suc) => (
                        <div
                          key={suc.id_sucursal}
                          className="d-flex justify-content-between align-items-center p-2 border-bottom"
                        >
                          <div>
                            <div className="fw-semibold small">{suc.nombre}</div>
                            <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                              {suc.direccion || 'Sin dirección'}
                            </div>
                          </div>
                          <CButton
                            color="light"
                            size="sm"
                            className="text-danger rounded-circle p-1 ms-2"
                            title="Remover"
                            onClick={() => handleSucursalCheckboxChange(suc.id_sucursal)}
                            disabled={empleadoSeleccionado?.rol === 'ADMIN'}
                          >
                            <CIcon icon={cilMinus} />
                          </CButton>
                        </div>
                      ))
                  )}
                </div>
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton
              color="secondary"
              type="button"
              onClick={() => {
                setModalSucursalesVisible(false)
                setBusquedaSucDisponibles('')
                setBusquedaSucAsignadas('')
              }}
            >
              Cancelar
            </CButton>
            <CButton
              color="primary"
              type="submit"
              disabled={sucursalesDisponibles.length === 0 || empleadoSeleccionado?.rol === 'ADMIN'}
            >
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
