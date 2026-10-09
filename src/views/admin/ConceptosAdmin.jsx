import React, { useState, useEffect } from 'react'
import {
  CSpinner,
  CRow,
  CCol,
  CCard,
  CCardHeader,
  CCardBody,
  CButton,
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
import { listarConceptos, guardarConcepto } from '../../services/conceptosService'
import { useSession } from '../../hooks/useSession'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import { isPartialTransactionName, isValidTransactionName, toUpperCaseText } from '../../utils/validaciones'

const ConceptosAdmin = () => {
  // 1. Estados Reactivos
  const [conceptos, setConceptos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  
  const [modalVisible, setModalVisible] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [localError, setLocalError] = useState('')

  const { token } = useSession()

  // Estado inicial de nuestro formulario
  const estadoInicial = {
    id_concepto: null,
    nombre: '',
    naturaleza: 'INGRESO',
    activo: true,
  }

  const [formData, setFormData] = useState(estadoInicial)

  // 2. Cargar listado
  const cargarConceptos = async () => {
    if (!token) return
    try {
      setLoading(true)
      setError('')
      const data = await listarConceptos(token)
      setConceptos(data || [])
    } catch (err) {
      setError('Error al cargar conceptos de caja.')
    } finally {
      setLoading(false)
    }
  }

  // 3. Efecto de montaje (se ejecuta una vez al inicio o cuando cambia el token)
  useEffect(() => {
    cargarConceptos()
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
      const res = await guardarConcepto(token, formData)
      
      if (res && res.exito) {
        setModalVisible(false)
        setFormData(estadoInicial)
        cargarConceptos()
      } else {
        setLocalError(res?.mensaje || 'Error al guardar el concepto.')
      }
    } catch (err) {
      setLocalError('Error de red o de servidor al guardar el concepto.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <strong>Configuración - Conceptos de Caja</strong>
            <CButton color="primary" onClick={() => {
              setFormData(estadoInicial)
              setLocalError('')
              setModalVisible(true)
            }}>
              <CIcon icon={cilPlus} className="me-2" />
              Nuevo Concepto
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
                    name: 'Nombre del Concepto',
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
                data={conceptos}
                cargando={loading}
                buscador={true}
                exportar={true}
                nombreExportacion="conceptos_caja_reporte"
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
                noDataText="No hay conceptos registrados para mostrar."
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
            {formData.id_concepto ? 'Editar Concepto' : 'Nuevo Concepto'}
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
                <CFormLabel htmlFor="nombre">Nombre del Concepto *</CFormLabel>
                <CFormInput
                  type="text"
                  id="nombre"
                  name="nombre"
                  value={formData.nombre}
                  onChange={handleInputChange}
                  placeholder="Ej. PAGO DE TRANSPORTE"
                  required
                />
              </CCol>

              <CCol md={6}>
                <CFormLabel htmlFor="naturaleza">Naturaleza</CFormLabel>
                <CFormSelect
                  id="naturaleza"
                  name="naturaleza"
                  value={formData.naturaleza}
                  onChange={handleInputChange}
                >
                  <option value="INGRESO">INGRESO (Suma a la caja)</option>
                  <option value="EGRESO">EGRESO (Resta a la caja)</option>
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

export default ConceptosAdmin
