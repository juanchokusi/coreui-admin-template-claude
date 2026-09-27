import React, { useState, useEffect } from 'react'
import {
  CSpinner,
  CRow,
  CCol,
  CCard,
  CCardHeader,
  CCardBody,
  CButton,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
  CFormInput,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormLabel,
  CFormSelect,
  CFormSwitch
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilSettings } from '@coreui/icons'

// Importamos nuestro servicio
import { listarTiposTransaccion, guardarTipoTransaccion } from '../../services/tiposTransaccionService'
import { useSession } from '../../hooks/useSession'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'

const AdminTipoTransaccion = () => {
  // 1. Estados Reactivos
  const [tiposTransaccion, setTiposTransaccion] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Reemplazamos sidebarVisible por modalVisible
  const [modalVisible, setModalVisible] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [localError, setLocalError] = useState('')

  const { token } = useSession()

  // Búsqueda y Paginación
  const [searchTerm, setSearchTerm] = useState('')

  // Filtrado local
  const filteredTipos = tiposTransaccion.filter((t) => {
    const term = searchTerm.toLowerCase()
    return (
      t.nombre?.toLowerCase().includes(term) ||
      t.modulo_aplica?.toLowerCase().includes(term) ||
      t.naturaleza?.toLowerCase().includes(term) ||
      t.impacto_saldo?.toLowerCase().includes(term)
    )
  })

  // Estado inicial de nuestro formulario
  const estadoInicial = {
    id_tipo_transaccion: null,
    nombre: '',
    modulo_aplica: 'AMBOS',
    naturaleza: 'INGRESO',
    impacto_saldo: 'EFECTIVO',
    activo: true,
  }

  const [formData, setFormData] = useState(estadoInicial)

  // 2. Cargar listado
  const cargarTiposTransaccion = async () => {
    if (!token) return
    try {
      setLoading(true)
      setError('')
      const data = await listarTiposTransaccion(token)
      setTiposTransaccion(data || [])
    } catch (err) {
      setError('Error al cargar tipos de transacción.')
    } finally {
      setLoading(false)
    }
  }

  // 3. Efecto de montaje (se ejecuta una vez al inicio o cuando cambia el token)
  useEffect(() => {
    cargarTiposTransaccion()
  }, [token])

  // Manejador del formulario
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData({ 
      ...formData, 
      [name]: type === 'checkbox' ? checked : value 
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLocalError('')

    // Validaciones básicas
    if (!formData.nombre.trim()) {
      setLocalError('El nombre es obligatorio.')
      return
    }

    try {
      setIsSaving(true)
      const res = await guardarTipoTransaccion(token, formData)
      
      if (res && res.exito) {
        setModalVisible(false)
        setFormData(estadoInicial)
        cargarTiposTransaccion()
      } else {
        setLocalError(res?.mensaje || 'Error al guardar el tipo de transacción.')
      }
    } catch (err) {
      setLocalError('Error de red o de servidor al guardar.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <strong>Configuración - Tipos de Transacción</strong>
            <CButton color="primary" onClick={() => {
              setFormData(estadoInicial)
              setLocalError('')
              setModalVisible(true)
            }}>
              <CIcon icon={cilPlus} className="me-2" />
              Nuevo Tipo
            </CButton>
          </CCardHeader>
          <CCardBody>
            {error && <div className="text-danger mb-3">{error}</div>}

            <CRow className="mb-3">
              <CCol md={6}>
                <CFormInput
                  type="text"
                  placeholder="Buscar por nombre, módulo, naturaleza..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </CCol>
            </CRow>

            {loading ? (
              <div className="text-center my-5">
                <CSpinner color="primary" variant="grow" />
              </div>
            ) : (
              <CTable hover responsive>
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Nombre</CTableHeaderCell>
                    <CTableHeaderCell>Módulo Aplica</CTableHeaderCell>
                    <CTableHeaderCell>Naturaleza</CTableHeaderCell>
                    <CTableHeaderCell>Impacto Saldo</CTableHeaderCell>
                    <CTableHeaderCell>Estado</CTableHeaderCell>
                    <CTableHeaderCell>Acciones</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {filteredTipos.map((tipo) => (
                    <CTableRow key={tipo.id_tipo_transaccion}>
                      <CTableDataCell>
                        <div className="fw-semibold">
                          <CIcon icon={cilSettings} className="me-2 text-primary" />
                          {tipo.nombre}
                        </div>
                      </CTableDataCell>
                      <CTableDataCell>{tipo.modulo_aplica}</CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={tipo.naturaleza === 'INGRESO' ? 'success' : 'danger'}>
                          {tipo.naturaleza}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>{tipo.impacto_saldo}</CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={tipo.activo ? 'success' : 'secondary'}>
                          {tipo.activo ? 'Activo' : 'Inactivo'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CButton
                          color="info"
                          variant="ghost"
                          size="sm"
                          className="me-2"
                          onClick={() => {
                            setFormData(tipo)
                            setLocalError('')
                            setModalVisible(true)
                          }}
                          title="Editar"
                        >
                          <CIcon icon={cilPencil} />
                        </CButton>
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                  {filteredTipos.length === 0 && (
                    <CTableRow>
                      <CTableDataCell colSpan="6" className="text-center text-muted py-4">
                        No hay tipos de transacción para mostrar.
                      </CTableDataCell>
                    </CTableRow>
                  )}
                </CTableBody>
              </CTable>
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal para Crear/Editar */}
      <CModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle>
            {formData.id_tipo_transaccion ? 'Editar Tipo de Transacción' : 'Nuevo Tipo de Transacción'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            {localError && (
              <AutoDismissAlert color="danger" dismissible onClose={() => setLocalError('')}>
                {localError}
              </AutoDismissAlert>
            )}

            <CRow className="g-3">
              <CCol md={12}>
                <CFormLabel htmlFor="nombre">Nombre del Tipo *</CFormLabel>
                <CFormInput
                  type="text"
                  id="nombre"
                  name="nombre"
                  value={formData.nombre}
                  onChange={handleInputChange}
                  placeholder="Ej. RETIRO DE EFECTIVO"
                  required
                />
              </CCol>

              <CCol md={6}>
                <CFormLabel htmlFor="modulo_aplica">Módulo Aplica</CFormLabel>
                <CFormSelect
                  id="modulo_aplica"
                  name="modulo_aplica"
                  value={formData.modulo_aplica}
                  onChange={handleInputChange}
                >
                  <option value="AGENTE">AGENTE</option>
                  <option value="CUENTA_EMPRESA">CUENTA EMPRESA</option>
                  <option value="AMBOS">AMBOS</option>
                </CFormSelect>
              </CCol>

              <CCol md={6}>
                <CFormLabel htmlFor="naturaleza">Naturaleza</CFormLabel>
                <CFormSelect
                  id="naturaleza"
                  name="naturaleza"
                  value={formData.naturaleza}
                  onChange={handleInputChange}
                >
                  <option value="INGRESO">INGRESO (Suma)</option>
                  <option value="EGRESO">EGRESO (Resta)</option>
                </CFormSelect>
              </CCol>

              <CCol md={6}>
                <CFormLabel htmlFor="impacto_saldo">Impacto en Saldo</CFormLabel>
                <CFormSelect
                  id="impacto_saldo"
                  name="impacto_saldo"
                  value={formData.impacto_saldo}
                  onChange={handleInputChange}
                >
                  <option value="EFECTIVO">EFECTIVO</option>
                  <option value="CUENTA">CUENTA BANCARIA</option>
                </CFormSelect>
              </CCol>

              <CCol md={6} className="d-flex align-items-end mb-2">
                <CFormSwitch
                  label="Estado (Activo/Inactivo)"
                  id="activo"
                  name="activo"
                  checked={formData.activo}
                  onChange={handleInputChange}
                />
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" type="button" onClick={() => setModalVisible(false)} disabled={isSaving}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={isSaving}>
              {isSaving ? <CSpinner size="sm" /> : 'Guardar'}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </CRow>
  )
}

export default AdminTipoTransaccion
