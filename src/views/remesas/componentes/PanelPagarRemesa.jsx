/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useMemo } from 'react'
import { 
  CRow, CCol, CModal, CModalHeader, CModalTitle, CModalBody, 
  CModalFooter, CButton, CFormSelect, CFormInput, CSpinner, CCardBody,
  COffcanvas, COffcanvasHeader, COffcanvasTitle, CCloseButton, COffcanvasBody,
  CBadge
} from '@coreui/react'
import { cilCheckCircle, cilLockLocked, cilSearch, cilWarning } from '@coreui/icons'
import CIcon from '@coreui/icons-react'
import { useSelector } from 'react-redux'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import SelectGenerico from '../../../components/common/SelectGenerico'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import LogoEntidad from '../../../components/common/LogoEntidad'
import { bancoService } from '../../../services/bancoServices'
import { cuentasEmpresaService } from '../../../services/cuentasEmpresaService'
import { remesasService } from '../../../services/remesasService'
import { agenteBancarioService } from '../../../services/agenteBancarioService'
import { useSession } from '../../../hooks/useSession'
import ModalImprimirTicket from '../../../components/common/ModalImprimirTicket'

const PanelPagarRemesa = ({
  visible,
  onClose,
  onSuccess,
  remesaAPagar
}) => {
  const [modalConfirmacionVisible, setModalConfirmacionVisible] = useState(false)
  const [fraccionSeleccionada, setFraccionSeleccionada] = useState('')
  const [formaPago, setFormaPago] = useState('')
  const [bancos, setBancos] = useState([])
  const [bancoSeleccionado, setBancoSeleccionado] = useState('')
  const [cuentasEmpresa, setCuentasEmpresa] = useState([])
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState('')
  const [agentes, setAgentes] = useState([])
  const [agenteSeleccionado, setAgenteSeleccionado] = useState(null)
  const [cargandoAgentes, setCargandoAgentes] = useState(false)
  const [busquedaAgente, setBusquedaAgente] = useState('')
  const [nroOperacion, setNroOperacion] = useState('')
  const [procesandoPago, setProcesandoPago] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  const [modalImprimirVisible, setModalImprimirVisible] = useState(false)
  const [ticketData, setTicketData] = useState({ idRemesa: null, idFraccion: null })

  const { token, id_empresa, id_sucursal } = useSession()
  const { cajaActiva } = useSelector((state) => state)

  // Resetear estados al abrir el modal con una nueva remesa
  useEffect(() => {
    if (visible && remesaAPagar) {
      const pendiente = remesaAPagar.fracciones?.find(f => f.estado === 'PENDIENTE')
      if (pendiente) setFraccionSeleccionada(pendiente.id_fraccion)
      else setFraccionSeleccionada('')
      
      setFormaPago('')
      setBancoSeleccionado('')
      setCuentaSeleccionada('')
      setAgenteSeleccionado(null)
      setBusquedaAgente('')
      setNroOperacion('')
      setAlertConfig({ visible: false, color: 'primary', message: '' })
      setModalConfirmacionVisible(false)
      setModalImprimirVisible(false)
      setTicketData({ idRemesa: null, idFraccion: null })
    }
  }, [visible, remesaAPagar])

  useEffect(() => {
    if (formaPago === 'Desde Asociado') {
      const fetchData = async () => {
        try {
          const resBancos = await bancoService.listarBancosActivos(token)
          setBancos(resBancos)
        } catch (error) {
          console.error('Error cargando bancos', error)
        }
      }
      fetchData()
    }
  }, [formaPago, token, id_empresa])

  useEffect(() => {
    if (formaPago === 'Desde Asociado' && bancoSeleccionado) {
      const fetchCuentas = async () => {
        try {
          const resCuentas = await cuentasEmpresaService.listarCuentasPorBancoSaldo(token, id_empresa, bancoSeleccionado)
          setCuentasEmpresa(resCuentas)
        } catch (error) {
          console.error('Error cargando cuentas por banco con saldo', error)
        }
      }
      fetchCuentas()
    } else {
      setCuentasEmpresa([])
    }
  }, [formaPago, bancoSeleccionado, token, id_empresa])

  // Cargar agentes asignados a la sucursal cuando se elige "Desde Agente"
  useEffect(() => {
    if (formaPago === 'Desde Agente') {
      const fetchAgentes = async () => {
        try {
          setCargandoAgentes(true)
          const res = await agenteBancarioService.listarAgentesPorSucursalTurno(token)
          setAgentes(res || [])
        } catch (error) {
          console.error('Error cargando agentes de sucursal', error)
          setAlertConfig({ visible: true, color: 'danger', message: error.message || 'Error al listar agentes de la sucursal.' })
        } finally {
          setCargandoAgentes(false)
        }
      }
      fetchAgentes()
    } else {
      setAgentes([])
      setAgenteSeleccionado(null)
      setBusquedaAgente('')
    }
  }, [formaPago, token])

  const montoAPagar = remesaAPagar?.fracciones?.length > 1
    ? (fraccionSeleccionada ? Number(remesaAPagar?.fracciones?.find(f => f.id_fraccion == fraccionSeleccionada)?.monto || 0) : 0)
    : Number(remesaAPagar?.monto || 0)

  const agentesFiltrados = useMemo(() => {
    if (!busquedaAgente.trim()) return agentes
    const term = busquedaAgente.toLowerCase().trim()
    return agentes.filter(a => {
      const nomAgente = (a.nombre_agente || '').toLowerCase()
      const banco = (a.banco_nombre || a.banco_abreviatura || '').toLowerCase()
      const numCuenta = (a.numero_cuenta || '').toLowerCase()
      return nomAgente.includes(term) || banco.includes(term) || numCuenta.includes(term)
    })
  }, [agentes, busquedaAgente])

  const handleSeleccionarAgente = (row) => {
    if (procesandoPago) return
    const estado = String(row.estado_turno || '').trim().toUpperCase()
    if (estado !== 'ABIERTA') {
      setAlertConfig({
        visible: true,
        color: 'warning',
        message: `El agente "${row.nombre_agente}" no tiene un turno abierto (Estado: ${row.estado_turno || 'SIN_TURNO'}). Requiere apertura de turno previa para operar.`
      })
      return
    }
    setAgenteSeleccionado(row)
  }

  const columnasAgentes = [
    {
      name: 'Agente / Banco',
      selector: row => row.nombre_agente,
      sortable: true,
      grow: 2,
      cell: row => (
        <div className="d-flex align-items-center py-1">
          <LogoEntidad
            tipo="banco"
            nombre={row.banco_abreviatura || row.banco_nombre || ''}
            size={26}
            className="me-2 flex-shrink-0"
          />
          <div className="text-truncate">
            <span className="fw-semibold d-block text-truncate" title={row.nombre_agente}>
              {row.nombre_agente}
            </span>
            <small className="text-muted">
              {row.banco_abreviatura || row.banco_nombre} • {row.numero_cuenta}
            </small>
          </div>
        </div>
      )
    },
    {
      name: 'Turno',
      selector: row => row.estado_turno,
      sortable: true,
      center: true,
      width: '110px',
      cell: row => {
        const abierto = String(row.estado_turno || '').trim().toUpperCase() === 'ABIERTA'
        return abierto ? (
          <CBadge color="success" className="d-inline-flex align-items-center gap-1">
            <CIcon icon={cilCheckCircle} size="sm" /> Abierto
          </CBadge>
        ) : (
          <CBadge color="warning" className="d-inline-flex align-items-center gap-1" title="Requiere apertura de turno previa">
            <CIcon icon={cilLockLocked} size="sm" /> Sin Turno
          </CBadge>
        )
      }
    },
    {
      name: 'Saldo Cuenta',
      selector: row => Number(row.saldo_cuenta_actual || 0),
      sortable: true,
      right: true,
      width: '130px',
      cell: row => {
        const saldo = Number(row.saldo_cuenta_actual || 0)
        return (
          <span className={`fw-bold ${saldo < 0 ? 'text-danger' : 'text-primary'}`}>
            {row.moneda === 'USD' ? '$ ' : 'S/ '}
            {saldo.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        )
      }
    },
    {
      name: 'Saldo Efectivo',
      selector: row => Number(row.saldo_efectivo_actual || 0),
      sortable: true,
      right: true,
      width: '130px',
      cell: row => {
        const saldo = Number(row.saldo_efectivo_actual || 0)
        return (
          <span className={`fw-bold ${saldo < 0 ? 'text-danger' : 'text-success'}`}>
            {row.moneda === 'USD' ? '$ ' : 'S/ '}
            {saldo.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        )
      }
    },
    {
      name: 'Acción',
      width: '110px',
      center: true,
      cell: row => {
        const esSeleccionado = row.id_agente === agenteSeleccionado?.id_agente
        const abierto = String(row.estado_turno || '').trim().toUpperCase() === 'ABIERTA'
        return (
          <CButton
            size="sm"
            color={esSeleccionado ? "success" : "primary"}
            variant={esSeleccionado ? "solid" : "outline"}
            disabled={!abierto || procesandoPago}
            onClick={(e) => {
              e.stopPropagation()
              handleSeleccionarAgente(row)
            }}
            data-interactive="true"
            className="py-1 px-2"
          >
            {esSeleccionado ? 'Elegido' : 'Elegir'}
          </CButton>
        )
      }
    }
  ]

  const confirmarPago = () => {
    if (remesaAPagar?.fracciones?.length > 1 && !fraccionSeleccionada) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una fracción para pagar.' })
      return
    }
    if (!formaPago) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una forma de pago.' })
      return
    }
    if (formaPago === 'Desde Asociado' && !cuentaSeleccionada) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar una cuenta de empresa.' })
      return
    }
    if (formaPago === 'Desde Asociado' && !nroOperacion.trim()) {
      setAlertConfig({ visible: true, color: 'warning', message: 'El Nro de Operación es obligatorio.' })
      return
    }
    if (formaPago === 'Desde Agente' && !agenteSeleccionado) {
      setAlertConfig({ visible: true, color: 'warning', message: 'Debe seleccionar un agente bancario de la lista (haga doble clic en la fila).' })
      return
    }
    if (formaPago === 'Desde Agente' && agenteSeleccionado.estado_turno !== 'ABIERTA') {
      setAlertConfig({ visible: true, color: 'warning', message: 'El agente seleccionado no tiene un turno abierto. Requiere apertura de turno previa.' })
      return
    }
    if (formaPago === 'Desde Agente' && !nroOperacion.trim()) {
      setAlertConfig({ visible: true, color: 'warning', message: 'El Nro de Operación es obligatorio para pagos vía Agente.' })
      return
    }

    setModalConfirmacionVisible(true)
  }

  const ejecutarPago = async () => {
    try {
      setProcesandoPago(true)
      
      const isFraccionada = remesaAPagar?.fracciones?.length > 1

      if (isFraccionada) {
        if (formaPago === 'Desde Asociado') {
          await remesasService.pagarRemesaAsociadoFraccion(
            token,
            remesaAPagar.id_remesa,
            fraccionSeleccionada,
            cuentaSeleccionada,
            nroOperacion
          )
        } else if (formaPago === 'Desde Agente') {
          await remesasService.pagarRemesaAgenteFraccion(
            token,
            remesaAPagar.id_remesa,
            fraccionSeleccionada,
            agenteSeleccionado.id_agente,
            nroOperacion
          )
        } else {
          // Usar método de fracciones en efectivo si la remesa fue dividida
          await remesasService.pagarFraccionRemesaEfectivo(
            token, 
            remesaAPagar.id_remesa, 
            fraccionSeleccionada, 
            id_sucursal, 
            formaPago, 
            cuentaSeleccionada
          )
        }
      } else {
        // Es la remesa completa
        if (formaPago === 'Desde Asociado') {
          await remesasService.pagarRemesaAsociado(
            token,
            remesaAPagar.id_remesa,
            cuentaSeleccionada,
            nroOperacion
          )
        } else if (formaPago === 'Desde Agente') {
          await remesasService.pagarRemesaAgente(
            token,
            remesaAPagar.id_remesa,
            agenteSeleccionado.id_agente,
            nroOperacion
          )
        } else {
          // Fallback en efectivo
          await remesasService.pagarRemesaEfectivo(
            token,
            remesaAPagar.id_remesa,
            cajaActiva?.id_caja
          )
        }
      }
      
      setAlertConfig({ visible: true, color: 'success', message: 'Pago registrado exitosamente.' })
      setModalConfirmacionVisible(false)
      
      const idRem = remesaAPagar.id_remesa
      const idFrac = fraccionSeleccionada || null

      if (onSuccess) {
        onSuccess(idRem, idFrac)
      } else {
        setTicketData({ idRemesa: idRem, idFraccion: idFrac })
        setModalImprimirVisible(true)
      }
    } catch (error) {
      setAlertConfig({ visible: true, color: 'danger', message: error.message || 'Error al procesar el pago.' })
      setModalConfirmacionVisible(false)
    } finally {
      setProcesandoPago(false)
    }
  }

  const handleClose = () => {
    if (!procesandoPago && onClose) {
      onClose()
    }
  }

  const bancosOptions = bancos.map(b => ({ value: b.id_banco, label: b.nombre }))

  return (
    <>
      <COffcanvas placement="end" visible={visible} onHide={handleClose} className="w-50">
        <COffcanvasHeader className="border-bottom">
          <COffcanvasTitle className="fs-5">Entregar Remesa - {remesaAPagar?.codigo_remesa}</COffcanvasTitle>
          <CCloseButton className="text-reset" onClick={handleClose} disabled={procesandoPago} />
        </COffcanvasHeader>
        <COffcanvasBody className="d-flex flex-column p-0">
          <div className="flex-grow-1 p-3" style={{ overflowY: 'auto' }}>
            {alertConfig.visible && !modalConfirmacionVisible && (
              <AutoDismissAlert color={alertConfig.color} dismissible onClose={() => setAlertConfig({ ...alertConfig, visible: false })}>
                {alertConfig.message}
              </AutoDismissAlert>
            )}

            <CardGenerico className="mb-4 bg-light">
              <CCardBody>
                <h6 className="mb-3">Resumen de la Operación</h6>
                <CRow>
                  <CCol md={6}>
                    <p className="mb-1"><strong>Beneficiario:</strong> {remesaAPagar?.beneficiario_nombre}</p>
                    <p className="mb-1"><strong>Código Remesa:</strong> {remesaAPagar?.codigo_remesa}</p>
                    <p className="mb-1"><strong>Monto a Pagar:</strong> S/ {montoAPagar.toFixed(2)}</p>
                    <p className="mb-1"><strong>Forma de Pago:</strong> {formaPago || '-'}</p>
                  </CCol>
                  <CCol md={6}>
                    {formaPago === 'Desde Asociado' && cuentaSeleccionada && (
                      <>
                        <p className="mb-1"><strong>Banco:</strong> {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.banco_abreviatura || cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.banco_nombre || '-'}</p>
                        <p className="mb-1"><strong>Nro Cuenta:</strong> {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.numero_cuenta || '-'}</p>
                        <p className="mb-1"><strong>Saldo Disponible:</strong> {
                          cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)
                            ? `${cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.moneda === 'USD' ? '$ ' : 'S/ '} ${Number(cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.saldo_actual || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : '-'
                        }</p>
                        <p className="mb-1"><strong>Empleado:</strong> {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.empleado_asignado_nombre || cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.nombres_empleado || 'Sin asignar'}</p>
                      </>
                    )}
                    {formaPago === 'Desde Agente' && agenteSeleccionado && (
                      <>
                        <p className="mb-1"><strong>Agente:</strong> {agenteSeleccionado.nombre_agente}</p>
                        <p className="mb-1"><strong>Banco:</strong> {agenteSeleccionado.banco_abreviatura || agenteSeleccionado.banco_nombre || '-'}</p>
                        <p className="mb-1"><strong>Nro Cuenta:</strong> {agenteSeleccionado.numero_cuenta || '-'}</p>
                        <p className="mb-1"><strong>Saldo Cuenta:</strong> {
                          `${agenteSeleccionado.moneda === 'USD' ? '$ ' : 'S/ '} ${Number(agenteSeleccionado.saldo_cuenta_actual || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        }</p>
                        {Number(agenteSeleccionado.saldo_cuenta_actual || 0) < montoAPagar && (
                          <p className="mb-1 text-danger small fw-bold">
                            <CIcon icon={cilWarning} className="me-1" />
                            Sobregiro: S/ {(montoAPagar - Number(agenteSeleccionado.saldo_cuenta_actual || 0)).toFixed(2)}
                          </p>
                        )}
                      </>
                    )}
                  </CCol>
                </CRow>
              </CCardBody>
            </CardGenerico>

            {remesaAPagar?.fracciones?.length > 1 ? (
              <>
                <p className="mb-3">Seleccione la fracción que desea entregar al beneficiario <strong>{remesaAPagar?.beneficiario_nombre}</strong>:</p>
                
                <CFormSelect 
                  value={fraccionSeleccionada}
                  onChange={(e) => setFraccionSeleccionada(e.target.value)}
                  disabled={procesandoPago}
                  className="mb-3"
                >
                  <option value="">-- Seleccione una fracción --</option>
                  {remesaAPagar?.fracciones
                    ?.filter(f => f.estado === 'PENDIENTE')
                    .map(f => (
                      <option key={f.id_fraccion} value={f.id_fraccion}>
                        Parte {f.numero_parte} - {remesaAPagar.moneda === 'USD' ? '$' : 'S/'} {Number(f.monto).toFixed(2)}
                      </option>
                  ))}
                </CFormSelect>
              </>
            ) : (
              <p className="mb-3">Se procesará la entrega por el monto total de <strong>S/ {remesaAPagar?.monto ? Number(remesaAPagar.monto).toFixed(2) : '0.00'}</strong> a favor de <strong>{remesaAPagar?.beneficiario_nombre}</strong>.</p>
            )}

            <p className="mb-2">Seleccione la Forma de Pago:</p>
            <CFormSelect 
              value={formaPago}
              onChange={(e) => {
                setFormaPago(e.target.value)
                setBancoSeleccionado('')
                setCuentaSeleccionada('')
                setAgenteSeleccionado(null)
                setNroOperacion('')
                setBusquedaAgente('')
              }}
              disabled={procesandoPago}
              className="mb-3"
            >
              <option value="">-- Seleccione forma de pago --</option>
              <option value="Desde Asociado">Desde Asociado</option>
              <option value="Desde Agente">Desde Agente</option>
              <option value="Efectivo-Sucursal">Efectivo-Sucursal</option>
              <option value="Efectivo">Efectivo</option>
            </CFormSelect>

            {formaPago === 'Desde Asociado' && (
              <CardGenerico className="mb-3">
                <CCardBody>
                  <p className="mb-2">Seleccione el Banco:</p>
                  <div className="mb-3">
                    <SelectGenerico
                      value={bancosOptions.find(opt => opt.value === bancoSeleccionado) || null}
                      onChange={(selected) => {
                        setBancoSeleccionado(selected ? selected.value : '')
                        setCuentaSeleccionada('')
                      }}
                      options={bancosOptions}
                      placeholder="-- Seleccione un banco --"
                      isDisabled={procesandoPago}
                      isClearable
                    />
                  </div>

                  {bancoSeleccionado && (
                    <>
                      <p className="mb-2">Nro de Operación:</p>
                      <CFormInput 
                        value={nroOperacion}
                        onChange={(e) => {
                          const val = e.target.value
                          if (/^\d*$/.test(val)) {
                            setNroOperacion(val)
                          }
                        }}
                        disabled={procesandoPago}
                        className="mb-4"
                        placeholder="Ingrese el número de operación"
                      />

                      <p className="mb-2">Seleccione la Cuenta Empresa (clic o doble clic para seleccionar):</p>
                      {cuentaSeleccionada && (
                        <div className="alert alert-info py-2 px-3 d-flex align-items-center justify-content-between mb-2">
                          <span className="small">
                            <CIcon icon={cilCheckCircle} className="me-2 text-success" />
                            Cuenta seleccionada: <strong>{cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.banco_abreviatura || 'Cuenta'} - {cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.numero_cuenta}</strong>
                          </span>
                          <CBadge color="primary">Seleccionada</CBadge>
                        </div>
                      )}
                      <DataTableGenerico
                        keyField="id_cuenta_empresa"
                        columns={[
                          { name: 'Nro Cuenta', selector: row => row.numero_cuenta, sortable: true },
                          { name: 'Banco', selector: row => row.banco_abreviatura, sortable: true },
                          { 
                            name: 'Saldo Actual', 
                            selector: row => row.saldo_actual, 
                            sortable: true, 
                            right: true,
                            cell: row => (
                              <span className={`fw-bold ${Number(row.saldo_actual) < 0 ? 'text-danger' : 'text-success'}`}>
                                {row.moneda === 'USD' ? '$ ' : 'S/ '}
                                {Number(row.saldo_actual || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            )
                          },
                          { name: 'Nombres de Empleado', selector: row => row.empleado_asignado_nombre || row.nombres_empleado || 'Sin asignar', sortable: true },
                          {
                            name: 'Acción',
                            width: '100px',
                            center: true,
                            cell: row => (
                              <CButton
                                size="sm"
                                color={row.id_cuenta_empresa === cuentaSeleccionada ? "success" : "primary"}
                                variant={row.id_cuenta_empresa === cuentaSeleccionada ? "solid" : "outline"}
                                disabled={procesandoPago}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setCuentaSeleccionada(row.id_cuenta_empresa)
                                }}
                                data-interactive="true"
                                className="py-1 px-2"
                              >
                                {row.id_cuenta_empresa === cuentaSeleccionada ? 'Elegida' : 'Elegir'}
                              </CButton>
                            )
                          }
                        ]}
                        data={cuentasEmpresa}
                        onRowClicked={(row) => {
                          if (!procesandoPago) setCuentaSeleccionada(row.id_cuenta_empresa)
                        }}
                        onRowDoubleClicked={(row) => {
                          if (!procesandoPago) setCuentaSeleccionada(row.id_cuenta_empresa)
                        }}
                        conditionalRowStyles={[
                          {
                            when: row => row.id_cuenta_empresa === cuentaSeleccionada,
                            style: {
                              backgroundColor: 'rgba(50, 31, 219, 0.15)',
                              fontWeight: 'bold',
                            },
                          },
                        ]}
                        paginationPerPage={5}
                        paginationRowsPerPageOptions={[5, 10, 20]}
                        noDataText="No hay cuentas de empresa asociadas a este banco."
                      />
                    </>
                  )}
                </CCardBody>
              </CardGenerico>
            )}

            {formaPago === 'Desde Agente' && (
              <CardGenerico className="mb-3">
                <CCardBody>
                  <div className="mb-3">
                    <label className="form-label fw-semibold mb-1">
                      Nro de Operación <span className="text-danger">*</span>:
                    </label>
                    <CFormInput 
                      value={nroOperacion}
                      onChange={(e) => {
                        const val = e.target.value
                        if (/^\d*$/.test(val)) {
                          setNroOperacion(val)
                        }
                      }}
                      disabled={procesandoPago}
                      placeholder="Ingrese el número de operación bancaria"
                    />
                  </div>

                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <label className="form-label fw-semibold mb-0">
                      Seleccione el Agente Bancario (clic o doble clic para seleccionar):
                    </label>
                  </div>

                  {agenteSeleccionado && (
                    <div className="alert alert-info py-2 px-3 d-flex align-items-center justify-content-between mb-2">
                      <span className="small">
                        <CIcon icon={cilCheckCircle} className="me-2 text-success" />
                        Agente seleccionado: <strong>{agenteSeleccionado.nombre_agente}</strong> ({agenteSeleccionado.banco_abreviatura || agenteSeleccionado.banco_nombre})
                      </span>
                      <CBadge color="primary">Seleccionado</CBadge>
                    </div>
                  )}

                  <div className="input-group input-group-sm mb-3">
                    <span className="input-group-text bg-light">
                      <CIcon icon={cilSearch} size="sm" />
                    </span>
                    <CFormInput
                      size="sm"
                      placeholder="Buscar por nombre de agente, banco, nro. cuenta..."
                      value={busquedaAgente}
                      onChange={(e) => setBusquedaAgente(e.target.value)}
                      disabled={procesandoPago}
                    />
                  </div>

                  {cargandoAgentes ? (
                    <div className="text-center py-4">
                      <CSpinner size="sm" color="primary" /> Cargando agentes de la sucursal...
                    </div>
                  ) : (
                    <DataTableGenerico
                      keyField="id_agente"
                      columns={columnasAgentes}
                      data={agentesFiltrados}
                      onRowClicked={handleSeleccionarAgente}
                      onRowDoubleClicked={handleSeleccionarAgente}
                      conditionalRowStyles={[
                        {
                          when: row => row.id_agente === agenteSeleccionado?.id_agente,
                          style: {
                            backgroundColor: 'rgba(50, 31, 219, 0.15)',
                            fontWeight: 'bold',
                          },
                        },
                        {
                          when: row => String(row.estado_turno || '').trim().toUpperCase() !== 'ABIERTA',
                          style: {
                            opacity: 0.6,
                            cursor: 'not-allowed',
                            backgroundColor: 'rgba(108, 117, 125, 0.05)',
                          },
                        },
                      ]}
                      paginationPerPage={5}
                      paginationRowsPerPageOptions={[5, 10, 20]}
                      noDataText="No hay agentes bancarios activos asignados a esta sucursal."
                    />
                  )}
                  <div className="mt-2 text-muted small fst-italic">
                    * Nota: Los agentes sin turno abierto se muestran deshabilitados y no pueden seleccionarse.
                  </div>
                </CCardBody>
              </CardGenerico>
            )}
          </div>

          <div className="p-3 bg-light border-top d-flex justify-content-end gap-2" style={{ position: 'sticky', bottom: 0, zIndex: 10 }}>
            <CButton color="secondary" onClick={handleClose} disabled={procesandoPago}>
              Cancelar
            </CButton>
            <CButton color="success" className="text-white" onClick={confirmarPago} disabled={procesandoPago || (remesaAPagar?.fracciones?.length > 1 && !fraccionSeleccionada)}>
              {procesandoPago ? <CSpinner size="sm" /> : <><CIcon icon={cilCheckCircle} className="me-2" />Confirmar Pago</>}
            </CButton>
          </div>
        </COffcanvasBody>
      </COffcanvas>

      {/* Modal de Confirmación Definitiva */}
      <CModal visible={modalConfirmacionVisible} onClose={() => !procesandoPago && setModalConfirmacionVisible(false)} backdrop="static" alignment="center">
        <CModalHeader>
          <CModalTitle>Confirmar Pago</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {alertConfig.visible && (
            <AutoDismissAlert color={alertConfig.color} dismissible onClose={() => setAlertConfig({ ...alertConfig, visible: false })}>
              {alertConfig.message}
            </AutoDismissAlert>
          )}
          <p className="mb-0">
            ¿Está seguro de procesar el pago de <strong>S/ {montoAPagar.toFixed(2)}</strong> a favor de <strong>{remesaAPagar?.beneficiario_nombre}</strong> mediante <strong>{formaPago}</strong>
            {formaPago === 'Desde Agente' && agenteSeleccionado ? ` (${agenteSeleccionado.nombre_agente})` : ''}
            {formaPago === 'Desde Asociado' && cuentaSeleccionada ? ` (${cuentasEmpresa.find(c => c.id_cuenta_empresa === cuentaSeleccionada)?.banco_abreviatura || 'Cuenta'})` : ''}
            ?
          </p>
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalConfirmacionVisible(false)} disabled={procesandoPago}>
            Cancelar
          </CButton>
          <CButton color="success" className="text-white" onClick={ejecutarPago} disabled={procesandoPago}>
            {procesandoPago ? <><CSpinner size="sm" className="me-2"/>Ejecutando...</> : 'Sí, Ejecutar Pago'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal de Ticket de Entrega Dual (Original y Copia) */}
      {modalImprimirVisible && (
        <ModalImprimirTicket
          visible={modalImprimirVisible}
          idRemesa={ticketData.idRemesa}
          idFraccion={ticketData.idFraccion}
          tipoTicket="entrega"
          onClose={() => {
            setModalImprimirVisible(false)
            if (onClose) onClose()
          }}
        />
      )}
    </>
  )
}

export default PanelPagarRemesa
