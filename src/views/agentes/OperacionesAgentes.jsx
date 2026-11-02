import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilBank,
  cilList,
  cilPlus,
  cilLockLocked,
  cilCheckCircle,
  cilCash,
  cilCreditCard,
  cilWallet,
} from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import {
  tienePermiso,
  getFechaActualLima,
  formatMoneySoles,
  formatMoneyDivisa,
} from '../../utils/validaciones'
import { agenteBancarioService } from '../../services/agenteBancarioService'
import PanelOperacionesAgente from './componentes/PanelOperacionesAgente'
import TablaMovimientosAgente from './componentes/TablaMovimientosAgente'
import ModalAperturarTurnoAgente from './componentes/ModalAperturarTurnoAgente'
import ModalCerrarTurnoAgente from './componentes/ModalCerrarTurnoAgente'
import ModalAnularMovimientoAgente from './componentes/ModalAnularMovimientoAgente'
import TicketMovimientoAgente from './componentes/TicketMovimientoAgente'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import CardGenerico from '../../components/common/CardGenerico'
import SelectGenerico from '../../components/common/SelectGenerico'

const OperacionesAgentes = () => {
  const limaHoy = getFechaActualLima()
  const { token, rol } = useSession()

  // Estados de datos
  const [agentes, setAgentes] = useState([])
  const [agenteSeleccionado, setAgenteSeleccionado] = useState(null)
  const [tiposTransaccion, setTiposTransaccion] = useState([])
  const [movimientos, setMovimientos] = useState([])

  // Estados de carga
  const [loadingAgentes, setLoadingAgentes] = useState(false)
  const [loadingMovimientos, setLoadingMovimientos] = useState(false)

  // Control de UI
  const [sidebarVisible, setSidebarVisible] = useState(false)
  const [fechaSeleccionada, setFechaSeleccionada] = useState(limaHoy)

  // Modales
  const [modalAperturaVisible, setModalAperturaVisible] = useState(false)
  const [modalCierreVisible, setModalCierreVisible] = useState(false)
  const [modalAnularVisible, setModalAnularVisible] = useState(false)
  const [movimientoAAnular, setMovimientoAAnular] = useState(null)
  const [modalTicketVisible, setModalTicketVisible] = useState(false)
  const [movimientoATicket, setMovimientoATicket] = useState(null)

  // Alertas
  const [alertSuccess, setAlertSuccess] = useState('')
  const [alertError, setAlertError] = useState('')

  const puedeVerHistorial = tienePermiso(rol, ['ADMIN', 'SUPERVISOR'])

  // 1. Cargar agentes asignados a la sucursal de la sesión
  const cargarAgentes = useCallback(async () => {
    if (!token) return
    try {
      setLoadingAgentes(true)
      const data = await agenteBancarioService.listarAgentesPorSucursalTurno(token)
      setAgentes(data || [])

      setAgenteSeleccionado((prev) => {
        if (!prev) return null
        return (data || []).find((a) => a.id_agente === prev.id_agente) || prev
      })
    } catch (err) {
      console.error('Error al cargar agentes bancarios:', err)
      setAlertError(err.message || 'Error al obtener los agentes asignados a la sucursal.')
    } finally {
      setLoadingAgentes(false)
    }
  }, [token])

  // 2. Cargar catálogo de tipos de transacción aplicables a agentes
  const cargarTiposTransaccion = useCallback(async () => {
    if (!token) return
    try {
      const data = await agenteBancarioService.listarTiposTransaccionAgente(token)
      setTiposTransaccion(data || [])
    } catch (err) {
      console.error('Error al cargar tipos de transacción:', err)
    }
  }, [token])

  // 3. Cargar movimientos del agente seleccionado
  const idAgenteActivo = agenteSeleccionado?.id_agente

  const cargarMovimientos = useCallback(async () => {
    if (!token || !idAgenteActivo) {
      setMovimientos([])
      return
    }

    try {
      setLoadingMovimientos(true)
      const data = await agenteBancarioService.listarMovimientosAgente(
        token,
        idAgenteActivo,
        fechaSeleccionada
      )
      setMovimientos(data || [])
    } catch (err) {
      console.error('Error al cargar movimientos de agente:', err)
      setAlertError(err.message || 'Error al consultar movimientos del agente.')
    } finally {
      setLoadingMovimientos(false)
    }
  }, [token, idAgenteActivo, fechaSeleccionada])

  // Carga inicial de agentes y tipos
  useEffect(() => {
    let ignore = false
    if (!token) return

    Promise.resolve().then(async () => {
      if (!ignore) {
        await cargarAgentes()
        await cargarTiposTransaccion()
      }
    })

    return () => {
      ignore = true
    }
  }, [token, cargarAgentes, cargarTiposTransaccion])

  // Cargar movimientos cuando cambia el agente o la fecha
  useEffect(() => {
    let ignore = false
    if (!token || !idAgenteActivo) {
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
  }, [token, idAgenteActivo, fechaSeleccionada, cargarMovimientos])

  // Opciones formateadas para SelectGenerico de agentes
  const opcionesAgentes = useMemo(() => {
    return agentes.map((a) => {
      const saldoCta = Number(a.saldo_cuenta_actual || 0)
      const saldoEfe = Number(a.saldo_efectivo_actual || 0)
      const totalSaldos = saldoCta + saldoEfe
      const textoMonto =
        a.moneda === 'USD'
          ? formatMoneyDivisa(totalSaldos, 'USD')
          : formatMoneySoles(totalSaldos)

      return {
        value: a.id_agente,
        label: `${a.banco_abreviatura || a.banco_nombre} - ${a.nombre_agente} (${a.numero_cuenta}) [${textoMonto}]`,
        agente: a,
      }
    })
  }, [agentes])

  const agenteOptionSeleccionado = useMemo(() => {
    if (!agenteSeleccionado) return null
    return opcionesAgentes.find((o) => o.value === agenteSeleccionado.id_agente) || null
  }, [agenteSeleccionado, opcionesAgentes])

  // Manejar selección de agente desde la lista o SelectGenerico
  const handleSelectAgente = (agente) => {
    setAgenteSeleccionado(agente)
  }

  // Manejar apertura de turno
  const handleAbrirModalApertura = (agente) => {
    if (agente) setAgenteSeleccionado(agente)
    setModalAperturaVisible(true)
  }

  const handleAperturaExitosa = () => {
    setAlertSuccess('Turno de agente aperturado exitosamente. Ahora puede registrar transacciones.')
    cargarAgentes()
    cargarMovimientos()
  }

  // Manejar cierre de turno
  const handleAbrirModalCierre = () => {
    setModalCierreVisible(true)
  }

  const handleCierreExitoso = (resultado) => {
    let msg = 'Turno de agente cerrado exitosamente.'
    if (resultado && resultado.diferencia_efectivo !== undefined) {
      const dif = Number(resultado.diferencia_efectivo)
      if (Math.abs(dif) < 0.01) {
        msg += ' Arqueo de efectivo cuadrado.'
      } else if (dif > 0) {
        msg += ` Arqueo con sobrante de S/. ${dif.toFixed(2)}.`
      } else {
        msg += ` Arqueo con faltante de S/. ${Math.abs(dif).toFixed(2)}.`
      }
    }
    setAlertSuccess(msg)
    cargarAgentes()
    cargarMovimientos()
  }

  // Manejar guardado exitoso de un movimiento
  const handleGuardadoExitoso = (resultado) => {
    setSidebarVisible(false)
    setAlertSuccess('Operación registrada exitosamente.')
    cargarAgentes()
    cargarMovimientos()

    // Ofrecer constancia térmica con datos de la operación
    if (resultado && (resultado.id_transaccion_agente || resultado.exito)) {
      setMovimientoATicket(resultado)
      setModalTicketVisible(true)
    }
  }

  // Manejar anulación de movimiento
  const handleAnularClick = (mov) => {
    setMovimientoAAnular(mov)
    setModalAnularVisible(true)
  }

  const handleAnulacionExitosa = () => {
    setAlertSuccess('Operación anulada correctamente y saldos revertidos.')
    cargarAgentes()
    cargarMovimientos()
  }

  // Manejar impresión de ticket
  const handleImprimirClick = (mov) => {
    setMovimientoATicket(mov)
    setModalTicketVisible(true)
  }

  const monedaActiva = agenteSeleccionado?.moneda || 'PEN'
  const simboloMoneda = monedaActiva === 'USD' ? '$' : 'S/.'

  const formatMoneda = (val) => {
    if (monedaActiva === 'USD') return formatMoneyDivisa(val, 'USD')
    return formatMoneySoles(val)
  }

  const saldoCuentaNum = Number(agenteSeleccionado?.saldo_cuenta_actual) || 0
  const saldoEfectivoNum = Number(agenteSeleccionado?.saldo_efectivo_actual) || 0
  const liquidezTotal = saldoCuentaNum + saldoEfectivoNum
  const tieneTurnoAbierto = agenteSeleccionado?.estado_turno === 'ABIERTA'

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CardGenerico className="mb-4 shadow-sm border-top-primary border-top-3">
            <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-3 py-3 border-bottom">
              <div>
                <h5 className="mb-0 fw-bold text-body d-flex align-items-center">
                  <CIcon icon={cilBank} className="me-2 text-primary" />
                  Operaciones Cuentas/Agente
                </h5>
                <small className="text-muted">
                  {fechaSeleccionada === limaHoy
                    ? 'Movimientos del Día'
                    : `Movimientos del ${fechaSeleccionada.split('-').reverse().join('/')}`}
                </small>
              </div>

              <div className="d-flex gap-2 align-items-center flex-wrap">
                {/* Selector rápido de agente con SelectGenerico */}
                <div style={{ minWidth: '260px' }}>
                  <SelectGenerico
                    options={opcionesAgentes}
                    value={agenteOptionSeleccionado}
                    onChange={(opcion) => handleSelectAgente(opcion ? opcion.agente : null)}
                    placeholder="Seleccionar agente bancario..."
                    isClearable
                    isLoading={loadingAgentes}
                  />
                </div>

                {/* Selector de fecha para auditoría de días pasados */}
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-muted me-1">Fecha:</span>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={fechaSeleccionada}
                    onChange={(e) => setFechaSeleccionada(e.target.value)}
                    max={limaHoy}
                    disabled={!puedeVerHistorial}
                    title={
                      !puedeVerHistorial
                        ? 'Solo Supervisores o Administradores pueden consultar fechas pasadas'
                        : 'Seleccionar fecha de consulta'
                    }
                    style={{ width: '135px' }}
                  />
                </div>

                {/* Acciones de Turno si hay agente seleccionado */}
                {agenteSeleccionado && (
                  <>
                    {!tieneTurnoAbierto ? (
                      <CButton
                        color="warning"
                        onClick={() => handleAbrirModalApertura(agenteSeleccionado)}
                        className="text-dark fw-semibold text-nowrap d-flex align-items-center shadow-sm"
                      >
                        <CIcon icon={cilPlus} className="me-1" />
                        Aperturar Turno
                      </CButton>
                    ) : (
                      <CButton
                        color="dark"
                        onClick={handleAbrirModalCierre}
                        className="text-nowrap d-flex align-items-center shadow-sm"
                        title="Cerrar turno actual y realizar arqueo"
                      >
                        <CIcon icon={cilLockLocked} className="me-1" />
                        Cerrar Turno / Arqueo
                      </CButton>
                    )}
                  </>
                )}

                {/* Botón principal para abrir el panel lateral */}
                <CButton
                  color="primary"
                  onClick={() => setSidebarVisible(true)}
                  className="text-nowrap d-flex align-items-center shadow-sm"
                >
                  <CIcon icon={cilList} className="me-2" />
                  {agenteSeleccionado ? 'Operar / Cambiar' : 'Seleccionar Agente'}
                </CButton>
              </div>
            </CCardHeader>

            <CCardBody>
              {/* Alertas informativas */}
              {alertSuccess && (
                <AutoDismissAlert
                  color="success"
                  onClose={() => setAlertSuccess('')}
                >
                  {alertSuccess}
                </AutoDismissAlert>
              )}
              {alertError && (
                <AutoDismissAlert
                  color="danger"
                  onClose={() => setAlertError('')}
                >
                  {alertError}
                </AutoDismissAlert>
              )}

              {/* Ficha resumen del agente activo con doble saldo */}
              {agenteSeleccionado && (
                <CardGenerico className="p-3 mb-3 bg-light rounded border border-primary border-opacity-25 d-flex justify-content-between align-items-center flex-wrap gap-3">
                  <div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-primary fs-6">
                        {agenteSeleccionado.banco_abreviatura || agenteSeleccionado.banco_nombre}
                      </span>
                      <h5 className="mb-0 fw-bold text-body">
                        {agenteSeleccionado.nombre_agente}
                      </h5>
                      <span className="font-monospace text-muted small">
                        ({agenteSeleccionado.numero_cuenta})
                      </span>
                      {tieneTurnoAbierto ? (
                        <CBadge color="success" className="d-inline-flex align-items-center gap-1">
                          <CIcon icon={cilCheckCircle} size="sm" /> Turno Abierto (#{agenteSeleccionado.id_turno_agente})
                        </CBadge>
                      ) : (
                        <CBadge color="warning" className="d-inline-flex align-items-center gap-1">
                          <CIcon icon={cilLockLocked} size="sm" /> Sin Turno Activo
                        </CBadge>
                      )}
                    </div>
                    <div className="text-muted small mt-1">
                      {tieneTurnoAbierto ? (
                        <>
                          Abierto por: <strong>{agenteSeleccionado.empleado_turno_nombre || 'Operador'}</strong> el{' '}
                          {agenteSeleccionado.fecha_apertura
                            ? new Date(agenteSeleccionado.fecha_apertura).toLocaleTimeString('es-PE')
                            : '---'}
                        </>
                      ) : (
                        'Debe aperturar turno para registrar depósitos, retiros o recaudaciones.'
                      )}
                    </div>
                  </div>

                  {/* Bloques de Saldo: Cuenta, Efectivo y Liquidez Total */}
                  <div className="d-flex gap-3 align-items-center flex-wrap">
                    <CardGenerico className="p-2 px-3 border text-center shadow-sm" style={{ minWidth: '140px' }}>
                      <span className="text-muted small d-block">
                        <CIcon icon={cilCreditCard} className="me-1 text-primary" />
                        Saldo Cuenta POS
                      </span>
                      <h5 className={`mb-0 fw-bold ${saldoCuentaNum < 0 ? 'text-danger' : 'text-primary'}`}>
                        {formatMoneda(saldoCuentaNum)}
                      </h5>
                    </CardGenerico>

                    <CardGenerico className="p-2 px-3 border text-center shadow-sm" style={{ minWidth: '140px' }}>
                      <span className="text-muted small d-block">
                        <CIcon icon={cilCash} className="me-1 text-success" />
                        Saldo Efectivo Cajón
                      </span>
                      <h5 className={`mb-0 fw-bold ${saldoEfectivoNum < 0 ? 'text-danger' : 'text-success'}`}>
                        {formatMoneda(saldoEfectivoNum)}
                      </h5>
                    </CardGenerico>

                    <CardGenerico className="p-2 px-3 border border-info text-center shadow-sm" style={{ minWidth: '140px' }}>
                      <span className="text-muted small d-block">
                        <CIcon icon={cilWallet} className="me-1 text-info" />
                        Liquidez Total
                      </span>
                      <h5 className={`mb-0 fw-bold ${liquidezTotal < 0 ? 'text-danger' : 'text-body'}`}>
                        {formatMoneda(liquidezTotal)}
                      </h5>
                    </CardGenerico>
                  </div>
                </CardGenerico>
              )}

              {/* Tabla de Movimientos del Agente */}
              <TablaMovimientosAgente
                agente={agenteSeleccionado}
                movimientos={movimientos}
                loading={loadingMovimientos}
                puedeAnular={puedeVerHistorial}
                onAnularClick={handleAnularClick}
                onImprimirClick={handleImprimirClick}
                onRefresh={cargarMovimientos}
              />
            </CCardBody>
          </CardGenerico>
        </CCol>
      </CRow>

      {/* Sidebar / Offcanvas para seleccionar agente y registrar movimiento */}
      <PanelOperacionesAgente
        visible={sidebarVisible}
        setVisible={setSidebarVisible}
        agentes={agentes}
        agenteSeleccionado={agenteSeleccionado}
        onSelectAgente={handleSelectAgente}
        tiposTransaccion={tiposTransaccion}
        token={token}
        onGuardadoExitoso={handleGuardadoExitoso}
        loadingAgentes={loadingAgentes}
        onAperturarTurno={handleAbrirModalApertura}
      />

      {/* Modal de Apertura de Turno */}
      <ModalAperturarTurnoAgente
        visible={modalAperturaVisible}
        onClose={() => setModalAperturaVisible(false)}
        agente={agenteSeleccionado}
        token={token}
        onAperturaExitosa={handleAperturaExitosa}
      />

      {/* Modal de Cierre de Turno y Arqueo */}
      <ModalCerrarTurnoAgente
        visible={modalCierreVisible}
        onClose={() => setModalCierreVisible(false)}
        agente={agenteSeleccionado}
        token={token}
        onCierreExitoso={handleCierreExitoso}
      />

      {/* Modal de Anulación de Movimiento */}
      <ModalAnularMovimientoAgente
        visible={modalAnularVisible}
        onClose={() => {
          setModalAnularVisible(false)
          setMovimientoAAnular(null)
        }}
        movimiento={movimientoAAnular}
        agente={agenteSeleccionado}
        token={token}
        onAnulacionExitosa={handleAnulacionExitosa}
      />

      {/* Modal de Impresión de Ticket Térmico */}
      <TicketMovimientoAgente
        visible={modalTicketVisible}
        onClose={() => {
          setModalTicketVisible(false)
          setMovimientoATicket(null)
        }}
        movimiento={movimientoATicket}
        agente={agenteSeleccionado}
      />
    </>
  )
}

export default OperacionesAgentes
