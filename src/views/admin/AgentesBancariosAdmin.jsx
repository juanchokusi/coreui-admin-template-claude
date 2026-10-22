import React, { useState, useEffect } from 'react'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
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
  CFormLabel,
  CFormSwitch,
  CFormFeedback,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPencil } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { agenteBancarioService } from '../../services/agenteBancarioService'
import { branchService } from '../../services/branchService'
import { bancoService } from '../../services/bancoServices'
import {
  isPartialCuenta,
  isValidCuenta,
  isPartialNameOrLastName,
  isValidNameOrLastName,
  isPartialAgentName,
  isValidAgentName,
  toUpperCaseText,
} from '../../utils/validaciones'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import LogoEntidad from '../../components/common/LogoEntidad'
import SelectGenerico from '../../components/common/SelectGenerico'

const AgentesBancariosAdmin = () => {
  const { token, id_empresa, empresa } = useSession()

  // 1. Estados principales
  const [agentes, setAgentes] = useState([])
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
    id_banco: '',
    numero_cuenta: '',
    id_sucursal: '',
    activo: true,
  })

  const [errores, setErrores] = useState({})

  // 2. Carga de datos iniciales
  const cargarCatalogos = async () => {
    if (!token) return
    try {
      const [bancosData, sucursalesData] = await Promise.all([
        bancoService.listarBancos(token),
        branchService.listarSucursales(token),
      ])
      setBancos(bancosData)
      setSucursales(sucursalesData)
    } catch (error) {
      console.error(error)
      mostrarAlerta('danger', 'Error al cargar los catálogos (empresas, bancos)')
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



  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const valorConvertido = typeof value === 'string' ? toUpperCaseText(value) : value
    const valorReal = type === 'checkbox' ? checked : valorConvertido

    if (name === 'numero_cuenta' && !isPartialCuenta(valorReal)) return
    if (name === 'nombre_agente' && !isPartialAgentName(valorReal)) return

    setFormData({
      ...formData,
      [name]: valorReal,
    })

    // Validaciones
    let errorMensaje = ''
    if (name === 'nombre_agente') {
      if (!valorReal.trim()) errorMensaje = 'El nombre es obligatorio.'
      else if (!isValidAgentName(valorReal)) errorMensaje = 'Solo letras, números, espacios y guiones.'
    }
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

  const bancoOptions = bancos.map((ban) => ({
    value: ban.id_banco,
    label: ban.abreviatura ? `${ban.nombre} (${ban.abreviatura})` : ban.nombre,
    nombre: ban.nombre,
    abreviatura: ban.abreviatura,
    logo_url: ban.logo_url,
  }))

  const sucursalOptions = sucursales.map((suc) => ({
    value: suc.id_sucursal,
    label: suc.nombre,
  }))

  const handleBancoChange = (option) => {
    const valor = option ? option.value : ''
    setFormData((prev) => ({
      ...prev,
      id_banco: valor,
    }))
    setErrores((prev) => ({
      ...prev,
      id_banco: !valor ? 'Seleccione un banco.' : '',
    }))
  }

  const handleSucursalChange = (option) => {
    const valor = option ? option.value : ''
    setFormData((prev) => ({
      ...prev,
      id_sucursal: valor,
    }))
  }

  const handleNuevo = () => {
    setFormData({
      id_agente: null,
      nombre_agente: '',
      id_empresa: '',
      id_banco: '',
      numero_cuenta: '',
      id_sucursal: '',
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
      id_banco: agente.id_banco || '',
      numero_cuenta: agente.numero_cuenta || '',
      id_sucursal: agente.id_sucursal || '',
      activo: agente.activo,
    })
    setErrores({})
    setModalError('')
    setModalVisible(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const nuevosErrores = {}
    if (!(formData.nombre_agente || '').trim())
      nuevosErrores.nombre_agente = 'El nombre es obligatorio.'
    if (!formData.id_banco) nuevosErrores.id_banco = 'Seleccione un banco.'
    if (!isValidCuenta(formData.numero_cuenta || ''))
      nuevosErrores.numero_cuenta = 'Cuenta inválida (solo números/guiones, 10-30 caracteres).'

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores)
      setModalError('Por favor revise los campos marcados en rojo.')
      console.log('Errores de validación:', nuevosErrores, 'FormData actual:', formData)
      return
    }

    try {
      const payload = {
        ...formData,
        id_banco: Number(formData.id_banco),
        id_sucursal: formData.id_sucursal ? Number(formData.id_sucursal) : null,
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
          <strong>Administración de Agentes Bancarios {empresa ? `— ${empresa}` : ''}</strong>
          <CButton color="primary" onClick={handleNuevo}>
            + Nuevo Agente
          </CButton>
        </CCardHeader>
        <CCardBody>
          {loading ? (
            <p>Cargando agentes...</p>
          ) : (
            <DataTableGenerico
              columns={[
                {
                  name: 'Nombre Agente',
                  selector: row => row.nombre_agente,
                  sortable: true,
                },
                {
                  name: 'Sucursal',
                  selector: row => row.sucursal_nombre,
                  sortable: true,
                  cell: row => row.sucursal_nombre || 'Sin sucursal'
                },
                {
                  name: 'Banco',
                  selector: row => row.banco_abreviatura || row.banco_nombre,
                  sortable: true,
                  minWidth: '130px',
                  cell: (row) => {
                    const bancoInfo = bancos.find((b) => b.id_banco === row.id_banco)
                    const logoSrc = row.banco_logo_url || bancoInfo?.logo_url || null

                    return (
                      <div className="d-flex align-items-center gap-2">
                        <LogoEntidad
                          tipo="banco"
                          src={logoSrc}
                          nombre={row.banco_abreviatura || row.banco_nombre}
                          size={28}
                          shape="circle"
                        />
                        <span className="fw-semibold">{row.banco_abreviatura || row.banco_nombre || 'N/A'}</span>
                      </div>
                    )
                  }
                },
                {
                  name: 'Número Cuenta',
                  selector: row => row.numero_cuenta,
                  sortable: true,
                },
                {
                  name: 'Estado',
                  selector: row => row.activo,
                  sortable: true,
                  cell: row => (
                    <CBadge color={row.activo ? 'success' : 'danger'}>
                      {row.activo ? 'Activo' : 'Inactivo'}
                    </CBadge>
                  )
                }
              ]}
              data={agentes}
              cargando={loading}
              buscador={true}
              exportar={true}
              nombreExportacion="agentes_reporte"
              mostrarNumeracion={true}
              accionesFila={[
                {
                  id: 'editar',
                  icono: cilPencil,
                  color: 'info',
                  title: 'Editar Agente',
                  onClick: (data) => handleEditar(data)
                }
              ]}
              paginationPerPage={15}
              noDataText="No se encontraron resultados."
            />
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
            {modalError && (
              <AutoDismissAlert color="danger" dismissible onClose={() => setModalError('')}>
                {modalError}
              </AutoDismissAlert>
            )}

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
              <CFormLabel>Banco *</CFormLabel>
              <SelectGenerico
                options={bancoOptions}
                value={bancoOptions.find((opt) => String(opt.value) === String(formData.id_banco)) || null}
                onChange={handleBancoChange}
                placeholder="-- Seleccione Banco --"
                isClearable
                isSearchable
                formatOptionLabel={(option) => (
                  <div className="d-flex align-items-center gap-2">
                    <LogoEntidad
                      tipo="banco"
                      src={option.logo_url}
                      nombre={option.abreviatura || option.nombre || option.label}
                      size={20}
                      shape="circle"
                    />
                    <span>{option.label}</span>
                  </div>
                )}
                styles={
                  errores.id_banco
                    ? {
                        control: (base) => ({
                          ...base,
                          borderColor: 'var(--cui-form-invalid-border-color, #e55353)',
                          '&:hover': {
                            borderColor: 'var(--cui-form-invalid-border-color, #e55353)',
                          },
                        }),
                      }
                    : undefined
                }
              />
              {errores.id_banco && (
                <CFormFeedback invalid className="d-block">
                  {errores.id_banco}
                </CFormFeedback>
              )}
            </div>

            <div className="mb-3">
              <CFormLabel>Sucursal</CFormLabel>
              <SelectGenerico
                options={sucursalOptions}
                value={sucursalOptions.find((opt) => String(opt.value) === String(formData.id_sucursal)) || null}
                onChange={handleSucursalChange}
                placeholder="-- Sin Sucursal --"
                isClearable
                isSearchable
              />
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
