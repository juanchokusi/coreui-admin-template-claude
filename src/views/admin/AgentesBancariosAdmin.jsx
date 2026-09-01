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
  CFormSelect,
  CFormSwitch,
  CFormFeedback,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPencil } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { agenteBancarioService } from '../../services/agenteBancarioService'
import { companyService } from '../../services/companyService'
import { branchService } from '../../services/branchService'
import { bancoService } from '../../services/bancoServices'
import {
  isPartialCuenta,
  isValidCuenta,
  isPartialNameOrLastName,
  isValidNameOrLastName,
} from '../../utils/validaciones'

const AgentesBancariosAdmin = () => {
  const { token } = useSession()

  // 1. Estados principales
  const [agentes, setAgentes] = useState([])
  const [empresas, setEmpresas] = useState([])
  const [sucursales, setSucursales] = useState([])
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
    id_agente: null,
    nombre_agente: '',
    id_empresa: '',
    id_sucursal: '',
    id_banco: '',
    numero_cuenta: '',
    activo: true,
  })

  const [errores, setErrores] = useState({})

  // 2. Carga de datos iniciales
  const cargarCatalogos = async () => {
    if (!token) return
    try {
      const [empresasData, sucursalesData, bancosData] = await Promise.all([
        companyService.listarEmpresas(token),
        branchService.listarSucursales(token),
        bancoService.listarBancos(token),
      ])
      setEmpresas(empresasData)
      setSucursales(sucursalesData)
      setBancos(bancosData)
    } catch (error) {
      console.error(error)
      mostrarAlerta('danger', 'Error al cargar los catálogos (empresas, sucursales, bancos)')
    }
  }

  const cargarAgentes = async () => {
    if (!token) return
    try {
      setLoading(true)
      const data = await agenteBancarioService.listarAgentes(token)
      setAgentes(data)
    } catch (error) {
      console.error(error)
      mostrarAlerta('danger', 'Hubo un error cargando los agentes bancarios')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarCatalogos()
    cargarAgentes()
  }, [token])

  // Filtrado simple por numero de cuenta o banco
  const agentesFiltrados = agentes.filter(
    (agente) =>
      (agente.nombre_agente || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (agente.numero_cuenta || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (agente.banco_nombre || '').toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const valorReal = type === 'checkbox' ? checked : value

    if (name === 'numero_cuenta' && !isPartialCuenta(valorReal)) return
    if (name === 'nombre_agente' && !isPartialNameOrLastName(valorReal)) return

    setFormData({
      ...formData,
      [name]: valorReal,
    })

    // Validaciones
    let errorMensaje = ''
    if (name === 'nombre_agente') {
      if (!valorReal.trim()) errorMensaje = 'El nombre es obligatorio.'
      else if (!isValidNameOrLastName(valorReal)) errorMensaje = 'Solo letras y números.'
    }
    if (name === 'id_empresa' && !valorReal) errorMensaje = 'Seleccione una empresa.'
    if (name === 'id_sucursal' && !valorReal) errorMensaje = 'Seleccione una sucursal.'
    if (name === 'id_banco' && !valorReal) errorMensaje = 'Seleccione un banco.'
    if (name === 'numero_cuenta') {
      if (!valorReal.trim()) errorMensaje = 'El número de cuenta es obligatorio.'
      else if (!isValidCuenta(valorReal))
        errorMensaje = 'Cuenta inválida (solo números/guiones, 10-30 caracteres).'
    }

    setErrores({
      ...errores,
      [name]: errorMensaje,
    })
  }

  const handleNuevo = () => {
    setFormData({
      id_agente: null,
      nombre_agente: '',
      id_empresa: '',
      id_sucursal: '',
      id_banco: '',
      numero_cuenta: '',
      activo: true,
    })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleEditar = (agente) => {
    setFormData({
      id_agente: agente.id_agente,
      nombre_agente: agente.nombre_agente || '',
      id_empresa: agente.id_empresa || '',
      id_sucursal: agente.id_sucursal || '',
      id_banco: agente.id_banco || '',
      numero_cuenta: agente.numero_cuenta || '',
      activo: agente.activo,
    })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const nuevosErrores = {}
    if (!(formData.nombre_agente || '').trim()) nuevosErrores.nombre_agente = 'El nombre es obligatorio.'
    if (!formData.id_empresa) nuevosErrores.id_empresa = 'Seleccione una empresa.'
    if (!formData.id_sucursal) nuevosErrores.id_sucursal = 'Seleccione una sucursal.'
    if (!formData.id_banco) nuevosErrores.id_banco = 'Seleccione un banco.'
    if (!isValidCuenta(formData.numero_cuenta || '')) nuevosErrores.numero_cuenta = 'Cuenta inválida (solo números/guiones, 10-30 caracteres).'

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores)
      setModalError('Por favor revise los campos marcados en rojo.')
      console.log("Errores de validación:", nuevosErrores, "FormData actual:", formData)
      return
    }

    try {
      // Como sucursal es obligatorio, no enviamos nulo
      const payload = {
        ...formData,
      }
      await agenteBancarioService.guardarAgente(token, payload)
      setModalVisible(false)
      mostrarAlerta('success', 'Agente guardado correctamente.')
      cargarAgentes() // Recargar la tabla
    } catch (error) {
      console.error(error)
      setModalError('Error al guardar: ' + error.message)
    }
  }

  return (
    <>
      {alertConfig.visible && (
        <CAlert
          color={alertConfig.color}
          dismissible
          onClose={() => setAlertConfig({ ...alertConfig, visible: false })}
        >
          {alertConfig.message}
        </CAlert>
      )}
      <CCard>
        <CCardHeader className="d-flex justify-content-between align-items-center">
          <strong>Administración de Agentes Bancarios</strong>
          <CButton color="primary" onClick={handleNuevo}>
            + Nuevo Agente
          </CButton>
        </CCardHeader>
        <CCardBody>
          <div className="mb-3" style={{ maxWidth: '300px' }}>
            <CFormInput
              type="text"
              placeholder="Buscar por nombre, cuenta o banco..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {loading ? (
            <p>Cargando agentes...</p>
          ) : (
            <CTable hover responsive>
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Nombre Agente</CTableHeaderCell>
                  <CTableHeaderCell>Empresa</CTableHeaderCell>
                  <CTableHeaderCell>Sucursal</CTableHeaderCell>
                  <CTableHeaderCell>Banco</CTableHeaderCell>
                  <CTableHeaderCell>Número Cuenta</CTableHeaderCell>
                  <CTableHeaderCell>Estado</CTableHeaderCell>
                  <CTableHeaderCell>Acciones</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {agentesFiltrados.length > 0 ? (
                  agentesFiltrados.map((agente) => (
                    <CTableRow key={agente.id_agente}>
                      <CTableDataCell>{agente.nombre_agente}</CTableDataCell>
                      <CTableDataCell>{agente.empresa_razon_social || 'N/A'}</CTableDataCell>
                      <CTableDataCell>{agente.sucursal_nombre || 'Sin sucursal'}</CTableDataCell>
                      <CTableDataCell>{agente.banco_nombre || 'N/A'}</CTableDataCell>
                      <CTableDataCell>{agente.numero_cuenta}</CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={agente.activo ? 'success' : 'danger'}>
                          {agente.activo ? 'Activo' : 'Inactivo'}
                        </CBadge>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CButton
                          color="info"
                          size="sm"
                          variant="outline"
                          className="me-2"
                          onClick={() => handleEditar(agente)}
                        >
                          <CIcon icon={cilPencil} />
                        </CButton>
                      </CTableDataCell>
                    </CTableRow>
                  ))
                ) : (
                  <CTableRow>
                    <CTableDataCell colSpan="6" className="text-center">
                      No se encontraron resultados.
                    </CTableDataCell>
                  </CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>

      {/* MODAL CREAR/EDITAR */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)}>
        <CModalHeader>
          <CModalTitle>{formData.id_agente ? 'Editar Agente' : 'Nuevo Agente'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            {modalError && <CAlert color="danger" dismissible onClose={() => setModalError('')}>{modalError}</CAlert>}

            <div className="mb-3">
              <CFormInput
                type="text"
                label="Nombre Agente *"
                name="nombre_agente"
                value={formData.nombre_agente}
                onChange={handleChange}
                invalid={!!errores.nombre_agente}
              />
              <CFormFeedback invalid>{errores.nombre_agente}</CFormFeedback>
            </div>

            <div className="mb-3">
              <CFormSelect
                label="Empresa *"
                name="id_empresa"
                value={formData.id_empresa}
                onChange={handleChange}
                invalid={!!errores.id_empresa}
              >
                <option value="">-- Seleccione Empresa --</option>
                {empresas.map((emp) => (
                  <option key={emp.id_empresa} value={emp.id_empresa}>
                    {emp.razon_social}
                  </option>
                ))}
              </CFormSelect>
              <CFormFeedback invalid>{errores.id_empresa}</CFormFeedback>
            </div>

            <div className="mb-3">
              <CFormSelect
                label="Sucursal *"
                name="id_sucursal"
                value={formData.id_sucursal}
                onChange={handleChange}
                invalid={!!errores.id_sucursal}
              >
                <option value="">-- Seleccione Sucursal --</option>
                {/* Opcional: filtrar sucursales según la empresa seleccionada */}
                {sucursales.map((suc) => (
                  <option key={suc.id_sucursal} value={suc.id_sucursal}>
                    {suc.nombre}
                  </option>
                ))}
              </CFormSelect>
              <CFormFeedback invalid>{errores.id_sucursal}</CFormFeedback>
            </div>

            <div className="mb-3">
              <CFormSelect
                label="Banco *"
                name="id_banco"
                value={formData.id_banco}
                onChange={handleChange}
                invalid={!!errores.id_banco}
              >
                <option value="">-- Seleccione Banco --</option>
                {bancos.map((ban) => (
                  <option key={ban.id_banco} value={ban.id_banco}>
                    {ban.nombre}
                  </option>
                ))}
              </CFormSelect>
              <CFormFeedback invalid>{errores.id_banco}</CFormFeedback>
            </div>

            <div className="mb-3">
              <CFormInput
                type="text"
                label="Número de Cuenta *"
                name="numero_cuenta"
                value={formData.numero_cuenta}
                onChange={handleChange}
                invalid={!!errores.numero_cuenta}
              />
              <CFormFeedback invalid>{errores.numero_cuenta}</CFormFeedback>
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

export default AgentesBancariosAdmin
