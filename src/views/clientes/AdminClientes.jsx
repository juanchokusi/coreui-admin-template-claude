import React, { useState, useEffect } from 'react'
import {
  CSpinner,
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  COffcanvasBody,
  CForm,
  CFormLabel,
  CFormInput,
  CFormSelect,
  CAlert,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CFormTextarea,
  // --- Añade estos de abajo ---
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
  CPopover,
  CPagination,
  CPaginationItem,
} from '@coreui/react'

import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilBan, cilWallet, cilBank, cilUser, cilShieldAlt } from '@coreui/icons'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../components/common/FilaExpandibleGenerica'

// Importamos nuestro servicio
import { listarClientes, cambiarEstadoClienteEmpresa } from '../../services/clientesService'
import SidebarCliente from './componentes/SidebarCliente'
import BuscadorCliente from '../remesas/componentes/BuscadorCliente'
import { useSession } from '../../hooks/useSession'
import { toUpperCaseText } from '../../utils/validaciones'

const GestionClientes = () => {
  // 1. Estados Reactivos
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sidebarVisible, setSidebarVisible] = useState(false)
  const [formError, setFormError] = useState('')
  const { token } = useSession()

  // Estado inicial de nuestro formulario
  const estadoInicial = {
    id_cliente: null,
    tipo_cliente: 'NATURAL',
    tipo_documento: 'DNI',
    numero_documento: '',
    nombres: '',
    apellidos: '',
    razon_social: '',
    nombre_comercial: '',
    direccion_fiscal: '',
    correo: '',
    telefono_fijo: '',
    digito_verificador: '',
    billeteras: [],
    cuentas: [],
  }

  const [formData, setFormData] = useState(estadoInicial)

  // Estados para Modal de Control de Admisión / Bloqueo en Empresa
  const [modalEstadoVisible, setModalEstadoVisible] = useState(false)
  const [clienteSeleccionadoEstado, setClienteSeleccionadoEstado] = useState(null)
  const [nuevoEstado, setNuevoEstado] = useState('ACTIVO')
  const [observacionesEstado, setObservacionesEstado] = useState('')
  const [guardandoEstado, setGuardandoEstado] = useState(false)
  const [mensajeEstado, setMensajeEstado] = useState(null)

  // 2. Modifica el handleInputChange existente:
  const handleInputChange = (e) => {
    const { name, value } = e.target

    // Guardamos el valor original
    let finalValue = value
    // Si el campo es nombres o apellidos, lo convertimos a mayúsculas
    if (name === 'nombres' || name === 'apellidos') {
      finalValue = toUpperCaseText(value)
    }
    // Ahora guardamos el valor final en el estado (aplícalo según sea tu setFormData)
    setFormData({ ...formData, [name]: finalValue })
  }

  //Cargar listado de clientes
  const cargarClientes = async () => {
    try {
      setLoading(true)
      setError('')

      // Enviamos la variable token que obtuvimos de nuestro hook
      const data = await listarClientes(token)

      setClientes(data || [])
    } catch (err) {
      setError('Error al cargar clientes.')
    } finally {
      setLoading(false)
    }
  }

  // 3. Efecto de montaje (se ejecuta una vez al inicio)
  useEffect(() => {
    cargarClientes()
  }, [])

  // Guardar cambio de estado de admisión en empresa
  const handleGuardarEstado = async () => {
    if (!clienteSeleccionadoEstado) return
    try {
      setGuardandoEstado(true)
      setMensajeEstado(null)
      const res = await cambiarEstadoClienteEmpresa(
        clienteSeleccionadoEstado.id_cliente,
        nuevoEstado,
        observacionesEstado,
        token
      )
      if (res.exito) {
        setModalEstadoVisible(false)
        await cargarClientes()
      } else {
        setMensajeEstado({ tipo: 'danger', texto: res.mensaje || 'Error al actualizar estado.' })
      }
    } catch (err) {
      setMensajeEstado({ tipo: 'danger', texto: 'Error inesperado al conectar con el servidor.' })
    } finally {
      setGuardandoEstado(false)
    }
  }

  const misAcciones = [
    {
      id: 'editar',
      icono: cilPencil,
      color: 'info',
      title: 'Editar/Asignar',
      onClick: (row) => {
        let bills = row.billeteras || []
        if (typeof bills === 'string') {
          try { bills = JSON.parse(bills) } catch (e) { bills = [] }
        }
        let cuent = row.cuentas || []
        if (typeof cuent === 'string') {
          try { cuent = JSON.parse(cuent) } catch (e) { cuent = [] }
        }
        
        setFormData({
          ...row,
          billeteras: bills,
          cuentas: cuent,
        })
        setSidebarVisible(true)
      }
    },
    {
      id: 'ban',
      icono: cilBan,
      color: 'danger',
      title: 'Control de Admisión / Bloqueo en Empresa',
      onClick: (row) => {
        setClienteSeleccionadoEstado(row)
        setNuevoEstado(row.estado_empresa || 'ACTIVO')
        setObservacionesEstado(row.observaciones_empresa || '')
        setMensajeEstado(null)
        setModalEstadoVisible(true)
      }
    }
  ]

  const ExpandedComponent = ({ data }) => (
    <FilaExpandibleGenerica>
      <CRow>
        <CCol md={6}>
          <p className="mb-1">
            <strong>Razón Social:</strong> {data.razon_social || 'No especificada'}
          </p>
          <p className="mb-1">
            <strong>Nombre Comercial:</strong> {data.nombre_comercial || 'No especificado'}
          </p>
          <p className="mb-1">
            <strong>Dirección Fiscal:</strong> {data.direccion_fiscal || 'No especificada'}
          </p>
        </CCol>
        <CCol md={6}>
          <p className="mb-1">
            <strong>Correo:</strong> {data.correo || 'No especificado'}
          </p>
          <p className="mb-1">
            <strong>Teléfono Fijo:</strong> {data.telefono_fijo || 'No especificado'}
          </p>
          <p className="mb-1">
            <strong>Admisión Empresa:</strong>{' '}
            <span className={`badge bg-${data.estado_empresa === 'BLOQUEADO' ? 'danger' : data.estado_empresa === 'OBSERVADO' ? 'warning' : 'success'}`}>
              {data.estado_empresa || 'ACTIVO'}
            </span>
            {data.observaciones_empresa ? ` — Obs: ${data.observaciones_empresa}` : ''}
          </p>
          <p className="mb-0">
            <strong>Auditoría:</strong> Creado por: {data.creado_por || 'N/A'} - Actualizado por:{' '}
            {data.actualizado_por || 'N/A'}
          </p>
        </CCol>
      </CRow>
    </FilaExpandibleGenerica>
  )

  const columns = [
    {
      name: 'Documento',
      selector: (row) => row.numero_documento,
      sortable: true,
      cell: (row) => (
        <div>
          <div className="fw-semibold">
            {row.tipo_documento} {row.numero_documento}
          </div>
          {row.digito_verificador && (
            <div className="small text-muted">DigitoV: {row.digito_verificador}</div>
          )}
        </div>
      ),
    },
    {
      name: 'Cliente',
      selector: (row) =>
        row.tipo_cliente === 'NATURAL' ? row.apellidos + ' ' + row.nombres : row.razon_social,
      sortable: true,
      grow: 1.5,
      minWidth: '250px',
      cell: (row) => (
        <div>
          <div className="fw-semibold">
            {row.tipo_cliente === 'NATURAL' ? (
              <>
                <CIcon icon={cilUser} className="me-2" />
                {row.nombres} {row.apellidos}
              </>
            ) : (
              <>
                <CIcon icon={cilBank} className="me-2 text-primary" />
                {row.razon_social}
              </>
            )}
          </div>
          <div className="small text-muted">{row.tipo_cliente}</div>
        </div>
      ),
    },
    {
      name: 'Billeteras',
      cell: (row) => {
        let bills = row.billeteras || []
        if (typeof bills === 'string') {
          try { bills = JSON.parse(bills) } catch (e) { bills = [] }
        }
        return !bills || bills.length === 0 ? (
          <span className="text-muted small">Sin billeteras</span>
        ) : (
          <div className="d-flex flex-column">
            {bills.map((b, i) => (
              <span key={i} className="small fw-semibold text-nowrap">
                {b.nombre_billetera || 'Billetera'} - {b.numero_telefono}
              </span>
            ))}
          </div>
        )
      },
    },
    {
      name: 'Cuentas',
      cell: (row) => {
        let cuent = row.cuentas || []
        if (typeof cuent === 'string') {
          try { cuent = JSON.parse(cuent) } catch (e) { cuent = [] }
        }
        return !cuent || cuent.length === 0 ? (
          <span className="text-muted small">Sin cuentas</span>
        ) : (
          <div className="d-flex flex-column">
            {cuent.map((c, i) => (
              <span key={i} className="small fw-semibold text-nowrap">
                {c.abreviatura_banco || 'Banco'} - {c.numero_cuenta}
              </span>
            ))}
          </div>
        )
      },
    },
    {
      name: 'Admisión Empresa',
      selector: (row) => row.estado_empresa || 'ACTIVO',
      sortable: true,
      width: '150px',
      cell: (row) => {
        const estado = row.estado_empresa || 'ACTIVO'
        let color = 'success'
        if (estado === 'BLOQUEADO') color = 'danger'
        else if (estado === 'OBSERVADO') color = 'warning'

        return (
          <div>
            <CBadge color={color} className="text-uppercase">{estado}</CBadge>
            {row.observaciones_empresa && (
              <div 
                className="small text-muted text-truncate mt-1" 
                style={{ maxWidth: '130px' }} 
                title={row.observaciones_empresa}
              >
                {row.observaciones_empresa}
              </div>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <strong>Gestión de Clientes</strong>
            <CButton
              color="primary"
              onClick={() => {
                setFormData(estadoInicial)
                setSidebarVisible(true)
              }}
            >
              <CIcon icon={cilPlus} className="me-2" />
              Nuevo Cliente
            </CButton>
          </CCardHeader>
          <CCardBody>
            {error && <div className="text-danger mb-3">{error}</div>}

            <CRow className="mb-3">
              <CCol md={8}>
                <BuscadorCliente
                  label="Buscador de Clientes Avanzado"
                  modoCompleto={true}
                  onResultadosObtenidos={(resultados) => {
                    if (resultados && resultados.length > 0) {
                      setClientes(resultados)
                    } else {
                      cargarClientes() // Si no hay resultados o se limpia, recargamos todos
                    }
                  }}
                />
                <CButton
                  color="secondary"
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={cargarClientes}
                >
                  Limpiar búsqueda y mostrar todos
                </CButton>
              </CCol>
            </CRow>

            {loading ? (
              <div className="text-center my-5">
                <CSpinner color="primary" variant="grow" />
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                <div className="flex-grow-1 overflow-auto">
                  <DataTableGenerico
                    columns={columns}
                    data={clientes}
                    cargando={false}
                    buscador={false}
                    exportar={true}
                    nombreExportacion="clientes_reporte"
                    mostrarNumeracion={true}
                    accionesFila={misAcciones}
                    paginationPerPage={15}
                    expandableRows
                    expandableRowsComponent={ExpandedComponent}
                    noDataText="No se encontraron clientes."
                  />
                </div>
              </div>
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* Sidebar para Crear/Editar Cliente */}
      <SidebarCliente
        visible={sidebarVisible}
        onClose={() => {
          setSidebarVisible(false)
          setFormData(estadoInicial)
        }}
        onSaveSuccess={() => {
          setSidebarVisible(false)
          setFormData(estadoInicial)
          cargarClientes()
        }}
        formData={formData}
        setFormData={setFormData}
        error={formError}
      />

      {/* Modal para Control de Admisión / Bloqueo Local por Empresa (RN-NAT-02) */}
      <CModal
        visible={modalEstadoVisible}
        onClose={() => setModalEstadoVisible(false)}
        backdrop="static"
      >
        <CModalHeader closeButton>
          <CModalTitle className="fs-6 d-flex align-items-center">
            <CIcon icon={cilShieldAlt} className="me-2 text-primary" />
            Control de Admisión Local (Empresa)
          </CModalTitle>
        </CModalHeader>
        <CModalBody>
          {clienteSeleccionadoEstado && (
            <>
              <CAlert color="info" className="small py-2 mb-3">
                <strong>Regla RN-NAT-02:</strong> El estado de admisión o bloqueo es exclusivo y local para su empresa actual. No afecta la visibilidad ni el historial en otras empresas del sistema.
              </CAlert>

              <div className="mb-3 p-2 rounded bg-light border">
                <div className="fw-bold text-dark">
                  {clienteSeleccionadoEstado.tipo_cliente === 'NATURAL'
                    ? `${clienteSeleccionadoEstado.nombres} ${clienteSeleccionadoEstado.apellidos}`
                    : clienteSeleccionadoEstado.razon_social}
                </div>
                <div className="small text-muted">
                  {clienteSeleccionadoEstado.tipo_documento}: {clienteSeleccionadoEstado.numero_documento}
                </div>
              </div>

              {mensajeEstado && (
                <CAlert color={mensajeEstado.tipo} className="small py-2 mb-3">
                  {mensajeEstado.texto}
                </CAlert>
              )}

              <div className="mb-3">
                <CFormLabel className="small fw-semibold">Estado de Admisión en su Empresa</CFormLabel>
                <CFormSelect
                  value={nuevoEstado}
                  onChange={(e) => setNuevoEstado(e.target.value)}
                >
                  <option value="ACTIVO">ACTIVO (Habilitado para operar)</option>
                  <option value="OBSERVADO">OBSERVADO (Alerta preventiva al operador)</option>
                  <option value="BLOQUEADO">BLOQUEADO (Operaciones estrictamente prohibidas)</option>
                </CFormSelect>
              </div>

              <div className="mb-3">
                <CFormLabel className="small fw-semibold">Observaciones / Motivo</CFormLabel>
                <CFormTextarea
                  rows={3}
                  placeholder="Ingrese el motivo de la observación o bloqueo (ej. sospecha de fraude, queja comercial, validación pendiente)..."
                  value={observacionesEstado}
                  onChange={(e) => setObservacionesEstado(e.target.value)}
                />
              </div>
            </>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            variant="ghost"
            onClick={() => setModalEstadoVisible(false)}
            disabled={guardandoEstado}
          >
            Cancelar
          </CButton>
          <CButton
            color={nuevoEstado === 'BLOQUEADO' ? 'danger' : nuevoEstado === 'OBSERVADO' ? 'warning' : 'primary'}
            onClick={handleGuardarEstado}
            disabled={guardandoEstado}
          >
            {guardandoEstado ? <CSpinner size="sm" /> : 'Guardar Estado'}
          </CButton>
        </CModalFooter>
      </CModal>
    </CRow>
  )
}

export default GestionClientes
