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
import { cilPlus, cilSettings, cilPencil } from '@coreui/icons'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { listarTiposTransaccion, guardarTipoTransaccion } from '../../services/tiposTransaccionService'
import { useSession } from '../../hooks/useSession'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import { isPartialTransactionName, isValidTransactionName, toUpperCaseText } from '../../utils/validaciones'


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

    let finalValue = type === 'checkbox' ? checked : value

    if (name === 'nombre') {
      finalValue = toUpperCaseText(value)
      if (!isPartialTransactionName(finalValue)) {
        return // Detiene la actualización si tiene caracteres no permitidos
      }
    }

    setFormData({ 
      ...formData, 
      [name]: finalValue 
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

    if (!isValidTransactionName(formData.nombre)) {
      setLocalError('El nombre contiene caracteres inválidos o espacios al inicio/final.')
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

            {loading ? (
              <div className="text-center my-5">
                <CSpinner color="primary" variant="grow" />
              </div>
            ) : (
              <DataTableGenerico
                columns={[
                  {
                    name: 'Nombre',
                    selector: row => row.nombre,
                    sortable: true,
                    minWidth: '350px',
                    cell: row => (
                      <div className="fw-semibold">
                        <CIcon icon={cilSettings} className="me-2 text-primary" />
                        {row.nombre}
                      </div>
                    )
                  },
                  {
                    name: 'Módulo Aplica',
                    selector: row => row.modulo_aplica,
                    sortable: true,
                  },
                  {
                    name: 'Naturaleza',
                    selector: row => row.naturaleza,
                    sortable: true,
                    cell: row => (
                      <CBadge color={row.naturaleza === 'INGRESO' ? 'success' : 'danger'}>
                        {row.naturaleza}
                      </CBadge>
                    )
                  },
                  {
                    name: 'Impacto Saldo',
                    selector: row => row.impacto_saldo,
                    sortable: true,
                  },
                  {
                    name: 'Estado',
                    selector: row => row.activo,
                    sortable: true,
                    cell: row => (
                      <CBadge color={row.activo ? 'success' : 'secondary'}>
                        {row.activo ? 'Activo' : 'Inactivo'}
                      </CBadge>
                    )
                  }
                ]}
                data={tiposTransaccion}
                cargando={loading}
                buscador={true}
                exportar={true}
                nombreExportacion="tipos_transaccion_reporte"
                mostrarNumeracion={true}
                accionesFila={[
                  {
                    id: 'editar',
                    icono: cilPencil,
                    color: 'info',
                    title: 'Editar',
                    onClick: (data) => {
                      setFormData(data)
                      setLocalError('')
                      setModalVisible(true)
                    }
                  }
                ]}
                paginationPerPage={15}
                noDataText="No hay tipos de transacción para mostrar."
              />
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
