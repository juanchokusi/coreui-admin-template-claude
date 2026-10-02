import React, { useState, useEffect, useCallback } from 'react'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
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
  CFormSwitch,
  CFormSelect,
  } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilBan, cilPaint } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { branchService } from '../../services/branchService'
import { themeService } from '../../services/themeService'
import {
  isValidEmployeeCode,
  isValidNameOrLastName,
  isValidAddress,
  isValidPhone,
  isPartialEmployeeCode,
  isPartialNameOrLastName,
  isPartialAddress,
  isPartialPhone,
  toUpperCaseText,
} from '../../utils/validaciones'

const BranchAdmin = () => {
  const { token, rol, id_empresa } = useSession()

  // 1. Estados reactivos
  const [sucursales, setSucursales] = useState([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [modalVisible, setModalVisible] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [themeModalVisible, setThemeModalVisible] = useState(false)
  const [selectedBranchForTheme, setSelectedBranchForTheme] = useState(null)
  const [selectedThemeSlug, setSelectedThemeSlug] = useState('')
  const [isSavingTheme, setIsSavingTheme] = useState(false)

  // Estado para el formulario de la sucursal
  const [formData, setFormData] = useState({
    id_sucursal: null,
    codigo: '',
    nombre: '',
    direccion: '',
    telefono: '',
    activo: true,
  })

  // Estado para la confirmación de desactivación
  const [desactivarModalVisible, setDesactivarModalVisible] = useState(false)
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState(null)

  // 2. Cargar listado de sucursales
  const cargarSucursales = useCallback(async () => {
    if (!token) return
    try {
      setLoading(true)
      setError('')
      const data = await branchService.listarSucursales(token)
      setSucursales(data)
    } catch (err) {
      setError(err.message || 'Error al cargar sucursales.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        cargarSucursales()
      }
    })
    return () => {
      active = false
    }
  }, [cargarSucursales])

  // 3. Filtrar sucursales por búsqueda
  const sucursalesFiltradas = sucursales.filter((sucursal) => {
    const termino = busqueda.toLowerCase()
    return (
      (sucursal.nombre || '').toLowerCase().includes(termino) ||
      (sucursal.codigo || '').toLowerCase().includes(termino) ||
      (sucursal.direccion || '').toLowerCase().includes(termino)
    )
  })

  // 4. Preparar formulario para Nueva Sucursal
  const handleNueva = () => {
    setFormData({
      id_sucursal: null,
      codigo: '',
      nombre: '',
      direccion: '',
      telefono: '',
      activo: true,
    })
    setError('')
    setSuccess('')
    setModalVisible(true)
  }

  // 5. Preparar formulario para Editar
  const handleEditar = (sucursal) => {
    setFormData({
      id_sucursal: sucursal.id_sucursal,
      codigo: sucursal.codigo ? sucursal.codigo.trim() : '',
      nombre: sucursal.nombre,
      direccion: sucursal.direccion || '',
      telefono: sucursal.telefono || '',
      activo: sucursal.activo,
    })
    setError('')
    setSuccess('')
    setModalVisible(true)
  }

  // 6. Guardar Cambios (Insert/Update)
  const handleSubmit = async (e) => {
    e.preventDefault()

    const trimmedCodigo = (formData.codigo || '').trim()
    const trimmedNombre = (formData.nombre || '').trim()
    const trimmedDireccion = (formData.direccion || '').trim()
    const trimmedTelefono = (formData.telefono || '').trim()

    if (!trimmedCodigo || !isValidEmployeeCode(trimmedCodigo)) {
      setError('El código de sucursal es obligatorio y debe ser alfanumérico sin espacios.')
      return
    }
    if (!trimmedNombre || !isValidNameOrLastName(trimmedNombre)) {
      setError('El nombre de sucursal es obligatorio y no debe contener caracteres especiales.')
      return
    }
    if (trimmedDireccion && !isValidAddress(trimmedDireccion)) {
      setError('La dirección contiene caracteres no permitidos.')
      return
    }
    if (trimmedTelefono && !isValidPhone(trimmedTelefono)) {
      setError('El teléfono solo debe contener números, letras y el caracter "-".')
      return
    }

    try {
      setError('')
      setSuccess('')
      await branchService.guardarSucursal(token, {
        ...formData,
        codigo: trimmedCodigo,
        nombre: trimmedNombre,
        direccion: trimmedDireccion || null,
        telefono: trimmedTelefono || null,
      })
      setSuccess(
        formData.id_sucursal ? 'Sucursal actualizada con éxito.' : 'Sucursal creada con éxito.',
      )
      setModalVisible(false)
      cargarSucursales()
    } catch (err) {
      setError(err.message || 'Error al guardar la sucursal.')
    }
  }

  // 7. Preparar Desactivación
  const handleDesactivarClick = (sucursal) => {
    setSucursalSeleccionada(sucursal)
    setDesactivarModalVisible(true)
  }

  // 8. Confirmar y Ejecutar Desactivación
  const handleConfirmDesactivar = async () => {
    if (!sucursalSeleccionada) return
    try {
      setError('')
      setSuccess('')
      await branchService.desactivarSucursal(token, sucursalSeleccionada.id_sucursal)
      setSuccess('Sucursal desactivada con éxito.')
      setDesactivarModalVisible(false)
      cargarSucursales()
    } catch (err) {
      setError(err.message || 'Error al desactivar la sucursal.')
      setDesactivarModalVisible(false)
    }
  }

  // 9. Funciones para Asignar Tema
  const handleOpenThemeModal = (sucursal) => {
    setSelectedBranchForTheme(sucursal)
    setSelectedThemeSlug(sucursal.theme_slug || 'default')
    setThemeModalVisible(true)
  }

  const handleSaveTheme = async () => {
    try {
      setIsSavingTheme(true)
      const themeToSave = selectedThemeSlug === 'default' ? null : selectedThemeSlug
      await themeService.setSucursalTheme(token, selectedBranchForTheme.id_sucursal, themeToSave)
      setSuccess('Tema visual asignado exitosamente.')
      setThemeModalVisible(false)
      cargarSucursales()
    } catch (err) {
      setError('Error al asignar el tema.')
    } finally {
      setIsSavingTheme(false)
    }
  }

  const bootswatchThemes = [
    { value: 'default', label: 'Default (CoreUI)' },
    { value: 'cosmo', label: 'Cosmo' },
    { value: 'flatly', label: 'Flatly' },
    { value: 'journal', label: 'Journal' },
    { value: 'litera', label: 'Litera' },
    { value: 'lumen', label: 'Lumen' },
    { value: 'lux', label: 'Lux' },
    { value: 'minty', label: 'Minty' },
    { value: 'pulse', label: 'Pulse' },
    { value: 'quartz', label: 'Quartz' },
    { value: 'simplex', label: 'Simplex' },
    { value: 'sketchy', label: 'Sketchy' },
    { value: 'solar', label: 'Solar' },
    { value: 'yeti', label: 'Yeti' },
    { value: 'zephyr', label: 'Zephyr' },
  ]

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <strong>Administración de Sucursales</strong>
            <CButton color="primary" size="sm" onClick={handleNueva}>
              <CIcon icon={cilPlus} className="me-2" />
              Nueva Sucursal
            </CButton>
          </CCardHeader>
          <CCardBody>
            {error && <AutoDismissAlert color="danger" dismissible onClose={() => setError('')}>{error}</AutoDismissAlert>}
            {success && (
              <AutoDismissAlert color="success" dismissible onClose={() => setSuccess('')}>
                {success}
              </AutoDismissAlert>
            )}

            {/* Buscador */}
            <div className="mb-3 col-md-4">
              <CFormInput
                type="text"
                placeholder="Buscar por código, nombre o dirección..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="text-center py-5">Cargando sucursales...</div>
            ) : (
              <CTable align="middle" className="mb-0 border" hover responsive>
                <CTableHead className="text-nowrap tile-header">
                  <CTableRow>
                    <CTableHeaderCell>Código</CTableHeaderCell>
                    <CTableHeaderCell>Nombre</CTableHeaderCell>
                    <CTableHeaderCell>Dirección</CTableHeaderCell>
                    <CTableHeaderCell>Teléfono</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Tema</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Estado</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Auditoría</CTableHeaderCell>
                    <CTableHeaderCell className="text-center">Acciones</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {sucursalesFiltradas.map((sucursal) => (
                    <CTableRow key={sucursal.id_sucursal}>
                      <CTableDataCell>{sucursal.codigo}</CTableDataCell>
                      <CTableDataCell>
                        <strong>{sucursal.nombre}</strong>
                      </CTableDataCell>
                      <CTableDataCell>{sucursal.direccion || '-'}</CTableDataCell>
                      <CTableDataCell>{sucursal.telefono || '-'}</CTableDataCell>
                      <CTableDataCell className="text-center">
                        <CBadge color={sucursal.theme_slug ? 'info' : 'secondary'}>
                          {sucursal.theme_slug ? sucursal.theme_slug.toUpperCase() : 'DEFAULT'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell className="text-center">
                        <CBadge color={sucursal.activo ? 'success' : 'danger'}>
                          {sucursal.activo ? 'Activo' : 'Inactivo'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell className="text-center">
                        <div
                          className="small text-muted text-nowrap"
                          style={{ fontSize: '0.75rem' }}
                        >
                          <div>
                            <strong>C:</strong> {sucursal.creado_por || 'Sistema'}
                          </div>
                          <div>
                            <strong>M:</strong> {sucursal.actualizado_por || '-'}
                          </div>
                        </div>
                      </CTableDataCell>
                      <CTableDataCell className="text-center">
                        <CButton
                          color="info"
                          size="sm"
                          variant="outline"
                          className="me-2"
                          onClick={() => handleEditar(sucursal)}
                        >
                          <CIcon icon={cilPencil} />
                        </CButton>
                        {(rol === 'ADMIN' || rol === 'SUPERVISOR') && (
                          <CButton
                            color="dark"
                            size="sm"
                            variant="outline"
                            className="me-2"
                            title="Asignar Tema"
                            onClick={() => handleOpenThemeModal(sucursal)}
                          >
                            <CIcon icon={cilPaint} />
                          </CButton>
                        )}
                        {sucursal.activo && (
                          <CButton
                            color="danger"
                            size="sm"
                            variant="outline"
                            onClick={() => handleDesactivarClick(sucursal)}
                          >
                            <CIcon icon={cilBan} />
                          </CButton>
                        )}
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                  {sucursalesFiltradas.length === 0 && (
                    <CTableRow>
                      <CTableDataCell colSpan="8" className="text-center py-4 text-muted">
                        No se encontraron sucursales.
                      </CTableDataCell>
                    </CTableRow>
                  )}
                </CTableBody>
              </CTable>
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal Formulario */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)} alignment="center">
        <CModalHeader>
          <CModalTitle>{formData.id_sucursal ? 'Editar Sucursal' : 'Nueva Sucursal'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            <div className="mb-3">
              <CFormLabel htmlFor="codigo">Código (Hasta 12 caracteres)</CFormLabel>
              <CFormInput
                type="text"
                id="codigo"
                maxLength="12"
                value={formData.codigo}
                onChange={(e) => {
                  const val = toUpperCaseText(e.target.value)
                  if (isPartialEmployeeCode(val)) {
                    setFormData({ ...formData, codigo: val })
                  }
                }}
                invalid={formData.codigo !== '' && !isValidEmployeeCode(formData.codigo)}
                feedbackInvalid="El código debe ser alfanumérico y no contener espacios ni caracteres especiales."
                required
              />
            </div>
            <div className="mb-3">
              <CFormLabel htmlFor="nombre">Nombre</CFormLabel>
              <CFormInput
                type="text"
                id="nombre"
                value={formData.nombre}
                onChange={(e) => {
                  const val = toUpperCaseText(e.target.value)
                  if (isPartialNameOrLastName(val)) {
                    setFormData({ ...formData, nombre: val })
                  }
                }}
                invalid={formData.nombre !== '' && !isValidNameOrLastName(formData.nombre)}
                feedbackInvalid="El nombre no debe contener caracteres especiales y debe tener espacios intermedios limpios."
                required
              />
            </div>
            <div className="mb-3">
              <CFormLabel htmlFor="direccion">Dirección</CFormLabel>
              <CFormInput
                type="text"
                id="direccion"
                value={formData.direccion}
                onChange={(e) => {
                  const val = toUpperCaseText(e.target.value)
                  if (isPartialAddress(val)) {
                    setFormData({ ...formData, direccion: val })
                  }
                }}
                invalid={formData.direccion !== '' && !isValidAddress(formData.direccion)}
                feedbackInvalid="Solo letras, números y caracteres especiales permitidos (- / . : # °)."
              />
            </div>
            <div className="mb-3">
              <CFormLabel htmlFor="telefono">Teléfono</CFormLabel>
              <CFormInput
                type="text"
                id="telefono"
                maxLength="12"
                value={formData.telefono}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialPhone(val)) {
                    setFormData({ ...formData, telefono: val })
                  }
                }}
                invalid={formData.telefono !== '' && !isValidPhone(formData.telefono)}
                feedbackInvalid="Solo números de 9 a 12 dígitos."
              />
            </div>
            <div className="mb-3">
              <CFormSwitch
                id="activo"
                label="Sucursal Activa"
                checked={formData.activo}
                onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
              />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit">
              Guardar
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
      {/* Modal de Confirmación de Desactivación */}
      <CModal
        visible={desactivarModalVisible}
        onClose={() => setDesactivarModalVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Confirmar Desactivación</CModalTitle>
        </CModalHeader>
        <CModalBody>
          ¿Está seguro de desactivar la sucursal <strong>{sucursalSeleccionada?.nombre}</strong>?
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setDesactivarModalVisible(false)}>
            Cancelar
          </CButton>
          <CButton color="danger" onClick={handleConfirmDesactivar}>
            Desactivar
          </CButton>
        </CModalFooter>
      </CModal>
      
      {/* Modal para Asignar Tema */}
      <CModal visible={themeModalVisible} onClose={() => setThemeModalVisible(false)} size="lg">
        <CModalHeader closeButton>
          <CModalTitle>Asignar Tema Visual a la Sucursal</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p>
            Selecciona un tema visual para la sucursal <strong>{selectedBranchForTheme?.nombre}</strong>. 
            El tema afectará los colores principales (primary, success, danger, etc.) en tiempo real para todos los usuarios en esta sucursal (salvo si configuraron un override personal).
          </p>
          
          <div className="mb-4">
            <CFormSelect 
              value={selectedThemeSlug} 
              onChange={(e) => setSelectedThemeSlug(e.target.value)}
            >
              {bootswatchThemes.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </CFormSelect>
          </div>

          <div 
            className="p-4 border rounded" 
            data-theme={selectedThemeSlug === 'default' ? null : selectedThemeSlug}
            style={{ 
              backgroundColor: 'var(--cui-body-bg, #fff)', 
              color: 'var(--cui-body-color, #333)'
            }}
          >
            <h5>Vista Previa del Tema ({selectedThemeSlug.toUpperCase()})</h5>
            <div className="d-flex gap-2 mb-3 mt-3">
              <CButton color="primary">Primary</CButton>
              <CButton color="secondary">Secondary</CButton>
              <CButton color="success">Success</CButton>
              <CButton color="danger">Danger</CButton>
              <CButton color="info">Info</CButton>
            </div>
            <div className="p-3 mb-2" style={{ backgroundColor: 'var(--cui-primary)', color: '#fff', borderRadius: '4px' }}>
              Este es un bloque utilizando el color primary actual.
            </div>
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" variant="ghost" onClick={() => setThemeModalVisible(false)}>
            Cancelar
          </CButton>
          <CButton color="primary" onClick={handleSaveTheme} disabled={isSavingTheme}>
            {isSavingTheme ? 'Guardando...' : 'Guardar Tema'}
          </CButton>
        </CModalFooter>
      </CModal>
    </CRow>
  )
}

export default BranchAdmin
