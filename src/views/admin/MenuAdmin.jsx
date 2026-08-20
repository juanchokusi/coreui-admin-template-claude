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
  CFormCheck,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilTrash, cilFolderOpen } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { menuService } from '../../services/menuService'

const MenuAdmin = () => {
  const { token } = useSession()

  // 1. Estados reactivos del CRUD
  const [opciones, setOpciones] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)

  // Estado para el formulario (edición o creación)
  const [formData, setFormData] = useState({
    id_opcion: null,
    codigo: '',
    nombre: '',
    ruta: '',
    icono: 'Puzzle',
    orden: 0,
    activo: true,
    id_padre: '',
    roles: [],
  })

  // 2. Cargar las opciones al montar el componente o cambiar el token
  const cargarOpciones = async () => {
    if (!token) return
    try {
      setLoading(true)
      const data = await menuService.getTodasLasOpciones(token)
      setOpciones(data)
    } catch (err) {
      alert(err.message || 'Error al cargar los menús')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarOpciones()
  }, [token])

  // 3. Manejo de borrado
  const handleEliminar = async (idOpcion) => {
    if (
      !window.confirm(
        '¿Está seguro de eliminar esta opción de menú? Si es una cabecera, se desvincularán sus hijos.',
      )
    ) {
      return
    }
    try {
      await menuService.eliminarOpcion(token, idOpcion)
      alert('Opción eliminada con éxito.')
      cargarOpciones() // Recargar lista
    } catch (err) {
      alert(err.message || 'Error al eliminar')
    }
  }

  // 4. Preparar formulario para nuevo
  const handleNuevo = () => {
    setFormData({
      id_opcion: null,
      codigo: '',
      nombre: '',
      ruta: '',
      icono: 'Puzzle',
      orden: opciones.length * 10 + 10, // autogenerar orden estimado
      activo: true,
      id_padre: '',
      roles: ['ADMIN'], // rol admin asignado por defecto
    })
    setModalVisible(true)
  }

  // 5. Preparar formulario para editar
  const handleEditar = (opcion) => {
    setFormData({
      id_opcion: opcion.id_opcion,
      codigo: opcion.codigo,
      nombre: opcion.nombre,
      ruta: opcion.ruta || '',
      icono: opcion.icono || 'Puzzle',
      orden: opcion.orden,
      activo: opcion.activo,
      id_padre: opcion.id_padre || '',
      roles: opcion.roles || [],
    })
    setModalVisible(true)
  }

  // 6. Manejar cambios en los checkboxes de Roles
  const handleRoleChange = (rol) => {
    const currentRoles = [...formData.roles]
    const index = currentRoles.indexOf(rol)
    if (index > -1) {
      currentRoles.splice(index, 1) // Quitar rol
    } else {
      currentRoles.push(rol) // Agregar rol
    }
    setFormData({ ...formData, roles: currentRoles })
  }

  // 7. Enviar formulario (Crear o Editar)
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.codigo || !formData.nombre) {
      alert('Por favor complete los campos obligatorios: Nombre y Código.')
      return
    }
    try {
      await menuService.guardarOpcion(token, formData)
      alert(formData.id_opcion ? 'Opción actualizada con éxito.' : 'Opción creada con éxito.')
      setModalVisible(false)
      cargarOpciones() // Recargar lista
    } catch (err) {
      alert(err.message || 'Error al guardar')
    }
  }

  // Filtrar posibles padres (solo elementos raíz y que no sean la misma opción)
  const posiblesPadres = opciones.filter(
    (opc) => !opc.id_padre && opc.id_opcion !== formData.id_opcion,
  )

  const rolesDisponibles = ['ADMIN', 'SUPERVISOR', 'OPERADOR']

  const iconosDisponibles = [
    { value: 'LayoutDashboard', label: 'Dashboard (cilSpeedometer)' },
    { value: 'Building2', label: 'Empresa (cilBuilding)' },
    { value: 'Store', label: 'Sucursal (cilHome)' },
    { value: 'Users', label: 'Empleados (cilUser)' },
    { value: 'Fingerprint', label: 'Huella (cilFingerprint)' },
    { value: 'CalendarOff', label: 'Calendario (cilCalendar)' },
    { value: 'Wallet', label: 'Pagos (cilWallet)' },
    { value: 'BarChart3', label: 'Gráficos (cilChartPie)' },
    { value: 'ShieldCheck', label: 'Escudo (cilShieldAlt)' },
    { value: 'Settings', label: 'Configuración (cilSettings)' },
  ]

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4 shadow-sm border-0">
          <CCardHeader className="d-flex justify-content-between align-items-center py-3 bg-white">
            <h5 className="mb-0 text-primary">
              <CIcon icon={cilFolderOpen} className="me-2" />
              Administración de Opciones de Menú
            </h5>
            <CButton color="primary" onClick={handleNuevo}>
              <CIcon icon={cilPlus} className="me-1" /> Nueva Opción
            </CButton>
          </CCardHeader>
          <CCardBody>
            {loading ? (
              <div className="text-center py-4">Cargando menús...</div>
            ) : (
              <CTable align="middle" responsive hover className="mb-0">
                <CTableHead className="text-muted fw-semibold">
                  <CTableRow>
                    <CTableHeaderCell>Nombre</CTableHeaderCell>
                    <CTableHeaderCell>Menú Superior</CTableHeaderCell> {/* Nueva cabecera */}
                    <CTableHeaderCell>Código</CTableHeaderCell>
                    <CTableHeaderCell>Ruta</CTableHeaderCell>
                    <CTableHeaderCell>Icono</CTableHeaderCell>
                    <CTableHeaderCell>Orden</CTableHeaderCell>
                    <CTableHeaderCell>Estado</CTableHeaderCell>
                    <CTableHeaderCell>Roles Permitidos</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Acciones</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {opciones.map((opc) => {
                    const esHijo = !!opc.id_padre
                    return (
                      <CTableRow key={opc.id_opcion}>
                        <CTableDataCell className={esHijo ? 'ps-4 text-muted' : 'fw-semibold'}>
                          {esHijo ? '↳ ' : ''}
                          {opc.nombre}
                        </CTableDataCell>
                        <CTableDataCell>
                          {opc.id_padre ? (
                            <CBadge color="light" className="text-dark border">
                              {opciones.find((o) => o.id_opcion === opc.id_padre)?.nombre ||
                                'Desconocido'}
                            </CBadge>
                          ) : (
                            <span className="text-muted small">
                              <em>Menú Raíz (Cabecera)</em>
                            </span>
                          )}
                        </CTableDataCell>
                        <CTableDataCell>
                          <small className="text-monospace bg-light px-1 rounded">
                            {opc.codigo}
                          </small>
                        </CTableDataCell>
                        <CTableDataCell>
                          {opc.ruta || <em className="text-muted">(Grupo)</em>}
                        </CTableDataCell>
                        <CTableDataCell>{opc.icono}</CTableDataCell>
                        <CTableDataCell>{opc.orden}</CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={opc.activo ? 'success' : 'secondary'}>
                            {opc.activo ? 'Activo' : 'Inactivo'}
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell>
                          {opc.roles && opc.roles.length > 0 ? (
                            opc.roles.map((rol) => (
                              <CBadge key={rol} color="info" className="me-1" shape="rounded-pill">
                                {rol}
                              </CBadge>
                            ))
                          ) : (
                            <span className="text-danger small">Ninguno (Oculto)</span>
                          )}
                        </CTableDataCell>
                        <CTableDataCell className="text-center">
                          <CButton color="link" size="sm" onClick={() => handleEditar(opc)}>
                            <CIcon icon={cilPencil} size="sm" />
                          </CButton>
                          <CButton
                            color="link"
                            size="sm"
                            className="text-danger"
                            onClick={() => handleEliminar(opc.id_opcion)}
                          >
                            <CIcon icon={cilTrash} size="sm" />
                          </CButton>
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })}
                </CTableBody>
              </CTable>
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal del Formulario */}
      <CModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle>
            {formData.id_opcion ? 'Editar Opción de Menú' : 'Nueva Opción de Menú'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            <CRow className="g-3">
              <CCol md={6}>
                <CFormLabel htmlFor="nombre">Nombre a mostrar *</CFormLabel>
                <CFormInput
                  type="text"
                  id="nombre"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  placeholder="Ej. Liquidaciones"
                  required
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel htmlFor="codigo">Código Único (Identificador) *</CFormLabel>
                <CFormInput
                  type="text"
                  id="codigo"
                  value={formData.codigo}
                  onChange={(e) =>
                    setFormData({ ...formData, codigo: e.target.value.toUpperCase() })
                  }
                  placeholder="Ej. LIQUIDACIONES"
                  required
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel htmlFor="ruta">Ruta de Navegación (React)</CFormLabel>
                <CFormInput
                  type="text"
                  id="ruta"
                  value={formData.ruta}
                  onChange={(e) => setFormData({ ...formData, ruta: e.target.value })}
                  placeholder="Ej. /liquidaciones (Vacio para grupos cabecera)"
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel htmlFor="id_padre">Menú Superior (Padre)</CFormLabel>
                <CFormSelect
                  id="id_padre"
                  value={formData.id_padre}
                  onChange={(e) => setFormData({ ...formData, id_padre: e.target.value })}
                >
                  <option value="">Ninguno (Es una cabecera principal)</option>
                  {posiblesPadres.map((p) => (
                    <option key={p.id_opcion} value={p.id_opcion}>
                      {p.nombre}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>
              <CCol md={6}>
                <CFormLabel htmlFor="icono">Icono Representativo</CFormLabel>
                <CFormSelect
                  id="icono"
                  value={formData.icono}
                  onChange={(e) => setFormData({ ...formData, icono: e.target.value })}
                >
                  {iconosDisponibles.map((ico) => (
                    <option key={ico.value} value={ico.value}>
                      {ico.label}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>
              <CCol md={6}>
                <CFormLabel htmlFor="orden">Orden de Aparición</CFormLabel>
                <CFormInput
                  type="number"
                  id="orden"
                  value={formData.orden}
                  onChange={(e) => setFormData({ ...formData, orden: e.target.value })}
                  placeholder="Ej. 15"
                />
              </CCol>
              <CCol xs={12}>
                <CFormCheck
                  id="activo"
                  label="Esta opción de menú está activa y disponible en la navegación."
                  checked={formData.activo}
                  onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                />
              </CCol>
              <CCol xs={12}>
                <CFormLabel className="d-block">Roles con Acceso a este menú</CFormLabel>
                <div className="d-flex gap-3 bg-light p-3 rounded">
                  {rolesDisponibles.map((rol) => (
                    <CFormCheck
                      key={rol}
                      id={`rol-${rol}`}
                      label={rol}
                      checked={formData.roles.includes(rol)}
                      onChange={() => handleRoleChange(rol)}
                    />
                  ))}
                </div>
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" type="button" onClick={() => setModalVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit">
              Guardar Cambios
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </CRow>
  )
}

export default MenuAdmin
