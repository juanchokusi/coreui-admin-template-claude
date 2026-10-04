import React, { useState, useEffect, useCallback } from 'react'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilBan } from '@coreui/icons'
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
} from '@coreui/react'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { useSession } from '../../hooks/useSession'
import { companyService } from '../../services/companyService'
import {
  isValidRUC,
  isValidNameOrLastName,
  isValidAddress,
  isValidPhone,
  isValidEmail,
  isPartialRUC,
  isPartialNameOrLastName,
  isPartialAddress,
  isPartialPhone,
  toUpperCaseText,
} from '../../utils/validaciones'

const CompanyAdmin = () => {
  const { token } = useSession()

  // 1. Estados reactivos para listado y control de UI
  const [empresas, setEmpresas] = useState([])
  const [loading, setLoading] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [modalVisible, setModalVisible] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Estado del formulario
  const [formData, setFormData] = useState({
    id_empresa: null,
    razon_social: '',
    ruc: '',
    direccion: '',
    telefono: '',
    email: '',
    activo: true,
  })

  // Estado para confirmación de desactivación
  const [desactivarModalVisible, setDesactivarModalVisible] = useState(false)
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null)

  // 2. Cargar listado de empresas
  const cargarEmpresas = useCallback(async () => {
    if (!token) return
    try {
      setLoading(true)
      setError('')
      const data = await companyService.listarEmpresas(token)
      setEmpresas(data)
    } catch (err) {
      setError(err.message || 'Error al cargar empresas.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) {
        cargarEmpresas()
      }
    })
    return () => {
      active = false
    }
  }, [cargarEmpresas])



  // 4. Preparar formulario para Nueva Empresa
  const handleNueva = () => {
    setFormData({
      id_empresa: null,
      razon_social: '',
      ruc: '',
      direccion: '',
      telefono: '',
      email: '',
      activo: true,
    })
    setError('')
    setSuccess('')
    setModalVisible(true)
  }

  // 5. Preparar formulario para Editar Empresa
  const handleEditar = (empresa) => {
    setFormData({
      id_empresa: empresa.id_empresa,
      razon_social: empresa.razon_social,
      ruc: empresa.ruc ? empresa.ruc.trim() : '',
      direccion: empresa.direccion || '',
      telefono: empresa.telefono || '',
      email: empresa.email || '',
      activo: empresa.activo,
    })
    setError('')
    setSuccess('')
    setModalVisible(true)
  }

  // 6. Guardar cambios (Creación / Actualización)
  const handleSubmit = async (e) => {
    e.preventDefault()

    const trimmedRazonSocial = (formData.razon_social || '').trim()
    const trimmedRuc = (formData.ruc || '').trim()
    const trimmedDireccion = (formData.direccion || '').trim()
    const trimmedTelefono = (formData.telefono || '').trim()
    const trimmedEmail = (formData.email || '').trim()

    // Validaciones al enviar el formulario
    if (!trimmedRazonSocial || !isValidNameOrLastName(trimmedRazonSocial)) {
      setError('La razón social es obligatoria y no debe contener caracteres especiales.')
      return
    }
    if (!trimmedRuc || !isValidRUC(trimmedRuc)) {
      setError('El RUC es obligatorio y debe contener exactamente 11 dígitos numéricos.')
      return
    }
    if (trimmedDireccion && !isValidAddress(trimmedDireccion)) {
      setError('La dirección contiene caracteres no permitidos.')
      return
    }
    if (trimmedTelefono && !isValidPhone(trimmedTelefono)) {
      setError('El teléfono debe tener entre 9 y 12 dígitos.')
      return
    }
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setError('El formato del correo electrónico es inválido.')
      return
    }

    try {
      setError('')
      setSuccess('')
      await companyService.guardarEmpresa(token, {
        ...formData,
        razon_social: trimmedRazonSocial,
        ruc: trimmedRuc,
        direccion: trimmedDireccion || null,
        telefono: trimmedTelefono || null,
        email: trimmedEmail || null,
      })
      setSuccess(
        formData.id_empresa ? 'Empresa actualizada con éxito.' : 'Empresa creada con éxito.',
      )
      setModalVisible(false)
      cargarEmpresas()
    } catch (err) {
      setError(err.message || 'Error al guardar la empresa.')
    }
  }

  // 7. Preparar Desactivación
  const handleDesactivarClick = (empresa) => {
    setEmpresaSeleccionada(empresa)
    setDesactivarModalVisible(true)
  }

  // 8. Confirmar y Ejecutar Desactivación
  const handleConfirmDesactivar = async () => {
    if (!empresaSeleccionada) return
    try {
      setError('')
      setSuccess('')
      await companyService.desactivarEmpresa(token, empresaSeleccionada.id_empresa)
      setSuccess('Empresa desactivada con éxito.')
      setDesactivarModalVisible(false)
      cargarEmpresas()
    } catch (err) {
      setError(err.message || 'Error al desactivar la empresa.')
      setDesactivarModalVisible(false)
    }
  }

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <strong>Administración de Empresas</strong>
            <CButton color="primary" size="sm" onClick={handleNueva}>
              <CIcon icon={cilPlus} className="me-2" />
              Nueva Empresa
            </CButton>
          </CCardHeader>
          <CCardBody>
            {error && (
              <AutoDismissAlert color="danger" dismissible onClose={() => setError('')}>
                {error}
              </AutoDismissAlert>
            )}
            {success && (
              <AutoDismissAlert color="success" dismissible onClose={() => setSuccess('')}>
                {success}
              </AutoDismissAlert>
            )}

            {loading ? (
              <div className="text-center py-5">Cargando empresas...</div>
            ) : (
              <DataTableGenerico
                columns={[
                  {
                    name: 'RUC',
                    selector: row => row.ruc,
                    sortable: true,
                  },
                  {
                    name: 'Razón Social',
                    selector: row => row.razon_social,
                    sortable: true,
                    cell: row => <strong>{row.razon_social}</strong>
                  },
                  {
                    name: 'Dirección',
                    selector: row => row.direccion,
                    sortable: true,
                    cell: row => row.direccion || '-'
                  },
                  {
                    name: 'Teléfono',
                    selector: row => row.telefono,
                    sortable: true,
                    cell: row => row.telefono || '-'
                  },
                  {
                    name: 'Email',
                    selector: row => row.email,
                    sortable: true,
                    cell: row => row.email || '-'
                  },
                  {
                    name: 'Estado',
                    selector: row => row.activo,
                    sortable: true,
                    center: true,
                    cell: row => (
                      <CBadge color={row.activo ? 'success' : 'danger'}>
                        {row.activo ? 'Activo' : 'Inactivo'}
                      </CBadge>
                    )
                  }
                ]}
                data={empresas}
                cargando={loading}
                buscador={true}
                exportar={true}
                nombreExportacion="empresas_reporte"
                mostrarNumeracion={true}
                accionesFila={[
                  {
                    id: 'editar',
                    icono: cilPencil,
                    color: 'info',
                    title: 'Editar',
                    onClick: (data) => handleEditar(data)
                  },
                  {
                    id: 'desactivar',
                    icono: cilBan,
                    color: 'danger',
                    title: 'Desactivar',
                    show: (data) => data.activo,
                    onClick: (data) => handleDesactivarClick(data)
                  }
                ]}
                paginationPerPage={15}
                noDataText="No se encontraron empresas."
              />
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal Formulario */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)} alignment="center">
        <CModalHeader>
          <CModalTitle>{formData.id_empresa ? 'Editar Empresa' : 'Nueva Empresa'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            <div className="mb-3">
              <CFormLabel htmlFor="ruc">RUC (11 dígitos)</CFormLabel>
              <CFormInput
                type="text"
                id="ruc"
                maxLength="11"
                value={formData.ruc}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialRUC(val)) {
                    setFormData({ ...formData, ruc: val })
                  }
                }}
                invalid={formData.ruc !== '' && !isValidRUC(formData.ruc)}
                feedbackInvalid="El RUC debe tener exactamente 11 dígitos numéricos."
                required
              />
            </div>
            <div className="mb-3">
              <CFormLabel htmlFor="razon_social">Razón Social</CFormLabel>
              <CFormInput
                type="text"
                id="razon_social"
                value={formData.razon_social}
                onChange={(e) => {
                  const val = toUpperCaseText(e.target.value)
                  if (isPartialNameOrLastName(val)) {
                    setFormData({ ...formData, razon_social: val })
                  }
                }}
                invalid={
                  formData.razon_social !== '' && !isValidNameOrLastName(formData.razon_social)
                }
                feedbackInvalid="La razón social no debe contener caracteres especiales y debe tener espacios limpios."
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
              <CFormLabel htmlFor="email">Email</CFormLabel>
              <CFormInput
                type="email"
                id="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                invalid={formData.email !== '' && !isValidEmail(formData.email)}
                feedbackInvalid="Ingrese una dirección de correo válida."
              />
            </div>
            <div className="mb-3">
              <CFormSwitch
                id="activo"
                label="Empresa Activa"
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
          ¿Está seguro de desactivar la empresa <strong>{empresaSeleccionada?.razon_social}</strong>
          ?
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
    </CRow>
  )
}

export default CompanyAdmin
