import React, { useState, useEffect } from 'react'
import { CCardBody, CCardHeader, CCol, CRow, CButton, CFormInput, CAlert, CSpinner } from '@coreui/react'
import CardGenerico from '../../components/common/CardGenerico'
import { useSession } from '../../hooks/useSession'
import { supabase } from '../../services/supabase'
import { useNavigate } from 'react-router-dom'
import { formatMoneySoles } from '../../utils/validaciones'

const AperturaCaja = () => {
  // 1. AQUÍ ESTÁ LA LÓGICA QUE FALTABA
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

  const { token } = useSession()
  const navigate = useNavigate()
  
  // Estados adicionales
  const [saldoAnterior, setSaldoAnterior] = useState(0)
  const [discrepancia, setDiscrepancia] = useState(0)
  const [cargando, setCargando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [codigoSupervisor, setCodigoSupervisor] = useState('')
  const [cajaYaAbierta, setCajaYaAbierta] = useState(false)

  useEffect(() => {
    const fetchDatosIniciales = async () => {
      try {
        // 1. Verificar si la caja ya está abierta
        const { data: abierta, error: errorEstado } = await supabase.rpc('fn_verificar_caja_abierta', {
          p_token: token
        })
        if (errorEstado) throw errorEstado
        
        setCajaYaAbierta(abierta)

        if (!abierta) {
          // 2. Si no está abierta, cargamos el saldo anterior para el arqueo
          const { data, error } = await supabase.rpc('fn_obtener_ultimo_saldo_caja', {
            p_token: token
          });
          if (error) throw error;
          setSaldoAnterior(data || 0);
        }
      } catch (err) {
        console.error('Error al cargar datos iniciales:', err);
        setErrorMsg('No se pudo verificar el estado de la caja.');
      }
    }

    if (token) {
      fetchDatosIniciales()
    }
  }, [token])

  const handleInputChange = (e) => {
    const { name, value } = e.target
    const cantidad = parseInt(value, 10) || 0

    setDenominaciones((prev) => ({
      ...prev,
      [name]: cantidad,
    }))
  }

  // Cálculo automático del total basado en el estado actual
  const totalArqueo = (
    (denominaciones.billetes200 * 200) +
    (denominaciones.billetes100 * 100) +
    (denominaciones.billetes50 * 50) +
    (denominaciones.billetes20 * 20) +
    (denominaciones.billetes10 * 10) +
    (denominaciones.monedas5 * 5) +
    (denominaciones.monedas2 * 2) +
    (denominaciones.monedas1 * 1) +
    (denominaciones.monedas050 * 0.50) +
    (denominaciones.monedas020 * 0.20) +
    (denominaciones.monedas010 * 0.10)
  )

  // Validación de Discrepancias (Hook useEffect)
  useEffect(() => {
    const dif = totalArqueo - saldoAnterior
    setDiscrepancia(dif)
  }, [totalArqueo, saldoAnterior])

  const handleAperturarCaja = async () => {
    try {
      if (discrepancia !== 0 && !codigoSupervisor.trim()) {
        setErrorMsg('Es obligatorio ingresar el Código del Supervisor para justificar el descuadre.')
        return
      }

      setCargando(true)
      setErrorMsg(null)

      // Preparar el array de detalles
      const detalles = [
        { denominacion: 200, cantidad: denominaciones.billetes200, subtotal: denominaciones.billetes200 * 200 },
        { denominacion: 100, cantidad: denominaciones.billetes100, subtotal: denominaciones.billetes100 * 100 },
        { denominacion: 50, cantidad: denominaciones.billetes50, subtotal: denominaciones.billetes50 * 50 },
        { denominacion: 20, cantidad: denominaciones.billetes20, subtotal: denominaciones.billetes20 * 20 },
        { denominacion: 10, cantidad: denominaciones.billetes10, subtotal: denominaciones.billetes10 * 10 },
        { denominacion: 5, cantidad: denominaciones.monedas5, subtotal: denominaciones.monedas5 * 5 },
        { denominacion: 2, cantidad: denominaciones.monedas2, subtotal: denominaciones.monedas2 * 2 },
        { denominacion: 1, cantidad: denominaciones.monedas1, subtotal: denominaciones.monedas1 * 1 },
        { denominacion: 0.50, cantidad: denominaciones.monedas050, subtotal: denominaciones.monedas050 * 0.50 },
        { denominacion: 0.20, cantidad: denominaciones.monedas020, subtotal: denominaciones.monedas020 * 0.20 },
        { denominacion: 0.10, cantidad: denominaciones.monedas010, subtotal: denominaciones.monedas010 * 0.10 },
      ].filter(d => d.cantidad > 0) // Solo enviamos los que tienen cantidad > 0

      const { data, error } = await supabase.rpc('sp_aperturar_caja', {
        p_token: token,
        p_saldo_inicial_efectivo: totalArqueo,
        p_diferencia: discrepancia,
        p_detalles: detalles,
        p_codigo_supervisor: codigoSupervisor || null
      })

      if (error) throw error

      if (data.exito) {
        // Redirigir al dashboard u otra pantalla al éxito
        navigate('/dashboard')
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

  return (
    <CardGenerico>
      <CCardHeader>
        <strong>Apertura de Caja</strong>
      </CCardHeader>
      <CCardBody>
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
