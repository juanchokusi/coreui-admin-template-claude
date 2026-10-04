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
  CInputGroup,
  CInputGroupText,
} from '@coreui/react'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import CIcon from '@coreui/icons-react'
import * as iconSet from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { menuService } from '../../services/menuService'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'

const MenuAdmin = () => {
  const { token } = useSession()

  // 1. Estados reactivos del CRUD
  const [opciones, setOpciones] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })

  const [confirmModalVisible, setConfirmModalVisible] = useState(false)
  const [itemToDelete, setItemToDelete] = useState(null)

  const mostrarAlerta = (color, message) => {
    setAlertConfig({ visible: true, color, message })
    setTimeout(() => {
      setAlertConfig({ visible: false, color: 'primary', message: '' })
    }, 5000)
  }

  // Estado para el formulario (edición o creación)
  const [formData, setFormData] = useState({
    id_opcion: null,
    codigo: '',
    nombre: '',
    ruta: '',
    icono: 'cilPuzzle',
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
      mostrarAlerta('danger', err.message || 'Error al cargar los menús')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarOpciones()
  }, [token])

  // 3. Manejo de borrado
  const handleEliminarClick = (idOpcion) => {
    setItemToDelete(idOpcion)
    setConfirmModalVisible(true)
  }

  const handleConfirmEliminar = async () => {
    if (!itemToDelete) return
    try {
      await menuService.eliminarOpcion(token, itemToDelete)
      mostrarAlerta('success', 'Opción eliminada con éxito.')
      cargarOpciones() // Recargar lista
    } catch (err) {
      mostrarAlerta('danger', err.message || 'Error al eliminar')
    } finally {
      setConfirmModalVisible(false)
      setItemToDelete(null)
    }
  }

  // 4. Preparar formulario para nuevo
  const handleNuevo = () => {
    setFormData({
      id_opcion: null,
      codigo: '',
      nombre: '',
      ruta: '',
      icono: 'cilFolder',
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
      icono: opcion.icono || 'cilPuzzle',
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
      mostrarAlerta('danger', 'Por favor complete los campos obligatorios: Nombre y Código.')
      return
    }
    try {
      await menuService.guardarOpcion(token, formData)
      mostrarAlerta(
        'success',
        formData.id_opcion ? 'Opción actualizada con éxito.' : 'Opción creada con éxito.',
      )
      setModalVisible(false)
      cargarOpciones() // Recargar lista
    } catch (err) {
      mostrarAlerta('danger', err.message || 'Error al guardar')
    }
  }

  // Filtrar posibles padres (solo elementos raíz y que no sean la misma opción)
  const posiblesPadres = opciones.filter(
    (opc) => !opc.id_padre && opc.id_opcion !== formData.id_opcion,
  )

  const rolesDisponibles = ['ADMIN', 'SUPERVISOR', 'OPERADOR']

  const iconosDisponibles = [
    { value: 'cilSpeedometer', label: 'Dashboard' },
    { value: 'cilBuilding', label: 'Empresa' },
    { value: 'cilHome', label: 'Sucursal' },
    { value: 'cilUser', label: 'Empleado' },
    { value: 'cilPeople', label: 'Personas / Equipo' },
    { value: 'cilFingerprint', label: 'Huella' },
    { value: 'cilCalendar', label: 'Calendario' },
    { value: 'cilWallet', label: 'Pagos / Billetera' },
    { value: 'cilBank', label: 'Banco' },
    { value: 'cilMoney', label: 'Dinero' },
    { value: 'cilCash', label: 'Efectivo' },
    { value: 'cilCreditCard', label: 'Tarjeta de Crédito' },
    { value: 'cilChartPie', label: 'Gráficos (Pastel)' },
    { value: 'cilChart', label: 'Gráficos (Barras)' },
    { value: 'cilShieldAlt', label: 'Seguridad' },
    { value: 'cilSettings', label: 'Configuración' },
    { value: 'cilTruck', label: 'Transporte / Logística' },
    { value: 'cilBarcode', label: 'Código de Barras' },
    { value: 'cilBriefcase', label: 'Maletín / Portafolio' },
    { value: 'cilDescription', label: 'Documento / Descripción' },
    { value: 'cilFile', label: 'Archivo' },
    { value: 'cilFolder', label: 'Carpeta' },
    { value: 'cilFolderOpen', label: 'Carpeta Abierta' },
    { value: 'cilList', label: 'Lista' },
    { value: 'cilTags', label: 'Etiquetas / Categorías' },
    { value: 'cilCart', label: 'Carrito de Compras' },
    { value: 'cilNotes', label: 'Notas' },
    { value: 'cilCalculator', label: 'Calculadora' },
    { value: 'cilEnvelopeOpen', label: 'Correo' },
    { value: 'cilInbox', label: 'Bandeja de Entrada' },
    { value: 'cilStar', label: 'Favorito / Estrella' },
    { value: 'cilPrint', label: 'Impresora' },
    { value: 'cilLaptop', label: 'Computadora / Sistema' },
    { value: 'cilLockLocked', label: 'Candado Cerrado' },
    { value: 'cilLockUnlocked', label: 'Candado Abierto' },
    { value: 'cilCloud', label: 'Nube' },
    { value: 'cilShare', label: 'Compartir' },
    { value: 'cilTerminal', label: 'Terminal / Consola' },
    { value: 'cilIndustry', label: 'Industria / Fábrica' },
    { value: 'cilAddressBook', label: 'Libreta de Contactos' },
    { value: 'cilStorage', label: 'Almacenamiento / BD' },
    { value: 'cilBook', label: 'Libro / Manual' },
    { value: 'cilTransfer', label: 'Transferencia' },
    { value: 'cilTask', label: 'Tareas' },
    { value: 'cilListRich', label: 'Lista Detallada' },
    { value: 'cilMap', label: 'Mapa / Ubicación' },
    { value: 'cilSpreadsheet', label: 'Hoja de Cálculo' },
    { value: 'cilEnvelopeLetter', label: 'Carta' },
    { value: 'cilBell', label: 'Notificación' },
    { value: 'cilCheckCircle', label: 'Aprobación / Check' },
  ]

  // Función segura para renderizar el icono desde el set importado
  const renderIcono = (iconName) => {
    const icon = iconSet[iconName]
    return icon ? <CIcon icon={icon} /> : <CIcon icon={iconSet.cilPuzzle} />
  }

  return (
    <>
      {alertConfig.visible && (
        <AutoDismissAlert
          color={alertConfig.color}
          dismissible
          onClose={() => setAlertConfig({ ...alertConfig, visible: false })}
          className="mb-3"
        >
          {alertConfig.message}
        </AutoDismissAlert>
      )}
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4 shadow-sm border-0">
            <CCardHeader className="d-flex justify-content-between align-items-center py-3">
              <h5 className="mb-0 text-primary">
                <CIcon icon={iconSet.cilFolderOpen} className="me-2" />
                Administración de Opciones de Menú
              </h5>
              <CButton color="primary" onClick={handleNuevo}>
                <CIcon icon={iconSet.cilPlus} className="me-1" /> Nueva Opción
              </CButton>
            </CCardHeader>
            <CCardBody>
              {loading ? (
                <div className="text-center py-4">Cargando menús...</div>
              ) : (
                <div
                  style={{ maxHeight: 'calc(100vh - 280px)', minHeight: '300px', overflow: 'auto' }}
                >
                  <DataTableGenerico
                    columns={[
                      {
                        name: 'Nombre',
                        selector: (row) => row.nombre,
                        sortable: true,
                        cell: (row) => {
                          const esHijo = !!row.id_padre
                          return (
                            <span className={esHijo ? 'ps-4 text-muted' : 'fw-semibold'}>
                              {esHijo ? '↳ ' : ''}
                              {row.nombre}
                            </span>
                          )
                        },
                      },
                      {
                        name: 'Menú Superior',
                        selector: (row) => row.id_padre,
                        sortable: true,
                        cell: (row) =>
                          row.id_padre ? (
                            <CBadge color="light" className="text-dark border">
                              {opciones.find((o) => o.id_opcion === row.id_padre)?.nombre ||
                                'Desconocido'}
                            </CBadge>
                          ) : (
                            <span className="text-muted small">
                              <em>Menú Raíz (Cabecera)</em>
                            </span>
                          ),
                      },
                      {
                        name: 'Código',
                        selector: (row) => row.codigo,
                        sortable: true,
                        cell: (row) => (
                          <small className="text-monospace text-dark bg-transparent border px-1 rounded">
                            {row.codigo}
                          </small>
                        ),
                      },
                      {
                        name: 'Ruta',
                        selector: (row) => row.ruta,
                        sortable: true,
                        cell: (row) => row.ruta || <em className="text-muted">(Grupo)</em>,
                      },
                      {
                        name: 'Icono',
                        selector: (row) => row.icono,
                        center: true,
                        cell: (row) => renderIcono(row.icono),
                      },
                      {
                        name: 'Orden',
                        selector: (row) => row.orden,
                        sortable: true,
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
                      {
                        name: 'Roles Permitidos',
                        selector: (row) => row.roles,
                        cell: (row) =>
                          row.roles && row.roles.length > 0 ? (
                            <div>
                              {row.roles.map((rol) => (
                                <CBadge
                                  key={rol}
                                  color="info"
                                  className="me-1 mb-1"
                                  shape="rounded-pill"
                                >
                                  {rol}
                                </CBadge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-danger small">Ninguno (Oculto)</span>
                          ),
                      },
                    ]}
                    data={opciones}
                    cargando={loading}
                    buscador={true}
                    exportar={true}
                    nombreExportacion="menu_opciones_reporte"
                    mostrarNumeracion={true}
                    accionesFila={[
                      {
                        id: 'editar',
                        icono: iconSet.cilPencil,
                        color: 'info',
                        title: 'Editar',
                        onClick: (data) => handleEditar(data),
                      },
                      {
                        id: 'eliminar',
                        icono: iconSet.cilTrash,
                        color: 'danger',
                        title: 'Eliminar',
                        onClick: (data) => handleEliminarClick(data.id_opcion),
                      },
                    ]}
                    paginationPerPage={15}
                    noDataText="No se encontraron opciones de menú."
                  />
                </div>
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
                  <CInputGroup>
                    <CInputGroupText className="bg-light">
                      {renderIcono(formData.icono)}
                    </CInputGroupText>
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
                  </CInputGroup>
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
                  <CFormSwitch
                    id="activo"
                    label="Esta opción de menú está activa y disponible en la navegación."
                    checked={formData.activo}
                    onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                  />
                </CCol>
                <CCol xs={12}>
                  <CFormLabel className="d-block">Roles con Acceso a este menú</CFormLabel>
                  <div className="d-flex gap-3 p-3 rounded">
                    {rolesDisponibles.map((rol) => (
                      <CFormSwitch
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

        {/* Modal de Confirmación de Eliminación */}
        <CModal
          visible={confirmModalVisible}
          onClose={() => setConfirmModalVisible(false)}
          alignment="center"
        >
          <CModalHeader>
            <CModalTitle>Confirmar Eliminación</CModalTitle>
          </CModalHeader>
          <CModalBody>
            ¿Está seguro de eliminar esta opción de menú? Si es una cabecera, se desvincularán sus
            hijos.
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setConfirmModalVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="danger" onClick={handleConfirmEliminar}>
              Eliminar
            </CButton>
          </CModalFooter>
        </CModal>
      </CRow>
    </>
  )
}

export default MenuAdmin
