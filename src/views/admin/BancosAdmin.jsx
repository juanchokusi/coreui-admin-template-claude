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
import { bancoService } from '../../services/bancoServices' // <-- Tu servicio
import { isPartialNameOrLastName, isPartialEmployeeCode, toUpperCaseText } from '../../utils/validaciones'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'

const BancosAdmin = () => {
  const { token } = useSession()

  // 1. Estados
  const [bancos, setBancos] = useState([])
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
    id_banco: null,
    nombre: '',
    abreviatura: '',
    activo: true,
  })

  // Guardará los mensajes de error de cada campo
  const [errores, setErrores] = useState({})

  // 2. Función para cargar bancos desde Supabase
  const cargarBancos = async () => {
    if (!token) return
    try {
      setLoading(true)
      const data = await bancoService.listarBancos(token)
      setBancos(data)
    } catch (error) {
      console.error(error)
      mostrarAlerta('danger', 'Hubo un error cargando los bancos')
    } finally {
      setLoading(false)
    }
  }

  // 3. useEffect para que cargue la tabla al abrir la página
  useEffect(() => {
    cargarBancos()
  }, [token])

  const bancosFiltrados = bancos.filter((banco) =>
    banco.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    banco.abreviatura.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const valorConvertido = typeof value === 'string' ? toUpperCaseText(value) : value
    const valorReal = type === 'checkbox' ? checked : valorConvertido

    if (name === 'nombre' && !isPartialNameOrLastName(valorReal)) return
    if (name === 'abreviatura' && !isPartialEmployeeCode(valorReal)) return

    // 2. Actualizamos los datos del formulario si pasaron el filtro anterior
    setFormData({
      ...formData,
      [name]: valorReal,
    })

    // 3. Validamos reglas de negocio y mostramos mensajes de error
    let errorMensaje = ''
    if (name === 'nombre') {
      if (!valorReal.trim()) errorMensaje = 'El nombre es obligatorio.'
    } else if (name === 'abreviatura') {
      if (!valorReal.trim()) errorMensaje = 'La abreviatura es obligatoria.'
      else if (valorReal.length > 12) errorMensaje = 'Máximo 12 caracteres.'
    }

    // 4. Actualizamos los errores
    setErrores({
      ...errores,
      [name]: errorMensaje,
    })
  }
  const handleNuevo = () => {
    setFormData({ id_banco: null, nombre: '', abreviatura: '', activo: true })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleEditar = (banco) => {
    setFormData({
      id_banco: banco.id_banco,
      nombre: banco.nombre,
      abreviatura: banco.abreviatura,
      activo: banco.activo,
    })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Verificamos si hay errores de validación sin resolver (por ejemplo, dejaron vacío un campo obligatorio)
    if (!formData.nombre.trim() || !formData.abreviatura.trim()) {
      setModalError('Por favor complete los campos obligatorios.')
      return
    }

    try {
      await bancoService.guardarBanco(token, formData)
      setModalVisible(false)
      mostrarAlerta('success', 'Banco guardado correctamente.')
      cargarBancos() // Recargar la tabla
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
          <strong>Administración de Bancos</strong>
          <CButton color="primary" onClick={handleNuevo}>
            + Nuevo Banco
          </CButton>
        </CCardHeader>
        <CCardBody>
          <div className="mb-3" style={{ maxWidth: '300px' }}>
            <CFormInput
              type="text"
              placeholder="Buscar por nombre o abreviatura..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {loading ? (
            <p>Cargando bancos...</p>
          ) : (
            <CTable hover responsive>
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Nombre</CTableHeaderCell>
                  <CTableHeaderCell>Abreviatura</CTableHeaderCell>
                  <CTableHeaderCell>Estado</CTableHeaderCell>
                  <CTableHeaderCell>Acciones</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {bancosFiltrados.length > 0 ? (
                  bancosFiltrados.map((banco) => (
                    <CTableRow key={banco.id_banco}>
                      <CTableDataCell>{banco.nombre}</CTableDataCell>
                      <CTableDataCell>{banco.abreviatura}</CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={banco.activo ? 'success' : 'danger'}>
                          {banco.activo ? 'Activo' : 'Inactivo'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CButton
                          color="info"
                          size="sm"
                          variant="outline"
                          className="me-2"
                          onClick={() => handleEditar(banco)}
                        >
                          <CIcon icon={cilPencil} />
                        </CButton>
                      </CTableDataCell>
                    </CTableRow>
                  ))
                ) : (
                  <CTableRow>
                    <CTableDataCell colSpan="4" className="text-center">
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
          <CModalTitle>{formData.id_banco ? 'Editar Banco' : 'Nuevo Banco'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            {modalError && <AutoDismissAlert color="danger" dismissible onClose={() => setModalError('')}>{modalError}</AutoDismissAlert>}
            <div className="mb-3">
              <CFormInput
                type="text"
                label="Nombre del Banco *"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                invalid={!!errores.nombre}
              />
              <CFormFeedback invalid>{errores.nombre}</CFormFeedback>
            </div>
            <div className="mb-3">
              <CFormInput
                type="text"
                label="Abreviatura *"
                name="abreviatura"
                value={formData.abreviatura}
                onChange={handleChange}
                invalid={!!errores.abreviatura}
              />
              <CFormFeedback invalid>{errores.abreviatura}</CFormFeedback>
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

export default BancosAdmin
