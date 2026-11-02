import React, { useState, useEffect, useCallback } from 'react'
import { CCardBody, CCardHeader, CCol, CRow, CButton, CBadge } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilBank, cilList, cilPlus } from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { tienePermiso, getFechaActualLima } from '../../utils/validaciones'
import { cuentasEmpresaService } from '../../services/cuentasEmpresaService'
import PanelOperacionesCuenta from './componentes/PanelOperacionesCuenta'
import TablaMovimientosCuenta from './componentes/TablaMovimientosCuenta'
import ModalAnularMovimiento from './componentes/ModalAnularMovimiento'
import TicketMovimientoCuenta from './componentes/TicketMovimientoCuenta'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import CardGenerico from '../../components/common/CardGenerico'

const OperacionesCuentas = () => {
  const limaHoy = getFechaActualLima()
  const { token, rol } = useSession()

  // Estados de carga y datos
  const [cuentas, setCuentas] = useState([])
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState(null)
  const [tiposTransaccion, setTiposTransaccion] = useState([])
  const [movimientos, setMovimientos] = useState([])

  const [loadingCuentas, setLoadingCuentas] = useState(false)
  const [loadingMovimientos, setLoadingMovimientos] = useState(false)

  // Estados de control de UI
  const [sidebarVisible, setSidebarVisible] = useState(false)
  const [fechaSeleccionada, setFechaSeleccionada] = useState(limaHoy)

  // Modales
  const [modalAnularVisible, setModalAnularVisible] = useState(false)
  const [movimientoAAnular, setMovimientoAAnular] = useState(null)

  const [modalTicketVisible, setModalTicketVisible] = useState(false)
  const [movimientoATicket, setMovimientoATicket] = useState(null)

  // Alertas
  const [alertSuccess, setAlertSuccess] = useState('')
  const [alertError, setAlertError] = useState('')

  const puedeVerHistorial = tienePermiso(rol, ['ADMIN', 'SUPERVISOR'])

  // 1. Cargar catálogo de cuentas accesibles según el rol/asignación
  const cargarCuentas = useCallback(async () => {
    if (!token) return
    try {
      setLoadingCuentas(true)
      const data = await cuentasEmpresaService.listarCuentasPorEmpleado(token)
      setCuentas(data || [])

      setCuentaSeleccionada((prev) => {
        if (!prev) return null
        return (data || []).find((c) => c.id_cuenta_empresa === prev.id_cuenta_empresa) || prev
      })
    } catch (err) {
      console.error('Error al cargar cuentas empresa:', err)
      setAlertError(err.message || 'Error al obtener la lista de cuentas.')
    } finally {
      setLoadingCuentas(false)
    }
  }, [token])

  // 2. Cargar catálogo de tipos de transacción aplicables a empresas
  const cargarTiposTransaccion = useCallback(async () => {
    if (!token) return
    try {
      const data = await cuentasEmpresaService.listarTiposTransaccionEmpresa(token)
      setTiposTransaccion(data || [])
    } catch (err) {
      console.error('Error al cargar tipos de transacción:', err)
    }
  }, [token])

  // 3. Cargar movimientos de la cuenta seleccionada
  const idCuentaActiva = cuentaSeleccionada?.id_cuenta_empresa

  const cargarMovimientos = useCallback(async () => {
    if (!token || !idCuentaActiva) {
      setMovimientos([])
      return
    }

    try {
      setLoadingMovimientos(true)
      const data = await cuentasEmpresaService.listarMovimientosCuenta(
        token,
        idCuentaActiva,
        fechaSeleccionada,
      )
      setMovimientos(data || [])
    } catch (err) {
      console.error('Error al cargar movimientos de cuenta:', err)
      setAlertError(err.message || 'Error al cargar el historial de movimientos.')
    } finally {
      setLoadingMovimientos(false)
    }
  }, [token, idCuentaActiva, fechaSeleccionada])

  // Carga inicial de cuentas y tipos
  useEffect(() => {
    let ignore = false
    if (!token) return

    Promise.resolve().then(async () => {
      if (!ignore) {
        await cargarCuentas()
        await cargarTiposTransaccion()
      }
    })

    return () => {
      ignore = true
    }
  }, [token, cargarCuentas, cargarTiposTransaccion])

  // Cargar movimientos cuando cambia la cuenta o fecha
  useEffect(() => {
    let ignore = false
    if (!token || !idCuentaActiva) {
      return
    }

    Promise.resolve().then(async () => {
      if (!ignore) {
        await cargarMovimientos()
      }
    })

    return () => {
      ignore = true
    }
  }, [token, idCuentaActiva, fechaSeleccionada, cargarMovimientos])

  // Manejar selección de cuenta desde el sidebar (doble clic)
  const handleSelectCuenta = (cuenta) => {
    setCuentaSeleccionada(cuenta)
  }

  // Manejar guardado exitoso de un movimiento
  const handleGuardadoExitoso = (resultado) => {
    setSidebarVisible(false)
    setAlertSuccess('Movimiento registrado exitosamente.')
    cargarCuentas()
    cargarMovimientos()

    // Ofrecer constancia térmica opcional con los datos devueltos
    if (resultado && resultado.id_transaccion_cuenta) {
      setMovimientoATicket(resultado)
      setModalTicketVisible(true)
    }
  }

  // Manejar click en anular movimiento
  const handleAnularClick = (mov) => {
    setMovimientoAAnular(mov)
    setModalAnularVisible(true)
  }

  // Manejar anulación exitosa
  const handleAnulacionExitosa = () => {
    setAlertSuccess('Movimiento anulado correctamente y saldo revertido.')
    cargarCuentas()
    cargarMovimientos()
  }

  // Manejar click en imprimir comprobante
  const handleImprimirClick = (mov) => {
    setMovimientoATicket(mov)
    setModalTicketVisible(true)
  }

  const simboloMoneda = cuentaSeleccionada?.moneda === 'USD' ? '$' : 'S/.'
  const saldoActualNum = Number(cuentaSeleccionada?.saldo_actual) || 0

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CardGenerico className="mb-4 shadow-sm border-top-primary border-top-3">
            <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2 py-3 bg-transparent border-bottom">
              <div>
                <h5 className="mb-0 fw-bold text-body d-flex align-items-center">
                  <CIcon icon={cilBank} className="me-2 text-primary" />
                  Operaciones Cuentas/Empresa (Asociados)
                </h5>
                <small className="text-muted">
                  {fechaSeleccionada === limaHoy
                    ? 'Movimientos del Día'
                    : `Movimientos del ${fechaSeleccionada.split('-').reverse().join('/')}`}
                </small>
              </div>

              <div className="d-flex gap-3 align-items-center flex-wrap">
                {/* Selector de fecha para auditoría de días pasados */}
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-muted me-1">Fecha:</span>
                  <input
                    type="date"
                    className="form-control form-control-sm bg-body text-body border"
                    value={fechaSeleccionada}
                    onChange={(e) => setFechaSeleccionada(e.target.value)}
                    max={limaHoy}
                    disabled={!puedeVerHistorial}
                    title={
                      !puedeVerHistorial
                        ? 'Solo Supervisores o Administradores pueden consultar fechas pasadas'
                        : 'Seleccionar fecha de consulta'
                    }
                    style={{ width: '145px' }}
                  />
                </div>

                {/* Botón principal para abrir el panel lateral */}
                <CButton
                  color="primary"
                  onClick={() => setSidebarVisible(true)}
                  className="text-nowrap d-flex align-items-center shadow-sm"
                >
                  <CIcon icon={cilList} className="me-2" />
                  {cuentaSeleccionada ? 'Cambiar / Operar Cuenta' : 'Seleccionar Cuenta'}
                </CButton>
              </div>
            </CCardHeader>

            <CCardBody>
              {/* Alertas informativas */}
              {alertSuccess && (
                <AutoDismissAlert
                  color="success"
                  message={alertSuccess}
                  onClose={() => setAlertSuccess('')}
                />
              )}
              {alertError && (
                <AutoDismissAlert
                  color="danger"
                  message={alertError}
                  onClose={() => setAlertError('')}
                />
              )}

              {/* Ficha resumen de la cuenta activa si está seleccionada */}
              {cuentaSeleccionada && (
                <CardGenerico className="p-3 mb-3 bg-body-secondary rounded border border-primary border-opacity-25 d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-primary fs-6">
                        {cuentaSeleccionada.banco_abreviatura || cuentaSeleccionada.banco_nombre}
                      </span>
                      <h5 className="mb-0 font-monospace fw-bold text-body">
                        {cuentaSeleccionada.numero_cuenta}
                      </h5>
                      <CBadge color={cuentaSeleccionada.moneda === 'USD' ? 'info' : 'secondary'}>
                        {cuentaSeleccionada.moneda}
                      </CBadge>
                    </div>
                    <div className="text-muted small mt-1">
                      Asociado responsable:{' '}
                      <strong className="text-body">
                        {cuentaSeleccionada.empleado_asignado_nombre || 'Sin asignar'}
                      </strong>
                      {cuentaSeleccionada.alias_cuenta && (
                        <span className="ms-2">
                          | Alias: <em>{cuentaSeleccionada.alias_cuenta}</em>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-end">
                    <span className="text-muted small">Saldo Disponible Actual</span>
                    <h3
                      className={`mb-0 fw-bold ${saldoActualNum < 0 ? 'text-danger' : 'text-success'}`}
                    >
                      {simboloMoneda}{' '}
                      {saldoActualNum.toLocaleString('es-PE', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </h3>
                  </div>
                </CardGenerico>
              )}

              {/* Tabla de Movimientos de la Cuenta */}
              <TablaMovimientosCuenta
                cuenta={cuentaSeleccionada}
                movimientos={movimientos}
                loading={loadingMovimientos}
                puedeVerHistorial={puedeVerHistorial}
                onAnularClick={handleAnularClick}
                onImprimirClick={handleImprimirClick}
                onRefresh={cargarMovimientos}
              />
            </CCardBody>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Sidebar / Offcanvas para seleccionar cuenta y registrar movimiento */}
      <PanelOperacionesCuenta
        visible={sidebarVisible}
        setVisible={setSidebarVisible}
        cuentas={cuentas}
        cuentaSeleccionada={cuentaSeleccionada}
        onSelectCuenta={handleSelectCuenta}
        tiposTransaccion={tiposTransaccion}
        token={token}
        onGuardadoExitoso={handleGuardadoExitoso}
        loadingCuentas={loadingCuentas}
      />

      {/* Modal de Anulación de Movimiento */}
      <ModalAnularMovimiento
        visible={modalAnularVisible}
        onClose={() => {
          setModalAnularVisible(false)
          setMovimientoAAnular(null)
        }}
        movimiento={movimientoAAnular}
        simboloMoneda={simboloMoneda}
        token={token}
        onAnulacionExitosa={handleAnulacionExitosa}
      />

      {/* Modal de Impresión de Ticket Térmico Opcional */}
      <TicketMovimientoCuenta
        visible={modalTicketVisible}
        onClose={() => {
          setModalTicketVisible(false)
          setMovimientoATicket(null)
        }}
        movimiento={movimientoATicket}
        cuenta={cuentaSeleccionada}
      />
    </>
  )
}

export default OperacionesCuentas
