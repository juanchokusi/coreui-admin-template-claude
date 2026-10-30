import React, { useState, useEffect } from 'react'
import { CCardBody, CCardHeader, CCol, CRow, CButton, CFormInput, CAlert, CSpinner } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilWarning } from '@coreui/icons'
import CardGenerico from '../../components/common/CardGenerico'
import { useSession } from '../../hooks/useSession'
import { cajaService } from '../../services/cajaService'
import { asistenciaService } from '../../services/asistenciaService'
import { useNavigate } from 'react-router-dom'
import { formatMoneySoles } from '../../utils/validaciones'

const AperturaCaja = () => {
  const [denominaciones, setDenominaciones] = useState({
    billetes200: 0,
    billetes100: 0,
    billetes50: 0,
    billetes20: 0,
    billetes10: 0,
    monedas5: 0,
    monedas2: 0,
    monedas1: 0,
    monedas050: 0,
    monedas020: 0,
    monedas010: 0,
  })

  const { token, id_sucursal: sessionBranchId, sucursal } = useSession()
  const navigate = useNavigate()
  
  // Estados adicionales
  const [saldoAnterior, setSaldoAnterior] = useState(0)
  const [discrepancia, setDiscrepancia] = useState(0)
  const [cargando, setCargando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [codigoSupervisor, setCodigoSupervisor] = useState('')
  const [cajaYaAbierta, setCajaYaAbierta] = useState(false)
  const [cajaCerradaHoy, setCajaCerradaHoy] = useState(null)
  const [cajaPendiente, setCajaPendiente] = useState(null)
  const [sinEntradaHoy, setSinEntradaHoy] = useState(false)

  useEffect(() => {
    const fetchDatosIniciales = async () => {
      try {
        // Verificar asistencia de hoy (RN-RH-06)
        try {
          const asis = await asistenciaService.verificarAsistenciaCaja(token)
          if (asis?.success && !asis.tiene_entrada) {
            setSinEntradaHoy(true)
          }
        } catch (e) {
          console.warn('No se pudo verificar asistencia:', e)
        }

        // 1. Verificar estado de caja en esta sucursal (RN-CAJA-09 / RN-CAJA-13)
        const estadoCaja = await cajaService.verificarEstadoCaja(token, sessionBranchId)
        
        if (estadoCaja?.estado_caja === 'PENDIENTE_CIERRE') {
          setCajaPendiente(estadoCaja)
          setCajaYaAbierta(false)
          setCajaCerradaHoy(null)
          return
        }

        if (estadoCaja?.estado_caja === 'ABIERTA_HOY') {
          setCajaYaAbierta(true)
          setCajaPendiente(null)
          setCajaCerradaHoy(null)
          return
        }

        if (estadoCaja?.estado_caja === 'CERRADA_HOY') {
          setCajaCerradaHoy(estadoCaja)
          setCajaYaAbierta(false)
          setCajaPendiente(null)
          return
        }

        // Si es SIN_CAJA_HOY:
        setCajaPendiente(null)
        setCajaYaAbierta(false)
        setCajaCerradaHoy(null)
        const ultimoSaldo = await cajaService.obtenerUltimoSaldoCaja(token, sessionBranchId)
        setSaldoAnterior(ultimoSaldo || 0)
      } catch (err) {
        console.error('Error al cargar datos iniciales:', err)
        setErrorMsg('No se pudo verificar el estado de la caja.')
      }
    }

    if (token) {
      fetchDatosIniciales()
    }
  }, [token, sessionBranchId])

  const handleInputChange = (e) => {
    const { name, value } = e.target
    const cantidad = parseInt(value, 10) || 0

    setDenominaciones((prev) => ({
      ...prev,
      [name]: cantidad >= 0 ? cantidad : 0,
    }))
  }

  // Cálculo en centavos enteros para evitar errores de precisión de punto flotante en JS
  const totalCentavos = (
    (denominaciones.billetes200 * 20000) +
    (denominaciones.billetes100 * 10000) +
    (denominaciones.billetes50 * 5000) +
    (denominaciones.billetes20 * 2000) +
    (denominaciones.billetes10 * 1000) +
    (denominaciones.monedas5 * 500) +
    (denominaciones.monedas2 * 200) +
    (denominaciones.monedas1 * 100) +
    (denominaciones.monedas050 * 50) +
    (denominaciones.monedas020 * 20) +
    (denominaciones.monedas010 * 10)
  )

  const totalArqueo = Number((totalCentavos / 100).toFixed(2))

  // Validación de Discrepancias
  useEffect(() => {
    const saldoAnteriorCentavos = Math.round((Number(saldoAnterior) || 0) * 100)
    const difCentavos = totalCentavos - saldoAnteriorCentavos
    setDiscrepancia(Number((difCentavos / 100).toFixed(2)))
  }, [totalCentavos, saldoAnterior])

  const handleAperturarCaja = async () => {
    try {
      if (discrepancia !== 0 && !codigoSupervisor.trim()) {
        setErrorMsg('Es obligatorio ingresar el Código del Supervisor para justificar el descuadre.')
        return
      }

      setCargando(true)
      setErrorMsg(null)

      // Preparar el array de detalles con cálculo exacto
      const detalles = [
        { denominacion: 200, cantidad: denominaciones.billetes200, subtotal: Number(((denominaciones.billetes200 * 20000) / 100).toFixed(2)) },
        { denominacion: 100, cantidad: denominaciones.billetes100, subtotal: Number(((denominaciones.billetes100 * 10000) / 100).toFixed(2)) },
        { denominacion: 50, cantidad: denominaciones.billetes50, subtotal: Number(((denominaciones.billetes50 * 5000) / 100).toFixed(2)) },
        { denominacion: 20, cantidad: denominaciones.billetes20, subtotal: Number(((denominaciones.billetes20 * 2000) / 100).toFixed(2)) },
        { denominacion: 10, cantidad: denominaciones.billetes10, subtotal: Number(((denominaciones.billetes10 * 1000) / 100).toFixed(2)) },
        { denominacion: 5, cantidad: denominaciones.monedas5, subtotal: Number(((denominaciones.monedas5 * 500) / 100).toFixed(2)) },
        { denominacion: 2, cantidad: denominaciones.monedas2, subtotal: Number(((denominaciones.monedas2 * 200) / 100).toFixed(2)) },
        { denominacion: 1, cantidad: denominaciones.monedas1, subtotal: Number(((denominaciones.monedas1 * 100) / 100).toFixed(2)) },
        { denominacion: 0.50, cantidad: denominaciones.monedas050, subtotal: Number(((denominaciones.monedas050 * 50) / 100).toFixed(2)) },
        { denominacion: 0.20, cantidad: denominaciones.monedas020, subtotal: Number(((denominaciones.monedas020 * 20) / 100).toFixed(2)) },
        { denominacion: 0.10, cantidad: denominaciones.monedas010, subtotal: Number(((denominaciones.monedas010 * 10) / 100).toFixed(2)) },
      ].filter(d => d.cantidad > 0)

      const data = await cajaService.aperturarCaja({
        token,
        saldoInicial: totalArqueo,
        diferencia: discrepancia,
        detalles,
        codigoSupervisor: codigoSupervisor || null,
        idSucursal: sessionBranchId,
      })

      if (data.exito) {
        navigate('/caja/cajas')
      } else {
        setErrorMsg(data.mensaje)
      }
    } catch (err) {
      console.error(err)
      setErrorMsg(err.message || 'Error al aperturar la caja')
    } finally {
      setCargando(false)
    }
  }

  if (cajaPendiente) {
    return (
      <CardGenerico className="border-warning shadow-sm text-center p-5 mb-4">
        <CCardBody>
          <div className="mb-3 text-warning">
            <CIcon icon={cilLockLocked} size="3xl" />
          </div>
          <h3 className="text-danger fw-bold mb-2">Caja Pendiente de Cierre de Fecha Anterior</h3>
          <p className="text-muted fs-6 mx-auto mb-4" style={{ maxWidth: '600px' }}>
            No se permite aperturar una nueva caja porque tienes un turno abierto de fecha{' '}
            <strong>{cajaPendiente.fecha_apertura ? new Date(cajaPendiente.fecha_apertura).toLocaleDateString() : 'anterior'}</strong> en esta sucursal.
            <br />
            Por estricta regla contable y de seguridad, debes realizar el arqueo y cierre del turno anterior antes de iniciar la jornada de hoy.
          </p>
          <CButton color="danger" size="lg" className="fw-bold px-4 py-2 text-white shadow-sm" onClick={() => navigate('/caja/cajas')}>
            <CIcon icon={cilLockLocked} className="me-2" />
            Ir a Gestión de Caja para Cerrar Turno Anterior
          </CButton>
        </CCardBody>
      </CardGenerico>
    )
  }

  if (cajaYaAbierta) {
    return (
      <CardGenerico className="text-center p-5">
        <CCardBody>
          <div className="mb-4">
            <h2 className="text-success fw-bold">¡Tu Turno de Caja está Operativo!</h2>
            <p className="text-muted">Ya tienes una sesión de caja abierta para el día de hoy.</p>
          </div>
          <CButton color="primary" size="lg" onClick={() => navigate('/caja/cajas')}>
            Ir a Gestión de Caja
          </CButton>
        </CCardBody>
      </CardGenerico>
    )
  }

  if (cajaCerradaHoy) {
    return (
      <CardGenerico className="border-secondary shadow-sm text-center p-5 mb-4">
        <CCardBody>
          <div className="mb-3 text-secondary">
            <CIcon icon={cilLockLocked} size="3xl" />
          </div>
          <h3 className="text-danger fw-bold mb-2">Caja del Día Cerrada</h3>
          <p className="text-muted fs-6 mx-auto mb-4" style={{ maxWidth: '600px' }}>
            La caja de la sucursal <strong>{sucursal || 'actual'}</strong> ya fue cerrada el día de hoy
            {cajaCerradaHoy.fecha_cierre
              ? ` a las ${new Date(cajaCerradaHoy.fecha_cierre).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : ''}.
            <br />
            Por regla de negocio, <strong>solo se permite una apertura y cierre por día</strong> en cada sucursal.
          </p>
          <CButton color="primary" size="lg" className="fw-bold px-4 py-2 shadow-sm" onClick={() => navigate('/caja/cajas')}>
            Ver Caja Cerrada (Modo Lectura)
          </CButton>
        </CCardBody>
      </CardGenerico>
    )
  }

  return (
    <CardGenerico>
      <CCardHeader>
        <strong>Apertura de Caja</strong>
      </CCardHeader>
      <CCardBody>
        {sinEntradaHoy && (
          <CAlert color="warning" className="d-flex align-items-center mb-3 shadow-sm border-warning">
            <CIcon icon={cilWarning} className="me-2 flex-shrink-0" size="lg" />
            <div>
              <strong>Aviso de Asistencia (RN-RH-06):</strong> Aún no has registrado tu <strong>ENTRADA</strong> de hoy.
              Recuerda registrar tu asistencia en la barra superior o en <a href="#/rh/marcaciones" className="alert-link">Mis Marcaciones</a>.
            </div>
          </CAlert>
        )}
        <p>Formulario de apertura de caja.</p>
        <CRow className="g-4">
          {/* Columna de Billetes */}
          <CCol md={6}>
            <h5 className="text-primary border-bottom pb-2 mb-3">Billetes</h5>

            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">
                S/ 200
              </CCol>
              <CCol xs={8}>
                <CFormInput
                  type="number"
                  min="0"
                  name="billetes200"
                  value={denominaciones.billetes200 || ''}
                  onChange={handleInputChange}
                  placeholder="0"
                />
              </CCol>
            </CRow>

            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">
                S/ 100
              </CCol>
              <CCol xs={8}>
                <CFormInput
                  type="number"
                  min="0"
                  name="billetes100"
                  value={denominaciones.billetes100 || ''}
                  onChange={handleInputChange}
                  placeholder="0"
                />
              </CCol>
            </CRow>

            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">
                S/ 50
              </CCol>
              <CCol xs={8}>
                <CFormInput
                  type="number"
                  min="0"
                  name="billetes50"
                  value={denominaciones.billetes50 || ''}
                  onChange={handleInputChange}
                  placeholder="0"
                />
              </CCol>
            </CRow>

            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">
                S/ 20
              </CCol>
              <CCol xs={8}>
                <CFormInput
                  type="number"
                  min="0"
                  name="billetes20"
                  value={denominaciones.billetes20 || ''}
                  onChange={handleInputChange}
                  placeholder="0"
                />
              </CCol>
            </CRow>

            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">
                S/ 10
              </CCol>
              <CCol xs={8}>
                <CFormInput
                  type="number"
                  min="0"
                  name="billetes10"
                  value={denominaciones.billetes10 || ''}
                  onChange={handleInputChange}
                  placeholder="0"
                />
              </CCol>
            </CRow>
          </CCol>

          {/* Columna de Monedas */}
          <CCol md={6}>
            <h5 className="text-primary border-bottom pb-2 mb-3">Monedas</h5>
            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">S/ 5.00</CCol>
              <CCol xs={8}>
                <CFormInput type="number" min="0" name="monedas5" value={denominaciones.monedas5 || ''} onChange={handleInputChange} placeholder="0" />
              </CCol>
            </CRow>
            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">S/ 2.00</CCol>
              <CCol xs={8}>
                <CFormInput type="number" min="0" name="monedas2" value={denominaciones.monedas2 || ''} onChange={handleInputChange} placeholder="0" />
              </CCol>
            </CRow>
            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">S/ 1.00</CCol>
              <CCol xs={8}>
                <CFormInput type="number" min="0" name="monedas1" value={denominaciones.monedas1 || ''} onChange={handleInputChange} placeholder="0" />
              </CCol>
            </CRow>
            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">S/ 0.50</CCol>
              <CCol xs={8}>
                <CFormInput type="number" min="0" step="any" name="monedas050" value={denominaciones.monedas050 || ''} onChange={handleInputChange} placeholder="0" />
              </CCol>
            </CRow>
            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">S/ 0.20</CCol>
              <CCol xs={8}>
                <CFormInput type="number" min="0" step="any" name="monedas020" value={denominaciones.monedas020 || ''} onChange={handleInputChange} placeholder="0" />
              </CCol>
            </CRow>
            <CRow className="mb-2 align-items-center">
              <CCol xs={4} className="text-end fw-bold">S/ 0.10</CCol>
              <CCol xs={8}>
                <CFormInput type="number" min="0" step="any" name="monedas010" value={denominaciones.monedas010 || ''} onChange={handleInputChange} placeholder="0" />
              </CCol>
            </CRow>
          </CCol>
        </CRow>

        {/* Totalizador al final del CardBody */}
        <div className="mt-5 p-3 bg-light rounded d-flex flex-column">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="mb-0 text-secondary">Saldo Anterior (Sistema):</h5>
            <h4 className="mb-0 text-secondary">{formatMoneySoles(saldoAnterior)}</h4>
          </div>
          <div className="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
            <h4 className="mb-0 text-secondary">Total Arqueado (Físico):</h4>
            <h2 className="mb-0 text-success fw-bold">{formatMoneySoles(totalArqueo)}</h2>
          </div>
          
          {/* Alerta de Discrepancia */}
          {discrepancia !== 0 && (
            <CAlert color={discrepancia > 0 ? "warning" : "danger"} className="mt-3 mb-0 d-flex justify-content-between align-items-center">
              <div>
                <strong>{discrepancia > 0 ? "Sobrante" : "Faltante"} en Caja: </strong> 
                Se detectó una diferencia respecto al cierre anterior.
                <br/>
                <small>Se enviará una alerta al administrador al aperturar.</small>
              </div>
              <h4 className="mb-0 fw-bold">
                {discrepancia > 0 ? "+ " : "- "}{formatMoneySoles(Math.abs(discrepancia))}
              </h4>
            </CAlert>
          )}
          {discrepancia === 0 && totalArqueo > 0 && (
            <CAlert color="success" className="mt-3 mb-0 text-center fw-bold">
              ¡Caja Cuadrada Perfectamente!
            </CAlert>
          )}

          {/* Campo de Código de Supervisor en caso de Descuadre */}
          {discrepancia !== 0 && (
            <CRow className="mt-4 justify-content-center">
              <CCol md={6}>
                <div className="bg-white p-3 rounded border border-danger shadow-sm">
                  <h6 className="text-danger mb-2">Requiere Autorización</h6>
                  <CFormInput 
                    type="password" 
                    placeholder="Ingrese PIN del Supervisor" 
                    value={codigoSupervisor}
                    onChange={(e) => setCodigoSupervisor(e.target.value)}
                  />
                  <small className="text-muted mt-1 d-block">
                    Para abrir con discrepancia, un supervisor debe autorizar.
                  </small>
                </div>
              </CCol>
            </CRow>
          )}
        </div>

        {errorMsg && (
          <CAlert color="danger" className="mt-3">
            {errorMsg}
          </CAlert>
        )}

        <div className="d-flex justify-content-end mt-4">
          <CButton color="primary" size="lg" onClick={handleAperturarCaja} disabled={cargando}>
            {cargando ? <CSpinner size="sm" /> : 'Confirmar y Aperturar Caja'}
          </CButton>
        </div>
      </CCardBody>
    </CardGenerico>
  )
}

export default AperturaCaja
