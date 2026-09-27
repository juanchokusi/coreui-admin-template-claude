import React, { useState, useEffect } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
  CButton,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormSwitch,
  CFormFeedback,
  } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPencil } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { billeteraService } from '../../services/billeteraServices'
import { isPartialNameOrLastName, toUpperCaseText } from '../../utils/validaciones'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'

const BilleterasAdmin = () => {
  const { token } = useSession()

  // 1. Estados
  const [billeteras, setBilleteras] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [modalVisible, setModalVisible] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  const [modalError, setModalError] = useState('')

  const mostrarAlerta = (color, message) => {
    setAlertConfig({ visible: true, color, message })
    setTimeout(() => {
      setAlertConfig({ visible: false, color: 'primary', message: '' })
    }, 5000)
  }

  const [formData, setFormData] = useState({
    id_billetera: null,
    nombre: '',
    activo: true,
  })

  // Guardará los mensajes de error de cada campo
  const [errores, setErrores] = useState({})

  // 2. Función para cargar billeteras desde Supabase
  const cargarBilleteras = async () => {
    if (!token) return
    try {
      setLoading(true)
      const data = await billeteraService.listarBilleteras(token)
      setBilleteras(data)
    } catch (error) {
      console.error(error)
      mostrarAlerta('danger', 'Hubo un error cargando las billeteras')
    } finally {
      setLoading(false)
    }
  }

  // 3. useEffect para que cargue la tabla al abrir la página
  useEffect(() => {
    cargarBilleteras()
  }, [token])

  const billeterasFiltradas = billeteras.filter((billetera) =>
    billetera.nombre.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const valorConvertido = typeof value === 'string' ? toUpperCaseText(value) : value
    const valorReal = type === 'checkbox' ? checked : valorConvertido

    if (name === 'nombre' && !isPartialNameOrLastName(valorReal)) return

    // 2. Actualizamos los datos del formulario si pasaron el filtro anterior
    setFormData({
      ...formData,
      [name]: valorReal,
    })

    // 3. Validamos reglas de negocio y mostramos mensajes de error
    let errorMensaje = ''
    if (name === 'nombre') {
      if (!valorReal.trim()) errorMensaje = 'El nombre es obligatorio.'
    }

    // 4. Actualizamos los errores
    setErrores({
      ...errores,
      [name]: errorMensaje,
    })
  }
  const handleNuevo = () => {
    setFormData({ id_billetera: null, nombre: '', activo: true })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleEditar = (billetera) => {
    setFormData({
      id_billetera: billetera.id_billetera,
      nombre: billetera.nombre,
      activo: billetera.activo,
    })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Verificamos si hay errores de validación sin resolver (por ejemplo, dejaron vacío un campo obligatorio)
    if (!formData.nombre.trim()) {
      setModalError('Por favor complete los campos obligatorios.')
      return
    }

    try {
      await billeteraService.guardarBilletera(token, formData)
      setModalVisible(false)
      mostrarAlerta('success', 'Billetera guardada correctamente.')
      cargarBilleteras() // Recargar la tabla
    } catch (error) {
      console.error(error)
      setModalError('Error al guardar: ' + error.message)
    }
  }

  // 4. Lo que se dibuja en pantalla (El HTML/JSX)
  return (
    <>
      {alertConfig.visible && (
        <AutoDismissAlert
          color={alertConfig.color}
          dismissible
          onClose={() => setAlertConfig({ ...alertConfig, visible: false })}
        >
          {alertConfig.message}
        </AutoDismissAlert>
      )}
      <CCard>
        <CCardHeader className="d-flex justify-content-between align-items-center">
          <strong>Administración de Billeteras</strong>
          <CButton color="primary" onClick={handleNuevo}>
            + Nueva Billetera
          </CButton>
        </CCardHeader>
        <CCardBody>
          <div className="mb-3" style={{ maxWidth: '300px' }}>
            <CFormInput
              type="text"
              placeholder="Buscar por nombre..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {loading ? (
            <p>Cargando billeteras...</p>
          ) : (
            <CTable hover responsive>
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Nombre</CTableHeaderCell>
                  <CTableHeaderCell>Estado</CTableHeaderCell>
                  <CTableHeaderCell>Acciones</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {billeterasFiltradas.length > 0 ? (
                  billeterasFiltradas.map((billetera) => (
                    <CTableRow key={billetera.id_billetera}>
                      <CTableDataCell>{billetera.nombre}</CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={billetera.activo ? 'success' : 'danger'}>
                          {billetera.activo ? 'Activo' : 'Inactivo'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CButton
                          color="info"
                          size="sm"
                          variant="outline"
                          className="me-2"
                          onClick={() => handleEditar(billetera)}
                        >
                          <CIcon icon={cilPencil} />
                        </CButton>
                      </CTableDataCell>
                    </CTableRow>
                  ))
                ) : (
                  <CTableRow>
                    <CTableDataCell colSpan="3" className="text-center">
                      No se encontraron resultados.
                    </CTableDataCell>
                  </CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)}>
        <CModalHeader>
          <CModalTitle>{formData.id_billetera ? 'Editar Billetera' : 'Nueva Billetera'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            {modalError && <AutoDismissAlert color="danger" dismissible onClose={() => setModalError('')}>{modalError}</AutoDismissAlert>}
            <div className="mb-3">
              <CFormInput
                type="text"
                label="Nombre de la Billetera *"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                invalid={!!errores.nombre}
              />
              <CFormFeedback invalid>{errores.nombre}</CFormFeedback>
            </div>

            <div className="mb-3">
              <CFormSwitch
                type="checkbox"
                label="Activo"
                name="activo"
                checked={formData.activo}
                onChange={handleChange}
              />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalVisible(false)}>
              Cancelar
            </CButton>
            <CButton type="submit" color="primary">
              Guardar
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </>
  )
}

export default BilleterasAdmin
