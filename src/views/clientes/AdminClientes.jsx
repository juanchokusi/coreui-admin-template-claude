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
import { cilPlus, cilPencil, cilBan, cilWallet, cilBank, cilUser } from '@coreui/icons'
import DataTable from 'react-data-table-component'

// Importamos nuestro servicio
import { listarClientes } from '../../services/clientesService'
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

  const customStyles = {
    headRow: {
      style: {
        backgroundColor: '#f8f9fa',
        color: '#768192',
        fontWeight: '600',
      },
    },
    cells: {
      style: {
        paddingTop: '8px',
        paddingBottom: '8px',
      },
    },
  }

  const ExpandedComponent = ({ data }) => (
    <div className="p-3 bg-light border-bottom">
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
          <p className="mb-0">
            <strong>Auditoría:</strong> Creado por: {data.creado_por || 'N/A'} - Actualizado por:{' '}
            {data.actualizado_por || 'N/A'}
          </p>
        </CCol>
      </CRow>
    </div>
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
      name: 'Acciones',
      center: true,
      cell: (row) => (
        <div className="text-center text-nowrap">
          <CButton
            color="info"
            variant="ghost"
            size="sm"
            className="me-2"
            onClick={() => {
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
            }}
            title="Editar/Asignar"
          >
            <CIcon icon={cilPencil} />
          </CButton>
          <CButton color="danger" variant="ghost" size="sm">
            <CIcon icon={cilBan} />
          </CButton>
        </div>
      ),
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
                  <DataTable
                    columns={columns}
                    data={clientes}
                    pagination
                    paginationPerPage={15}
                    paginationRowsPerPageOptions={[10, 15, 30, 50, 100]}
                    paginationComponentOptions={{
                      rowsPerPageText: 'Filas por página:',
                      rangeSeparatorText: 'de',
                      selectAllRowsItem: true,
                      selectAllRowsItemText: 'Todos',
                    }}
                    customStyles={customStyles}
                    striped
                    highlightOnHover
                    pointerOnHover
                    expandableRows
                    expandableRowsComponent={ExpandedComponent}
                    noDataComponent="No se encontraron clientes"
                    responsive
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
    </CRow>
  )
}

export default GestionClientes
