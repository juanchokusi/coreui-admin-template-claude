import React, { useState, useEffect } from 'react'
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
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CAlert,
  CNav,
  CNavItem,
  CNavLink,
  CTabContent,
  CTabPane,
  CFormCheck,
  CBadge
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilBank, cilUser, cilHome, cilPencil, cilList } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { branchService } from '../../services/branchService'
import { employeeService } from '../../services/employeeService'
import { agenteBancarioService } from '../../services/agenteBancarioService'
import { companyService } from '../../services/companyService'
import { asignacionesService } from '../../services/asignacionesService'

const AsignacionesAdmin = () => {
  const { token } = useSession()

  const [activeTab, setActiveTab] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Datos Base
  const [sucursales, setSucursales] = useState([])
  const [empleados, setEmpleados] = useState([])
  const [agentesDisponibles, setAgentesDisponibles] = useState([])
  const [cuentasDisponibles, setCuentasDisponibles] = useState([])

  // Modal Agentes -> Sucursal
  const [modalAgentesVisible, setModalAgentesVisible] = useState(false)
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState(null)
  const [agentesAsignados, setAgentesAsignados] = useState([]) // UUIDs

  // Modal Cuentas -> Empleado
  const [modalCuentasVisible, setModalCuentasVisible] = useState(false)
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null)
  const [cuentaAsignada, setCuentaAsignada] = useState(null) // UUID

  useEffect(() => {
    cargarDatosBase()
  }, [token])

  const cargarDatosBase = async () => {
    if (!token) return
    setLoading(true)
    try {
      // Usamos los servicios existentes
      const [listaSucursales, listaEmpleados, listaAgentes, listaCuentas] = await Promise.all([
        branchService.listarSucursales(token),
        employeeService.listarEmpleados(token),
        agenteBancarioService.listarAgentes(token),
        companyService.listarCuentasEmpresa(token),
      ])
      
      setSucursales(listaSucursales)
      setEmpleados(listaEmpleados)
      setAgentesDisponibles(listaAgentes)
      setCuentasDisponibles(listaCuentas)
    } catch (err) {
      setError(err.message || 'Error al cargar datos base')
    } finally {
      setLoading(false)
    }
  }

  // =======================================================================
  // FLUJO: ASIGNAR AGENTES A SUCURSAL
  // =======================================================================
  const handleAbrirAsignarAgentes = async (sucursal) => {
    setError('')
    setSuccess('')
    setSucursalSeleccionada(sucursal)
    try {
      const asignados = await asignacionesService.listarAsignacionesAgentesSucursal(token, sucursal.id_sucursal)
      setAgentesAsignados(asignados.map(a => a.id_agente))
      setModalAgentesVisible(true)
    } catch (err) {
      setError('Error al cargar agentes asignados: ' + err.message)
    }
  }

  const toggleAgente = (idAgente) => {
    setAgentesAsignados(prev => 
      prev.includes(idAgente) 
        ? prev.filter(id => id !== idAgente) 
        : [...prev, idAgente]
    )
  }

  const handleGuardarAgentes = async () => {
    setError('')
    setSuccess('')
    try {
      const agentesPayload = agentesAsignados.map(id => ({ id_agente: id }))
      await asignacionesService.guardarAsignacionesAgentesSucursal(
        token, 
        sucursalSeleccionada.id_sucursal, 
        agentesPayload
      )
      setSuccess('Agentes asignados correctamente.')
      setModalAgentesVisible(false)
    } catch (err) {
      setError('Error al guardar: ' + err.message)
    }
  }

  // =======================================================================
  // FLUJO: ASIGNAR CUENTAS A EMPLEADO (1 a 1)
  // =======================================================================
  const handleAbrirAsignarCuentas = async (empleado) => {
    setError('')
    setSuccess('')
    setEmpleadoSeleccionado(empleado)
    try {
      const asignadas = await asignacionesService.listarAsignacionesCuentasEmpleado(token, empleado.id_empleado)
      setCuentaAsignada(asignadas.length > 0 ? asignadas[0].id_cuenta_empresa : null)
      setModalCuentasVisible(true)
    } catch (err) {
      setError('Error al cargar cuentas asignadas: ' + err.message)
    }
  }

  const handleSeleccionarCuenta = (idCuenta) => {
    // Si selecciona la misma, la deseleccionamos para permitir dejarlo sin cuenta
    setCuentaAsignada(prev => prev === idCuenta ? null : idCuenta)
  }

  const handleGuardarCuentas = async () => {
    setError('')
    setSuccess('')
    try {
      await asignacionesService.guardarAsignacionesCuentasEmpleado(
        token, 
        empleadoSeleccionado.id_empleado, 
        cuentaAsignada
      )
      setSuccess('Cuenta asignada correctamente.')
      setModalCuentasVisible(false)
    } catch (err) {
      setError('Error al guardar: ' + err.message)
    }
  }

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4 shadow-sm border-0">
          <CCardHeader className="d-flex justify-content-between align-items-center py-3 bg-white">
            <h5 className="mb-0 text-primary">
              <CIcon icon={cilList} className="me-2" />
              Gestión de Asignaciones
            </h5>
          </CCardHeader>
          <CCardBody>
            {error && <CAlert color="danger" dismissible onClose={() => setError('')}>{error}</CAlert>}
            {success && <CAlert color="success" dismissible onClose={() => setSuccess('')}>{success}</CAlert>}

            <CNav variant="tabs" className="mb-4">
              <CNavItem>
                <CNavLink active={activeTab === 1} onClick={() => setActiveTab(1)} style={{ cursor: 'pointer' }}>
                  <CIcon icon={cilHome} className="me-2" />
                  Agentes por Sucursal
                </CNavLink>
              </CNavItem>
              <CNavItem>
                <CNavLink active={activeTab === 2} onClick={() => setActiveTab(2)} style={{ cursor: 'pointer' }}>
                  <CIcon icon={cilUser} className="me-2" />
                  Cuentas por Empleado
                </CNavLink>
              </CNavItem>
            </CNav>

            <CTabContent>
              {/* TAB 1: SUCURSALES */}
              <CTabPane visible={activeTab === 1}>
                {loading ? <div className="text-center py-4">Cargando...</div> : (
                  <CTable align="middle" responsive hover className="mb-0 border">
                    <CTableHead color="light">
                      <CTableRow>
                        <CTableHeaderCell>Sucursal</CTableHeaderCell>
                        <CTableHeaderCell>Ubicación</CTableHeaderCell>
                        <CTableHeaderCell>Estado</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">Asignar Agentes</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {sucursales.map(sucursal => (
                        <CTableRow key={sucursal.id_sucursal}>
                          <CTableDataCell className="fw-semibold">
                            {sucursal.nombre}
                          </CTableDataCell>
                          <CTableDataCell>{sucursal.direccion || '-'}</CTableDataCell>
                          <CTableDataCell>
                            <CBadge color={sucursal.activo ? 'success' : 'secondary'}>
                              {sucursal.activo ? 'Activa' : 'Inactiva'}
                            </CBadge>
                          </CTableDataCell>
                          <CTableDataCell className="text-center">
                            <CButton 
                              color="primary" 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleAbrirAsignarAgentes(sucursal)}
                              disabled={!sucursal.activo}
                            >
                              <CIcon icon={cilBank} className="me-1" />
                              Gestionar Agentes
                            </CButton>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                )}
              </CTabPane>

              {/* TAB 2: EMPLEADOS */}
              <CTabPane visible={activeTab === 2}>
                {loading ? <div className="text-center py-4">Cargando...</div> : (
                  <CTable align="middle" responsive hover className="mb-0 border">
                    <CTableHead color="light">
                      <CTableRow>
                        <CTableHeaderCell>Código</CTableHeaderCell>
                        <CTableHeaderCell>Empleado</CTableHeaderCell>
                        <CTableHeaderCell>Rol</CTableHeaderCell>
                        <CTableHeaderCell>Estado</CTableHeaderCell>
                        <CTableHeaderCell className="text-center">Asignar Cuentas</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {empleados.map(emp => (
                        <CTableRow key={emp.id_empleado}>
                          <CTableDataCell>
                            <small className="text-monospace bg-light px-1 rounded">
                              {emp.codigo_empleado}
                            </small>
                          </CTableDataCell>
                          <CTableDataCell className="fw-semibold">
                            {emp.nombres} {emp.apellidos}
                          </CTableDataCell>
                          <CTableDataCell>
                            <CBadge color="info">{emp.rol}</CBadge>
                          </CTableDataCell>
                          <CTableDataCell>
                            <CBadge color={emp.activo ? 'success' : 'secondary'}>
                              {emp.activo ? 'Activo' : 'Inactivo'}
                            </CBadge>
                          </CTableDataCell>
                          <CTableDataCell className="text-center">
                            <CButton 
                              color="primary" 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleAbrirAsignarCuentas(emp)}
                              disabled={!emp.activo}
                            >
                              <CIcon icon={cilBank} className="me-1" />
                              Gestionar Cuentas
                            </CButton>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                )}
              </CTabPane>
            </CTabContent>
          </CCardBody>
        </CCard>
      </CCol>

      {/* MODAL: ASIGNAR AGENTES A SUCURSAL */}
      <CModal visible={modalAgentesVisible} onClose={() => setModalAgentesVisible(false)} size="lg">
        <CModalHeader>
          <CModalTitle>Asignar Agentes a: <span className="text-primary">{sucursalSeleccionada?.nombre}</span></CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="text-muted small mb-4">
            Seleccione los agentes bancarios operativos que estarán disponibles para esta sucursal.
            Recuerde que un agente solo puede estar asignado activamente a una sucursal a la vez.
          </p>
          
          <h6 className="text-primary mt-3 border-bottom pb-2">Agentes Asignados a la Sucursal</h6>
          <div className="list-group mb-4">
            {agentesDisponibles.filter(a => a.activo && agentesAsignados.includes(a.id_agente)).length === 0 ? (
              <div className="text-center text-muted p-3">Esta sucursal no tiene agentes asignados.</div>
            ) : (
              agentesDisponibles.filter(a => a.activo && agentesAsignados.includes(a.id_agente)).map(agente => (
                <label key={agente.id_agente} className="list-group-item d-flex justify-content-between align-items-center list-group-item-action cursor-pointer bg-light">
                  <div>
                    <div className="fw-bold">{agente.nombre_agente}</div>
                    <small className="text-muted">{agente.banco_nombre} - Cta: {agente.numero_cuenta}</small>
                  </div>
                  <CButton size="sm" color="danger" variant="outline" onClick={() => toggleAgente(agente.id_agente)}>
                    Quitar
                  </CButton>
                </label>
              ))
            )}
          </div>

          <h6 className="text-success border-bottom pb-2">Agentes Disponibles (Sin asignar)</h6>
          <div className="list-group">
            {agentesDisponibles.filter(a => a.activo && !agentesAsignados.includes(a.id_agente) && !a.id_sucursal).length === 0 ? (
              <div className="text-center text-muted p-3">No hay agentes libres.</div>
            ) : (
              agentesDisponibles.filter(a => a.activo && !agentesAsignados.includes(a.id_agente) && !a.id_sucursal).map(agente => (
                <label key={agente.id_agente} className="list-group-item d-flex justify-content-between align-items-center list-group-item-action cursor-pointer">
                  <div>
                    <div className="fw-bold">{agente.nombre_agente}</div>
                    <small className="text-muted">{agente.banco_nombre} - Cta: {agente.numero_cuenta}</small>
                  </div>
                  <CButton size="sm" color="success" variant="outline" onClick={() => toggleAgente(agente.id_agente)}>
                    Asignar
                  </CButton>
                </label>
              ))
            )}
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalAgentesVisible(false)}>Cancelar</CButton>
          <CButton color="primary" onClick={handleGuardarAgentes}>Guardar Cambios</CButton>
        </CModalFooter>
      </CModal>

      {/* MODAL: ASIGNAR CUENTAS A EMPLEADO */}
      <CModal visible={modalCuentasVisible} onClose={() => setModalCuentasVisible(false)} size="lg">
        <CModalHeader>
          <CModalTitle>Asignar Cuentas a: <span className="text-primary">{empleadoSeleccionado?.nombres} {empleadoSeleccionado?.apellidos}</span></CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="text-muted small mb-4">
            Seleccione la cuenta de la empresa que este empleado podrá administrar.
            Una cuenta solo puede ser operada por un empleado a la vez. (Seleccione nuevamente para desmarcar)
          </p>
          <div className="list-group">
            {cuentasDisponibles.filter(c => c.activo).length === 0 ? (
              <div className="text-center text-muted p-3">No hay cuentas de empresa activas disponibles.</div>
            ) : (
              cuentasDisponibles.filter(c => c.activo).map(cuenta => (
                <label key={cuenta.id_cuenta_empresa} className="list-group-item d-flex justify-content-between align-items-center list-group-item-action cursor-pointer">
                  <div>
                    <div className="fw-bold">{cuenta.banco_nombre}</div>
                    <small className="text-muted">Nro. Cuenta: {cuenta.numero_cuenta}</small>
                  </div>
                  <CFormCheck 
                    type="radio"
                    name="cuentaEmpresaRadio"
                    checked={cuentaAsignada === cuenta.id_cuenta_empresa}
                    onChange={() => handleSeleccionarCuenta(cuenta.id_cuenta_empresa)}
                  />
                </label>
              ))
            )}
          </div>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalCuentasVisible(false)}>Cancelar</CButton>
          <CButton color="primary" onClick={handleGuardarCuentas}>Guardar Cambios</CButton>
        </CModalFooter>
      </CModal>

    </CRow>
  )
}

export default AsignacionesAdmin
