import React, { useState, useEffect } from 'react'
import {
  CSpinner,
  CRow,
  CCol,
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
  CFormSwitch,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilSettings, cilPencil, cilCheckCircle, cilWarning } from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import {
  listarConceptos,
  guardarConcepto,
  cambiarVisibilidadConcepto,
} from '../../services/conceptosService'
import { useSession } from '../../hooks/useSession'
import { isPartialTransactionName, isValidTransactionName, toUpperCaseText } from '../../utils/validaciones'

const ConceptosAdmin = () => {
  // 1. Estados Reactivos
  const [conceptos, setConceptos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [modalVisible, setModalVisible] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [localError, setLocalError] = useState('')
  const [togglingId, setTogglingId] = useState(null)

  const { token } = useSession()

  // Estado inicial de nuestro formulario
  const estadoInicial = {
    id_concepto: null,
    nombre: '',
    naturaleza: 'INGRESO',
    activo: true,
    visible: true,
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
      console.error('Error al cargar conceptos:', err)
      setError('Error al cargar conceptos de caja.')
    } finally {
      setLoading(false)
    }
  }

  // 3. Efecto de montaje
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

    setFormData((prev) => ({
      ...prev,
      [name]: finalValue,
    }))
  }

  // Toggle directo de visibilidad desde la tabla
  const handleToggleVisibilidad = async (row) => {
    const nuevoEstado = !row.visible
    setTogglingId(row.id_concepto)
    setError('')
    setSuccessMsg('')

    try {
      const res = await cambiarVisibilidadConcepto(token, row.id_concepto, nuevoEstado)
      if (res && res.exito) {
        setConceptos((prev) =>
          prev.map((c) =>
            c.id_concepto === row.id_concepto ? { ...c, visible: nuevoEstado } : c
          )
        )
        setSuccessMsg(res.mensaje || 'Visibilidad actualizada correctamente.')
      } else {
        setError(res?.mensaje || 'No se pudo cambiar la visibilidad del concepto.')
      }
    } catch (err) {
      console.error('Error al cambiar visibilidad:', err)
      setError('Error de comunicación al actualizar la visibilidad en ventanilla.')
    } finally {
      setTogglingId(null)
    }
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
        setSuccessMsg(res.mensaje || 'Concepto guardado correctamente.')
        cargarConceptos()
      } else {
        setLocalError(res?.mensaje || 'Error al guardar el concepto.')
      }
    } catch (err) {
      console.error('Error al guardar concepto:', err)
      setLocalError('Error de red o de servidor al guardar el concepto.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <CRow>
      <CCol xs={12}>
        <CardGenerico className="mb-4 shadow-sm border-top-primary border-top-3">
          <CCardHeader className="d-flex justify-content-between align-items-center py-3">
            <div>
              <h5 className="mb-0 fw-bold text-body d-flex align-items-center">
                <CIcon icon={cilSettings} className="me-2 text-primary" />
                Configuración - Conceptos de Caja
              </h5>
              <small className="text-body-secondary">
                Catálogo de conceptos para clasificar ingresos y egresos de caja física.
              </small>
            </div>
            <CButton
              color="primary"
              onClick={() => {
                setFormData(estadoInicial)
                setLocalError('')
                setModalVisible(true)
              }}
              className="d-flex align-items-center shadow-sm"
            >
              <CIcon icon={cilPlus} className="me-2" />
              Nuevo Concepto
            </CButton>
          </CCardHeader>
          <CCardBody>
            {error && (
              <CAlert color="danger" dismissible onClose={() => setError('')} className="py-2 small">
                <CIcon icon={cilWarning} className="me-2" />
                {error}
              </CAlert>
            )}

            {successMsg && (
              <CAlert
                color="success"
                dismissible
                onClose={() => setSuccessMsg('')}
                className="py-2 small d-flex align-items-center"
              >
                <CIcon icon={cilCheckCircle} className="me-2" />
                {successMsg}
              </CAlert>
            )}

            {loading ? (
              <div className="text-center my-5">
                <CSpinner color="primary" variant="grow" />
              </div>
            ) : (
              <DataTableGenerico
                columns={[
                  {
                    name: 'Nombre del Concepto',
                    selector: (row) => row.nombre,
                    sortable: true,
                    minWidth: '300px',
                    cell: (row) => (
                      <div className="fw-semibold text-body">
                        <CIcon icon={cilSettings} className="me-2 text-primary" />
                        {row.nombre}
                      </div>
                    ),
                  },
                  {
                    name: 'Naturaleza',
                    selector: (row) => row.naturaleza,
                    sortable: true,
                    width: '130px',
                    cell: (row) => (
                      <CBadge color={row.naturaleza === 'INGRESO' ? 'success' : 'danger'}>
                        {row.naturaleza}
                      </CBadge>
                    ),
                  },
                  {
                    name: 'Visible en Ventanilla',
                    selector: (row) => (row.visible !== false ? 'Visible' : 'Oculto'),
                    sortable: true,
                    width: '190px',
                    center: true,
                    cell: (row) => {
                      const isVisible = row.visible !== false
                      const isToggling = togglingId === row.id_concepto
                      return (
                        <div
                          className="d-flex align-items-center justify-content-center gap-2"
                          data-interactive="true"
                        >
                          <CFormSwitch
                            id={`switch-visible-${row.id_concepto}`}
                            checked={isVisible}
                            disabled={isToggling}
                            onChange={() => handleToggleVisibilidad(row)}
                            label={isVisible ? 'Visible' : 'Oculto'}
                            className="cursor-pointer"
                          />
                          {isToggling && <CSpinner size="sm" color="primary" />}
                        </div>
                      )
                    },
                  },
                  {
                    name: 'Estado',
                    selector: (row) => (row.activo ? 'Activo' : 'Inactivo'),
                    sortable: true,
                    width: '120px',
                    center: true,
                    cell: (row) => (
                      <CBadge color={row.activo ? 'success' : 'secondary'}>
                        {row.activo ? 'Activo' : 'Inactivo'}
                      </CBadge>
                    ),
                  },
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
                      setFormData({
                        id_concepto: data.id_concepto,
                        nombre: data.nombre || '',
                        naturaleza: data.naturaleza || 'INGRESO',
                        activo: data.activo !== false,
                        visible: data.visible !== false,
                      })
                      setLocalError('')
                      setModalVisible(true)
                    },
                  },
                ]}
                paginationPerPage={15}
                noDataText="No hay conceptos registrados para mostrar."
              />
            )}
          </CCardBody>
        </CardGenerico>
      </CCol>

      {/* Modal para Crear/Editar */}
      <CModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        alignment="center"
        size="lg"
        backdrop="static"
      >
        <CModalHeader className="bg-primary text-white">
          <CModalTitle className="h6 mb-0 d-flex align-items-center">
            <CIcon icon={cilSettings} className="me-2" />
            {formData.id_concepto ? 'Editar Concepto de Caja' : 'Nuevo Concepto de Caja'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            {localError && (
              <CAlert color="danger" dismissible onClose={() => setLocalError('')} className="py-2 small">
                {localError}
              </CAlert>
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

              <CCol md={12}>
                <CFormLabel htmlFor="naturaleza">Naturaleza</CFormLabel>
                <CFormSelect
                  id="naturaleza"
                  name="naturaleza"
                  value={formData.naturaleza}
                  onChange={handleInputChange}
                >
                  <option value="INGRESO">INGRESO (Suma a la caja física)</option>
                  <option value="EGRESO">EGRESO (Resta de la caja física)</option>
                </CFormSelect>
              </CCol>

              <CCol md={6} className="pt-2">
                <CardGenerico className="p-3 border-secondary-subtle h-100">
                  <CFormSwitch
                    label="Estado del Concepto"
                    id="activo"
                    name="activo"
                    checked={formData.activo}
                    onChange={handleInputChange}
                  />
                  <small className="text-body-secondary d-block mt-2" style={{ fontSize: '0.75rem' }}>
                    {formData.activo ? 'Concepto Activo en el catálogo.' : 'Concepto Desactivado temporalmente.'}
                  </small>
                </CardGenerico>
              </CCol>

              <CCol md={6} className="pt-2">
                <CardGenerico className="p-3 border-secondary-subtle h-100">
                  <CFormSwitch
                    label="Visible en Ventanilla"
                    id="visible"
                    name="visible"
                    checked={formData.visible}
                    onChange={handleInputChange}
                  />
                  <small className="text-body-secondary d-block mt-2" style={{ fontSize: '0.75rem' }}>
                    {formData.visible
                      ? 'Disponible para selección por los cajeros en Caja.'
                      : 'Oculto en los selectores desplegables de Caja.'}
                  </small>
                </CardGenerico>
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton
              color="secondary"
              variant="ghost"
              type="button"
              onClick={() => setModalVisible(false)}
              disabled={isSaving}
            >
              Cancelar
            </CButton>
            <CButton color="primary" type="submit" disabled={isSaving} className="d-flex align-items-center">
              {isSaving ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Guardando...
                </>
              ) : (
                'Guardar Concepto'
              )}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </CRow>
  )
}

export default ConceptosAdmin
