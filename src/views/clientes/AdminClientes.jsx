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

  // Búsqueda y Paginación
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 10

  // Paginación directa
  const totalPages = Math.ceil(clientes.length / ITEMS_PER_PAGE)
  const paginatedClientes = clientes.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  )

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
                      setCurrentPage(1)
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
              <CTable hover responsive>
                <CTableHead>
                  <CTableRow>
                    <CTableHeaderCell>Documento</CTableHeaderCell>
                    <CTableHeaderCell>Cliente</CTableHeaderCell>
                    <CTableHeaderCell>Contacto</CTableHeaderCell>
                    <CTableHeaderCell>Dirección</CTableHeaderCell>
                    <CTableHeaderCell>Razón Social</CTableHeaderCell>
                    <CTableHeaderCell>Billeteras</CTableHeaderCell>
                    <CTableHeaderCell>Cuentas</CTableHeaderCell>
                    <CTableHeaderCell>Acciones</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {paginatedClientes.map((cliente) => (
                    <CTableRow key={cliente.id_cliente}>
                      <CTableDataCell>
                        <div className="fw-semibold">
                          {cliente.tipo_documento} {cliente.numero_documento}
                        </div>
                        {cliente.digito_verificador && (
                          <div className="small text-muted">
                            DigitoV: {cliente.digito_verificador}
                          </div>
                        )}
                      </CTableDataCell>

                      <CTableDataCell>
                        <div className="fw-semibold">
                          {cliente.tipo_cliente === 'NATURAL' ? (
                            <>
                              <CIcon icon={cilUser} className="me-2" />
                              {cliente.nombres} {cliente.apellidos}
                            </>
                          ) : (
                            <>
                              <CIcon icon={cilBank} className="me-2 text-primary" />
                              {cliente.razon_social}
                            </>
                          )}
                        </div>
                        <div className="small text-muted">{cliente.tipo_cliente}</div>
                      </CTableDataCell>

                      <CTableDataCell>
                        {cliente.correo && <div>{cliente.correo}</div>}
                        {cliente.telefono_fijo && (
                          <div className="small text-muted">{cliente.telefono_fijo}</div>
                        )}
                        {!cliente.correo && !cliente.telefono_fijo && '-'}
                      </CTableDataCell>

                      <CTableDataCell>
                        <div className="small">{cliente.direccion_fiscal || '-'}</div>
                      </CTableDataCell>

                      <CTableDataCell>
                        <div className="fw-semibold">{cliente.razon_social || '-'}</div>
                        {cliente.nombre_comercial && (
                          <div className="small text-muted">{cliente.nombre_comercial}</div>
                        )}
                      </CTableDataCell>
                      <CTableDataCell>
                        <CPopover
                          placement="bottom"
                          content={
                            cliente.billeteras_digitales?.length > 0 ? (
                              <div>
                                {cliente.billeteras_digitales.map((b, i) => (
                                  <div key={i}>
                                    {b.numero_telefono} - {b.billetera || 'Billetera'}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              'Sin billeteras'
                            )
                          }
                        >
                          <CBadge color="info" shape="rounded-pill" style={{ cursor: 'pointer' }}>
                            {cliente.billeteras_digitales?.length || 0}
                          </CBadge>
                        </CPopover>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CPopover
                          placement="bottom"
                          content={
                            cliente.cuentas_cliente?.length > 0 ? (
                              <div>
                                {cliente.cuentas_cliente.map((c, i) => (
                                  <div key={i}>
                                    {c.numero_cuenta} - {c.banco || 'Banco'}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              'Sin cuentas'
                            )
                          }
                        >
                          <CBadge
                            color="success"
                            shape="rounded-pill"
                            style={{ cursor: 'pointer' }}
                          >
                            {cliente.cuentas_cliente?.length || 0}
                          </CBadge>
                        </CPopover>
                      </CTableDataCell>
                      <CTableDataCell>
                        <CButton
                          color="info"
                          variant="ghost"
                          size="sm"
                          className="me-2"
                          onClick={() => {
                            setFormData({
                              ...cliente,
                              billeteras: cliente.billeteras_digitales || [],
                              cuentas: cliente.cuentas_cliente || [],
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
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                  {paginatedClientes.length === 0 && (
                    <CTableRow>
                      <CTableDataCell colSpan="8" className="text-center text-muted py-4">
                        No hay clientes para mostrar.
                      </CTableDataCell>
                    </CTableRow>
                  )}
                </CTableBody>
              </CTable>
            )}

            {/* Paginación deshabilitada temporalmente
            {!loading && totalPages > 1 && (
              <div className="mt-4 d-flex justify-content-center">
                <CPagination>
                  <CPaginationItem
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(currentPage - 1)}
                    style={{ cursor: 'pointer' }}
                  >
                    Anterior
                  </CPaginationItem>
                  {[...Array(totalPages)].map((_, i) => (
                    <CPaginationItem
                      key={i + 1}
                      active={i + 1 === currentPage}
                      onClick={() => setCurrentPage(i + 1)}
                      style={{ cursor: 'pointer' }}
                    >
                      {i + 1}
                    </CPaginationItem>
                  ))}
                  <CPaginationItem
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(currentPage + 1)}
                    style={{ cursor: 'pointer' }}
                  >
                    Siguiente
                  </CPaginationItem>
                </CPagination>
              </div>
            )}
            */}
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
