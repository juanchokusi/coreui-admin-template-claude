import React, { useState, useEffect } from 'react'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  CCloseButton,
  COffcanvasBody,
  CForm,
  CFormLabel,
  CFormInput,
  CFormTextarea,
  CButton,
  CSpinner
} from '@coreui/react'
import SelectGenerico from '../../components/common/SelectGenerico'
import { cajaService } from '../../services/cajaService'
import { isPartialSalario, toUpperCaseText, formatATM } from '../../utils/validaciones'

const PanelMovimientosCaja = ({ 
  visible, 
  setVisible, 
  naturalezaFiltro, 
  conceptos, 
  token, 
  onGuardadoExitoso,
  mostrarAlerta 
}) => {
  const [formulario, setFormulario] = useState({
    id_concepto: '',
    monto: '',
    descripcion: '',
    responsable: ''
  })
  const [guardando, setGuardando] = useState(false)

  // Resetear formulario cada vez que se abre el panel
  useEffect(() => {
    if (visible) {
      setFormulario({ id_concepto: '', monto: '', descripcion: '', responsable: '' })
    }
  }, [visible, naturalezaFiltro])

  const handleInputChange = (e) => {
    let { name, value } = e.target
    
    if (name === 'monto') {
      const rawVal = value.replace(/\D/g, '')
      if (rawVal === '') {
        setFormulario({ ...formulario, monto: '' })
      } else {
        const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
        setFormulario({ ...formulario, monto: numericValue })
      }
      return
    }
    
    if (name === 'responsable') value = toUpperCaseText(value)
    
    setFormulario({ ...formulario, [name]: value })
  }

  const handleSelectChange = (opcionSeleccionada, { name }) => {
    setFormulario({ ...formulario, [name]: opcionSeleccionada ? opcionSeleccionada.value : '' })
  }

  const handleRegistrar = async () => {
    if (!formulario.id_concepto || !formulario.monto || !formulario.responsable) {
      mostrarAlerta('Por favor complete todos los campos obligatorios.', 'warning')
      return
    }

    try {
      setGuardando(true)
      const data = await cajaService.registrarMovimiento({
        p_token: token,
        p_monto: parseFloat(formulario.monto),
        p_id_concepto: formulario.id_concepto,
        p_descripcion: formulario.descripcion,
        p_responsable: formulario.responsable
      })

      if (data.exito) {
        setVisible(false) // Cerrar el panel automáticamente
        onGuardadoExitoso(data.mensaje || 'Movimiento registrado correctamente')
      } else {
        mostrarAlerta(data.mensaje, 'danger')
      }
    } catch (error) {
      console.error('Error registrando movimiento:', error)
      mostrarAlerta('Hubo un error al registrar el movimiento.', 'danger')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <COffcanvas
      placement="end"
      visible={visible}
      onHide={() => setVisible(false)}
      style={{ width: '33vw' }}
    >
      <COffcanvasHeader className="border-bottom">
        <COffcanvasTitle className="fs-5">
          {naturalezaFiltro === 'INGRESO' ? 'Registrar Ingreso' : 'Registrar Egreso'}
        </COffcanvasTitle>
        <CCloseButton className="text-reset" onClick={() => setVisible(false)} />
      </COffcanvasHeader>

      <COffcanvasBody>
        <CForm>
          <div className="mb-3">
            <CFormLabel className="small mb-1 fw-semibold">Concepto</CFormLabel>
            <SelectGenerico 
              name="id_concepto" 
              value={
                formulario.id_concepto 
                  ? { value: formulario.id_concepto, label: conceptos.find(c => c.id_concepto === formulario.id_concepto)?.nombre || 'Seleccione...' } 
                  : null
              }
              onChange={handleSelectChange}
              placeholder="Seleccione..."
              isClearable
              options={conceptos
                .filter(c => c.naturaleza?.toUpperCase() === naturalezaFiltro?.toUpperCase())
                .map(c => ({ value: c.id_concepto, label: c.nombre }))
              }
            />
          </div>
          <div className="mb-3">
            <CFormLabel className="small mb-1 fw-semibold">Monto (S/)</CFormLabel>
            <CFormInput 
              type="text" 
              inputMode="numeric" 
              name="monto" 
              value={formatATM(formulario.monto)} 
              onChange={handleInputChange} 
              placeholder="S/. 0.00" 
              className="fs-5 fw-bold text-primary"
            />
          </div>
          <div className="mb-3">
            <CFormLabel className="small mb-1 fw-semibold">Responsable / Entregado a</CFormLabel>
            <CFormInput type="text" name="responsable" value={formulario.responsable} onChange={handleInputChange} placeholder="Quien entrega/recibe" />
          </div>
          <div className="mb-4">
            <CFormLabel className="small mb-1 fw-semibold">Observación (Opcional)</CFormLabel>
            <CFormTextarea name="descripcion" value={formulario.descripcion} onChange={handleInputChange} rows="3" placeholder="Detalles..." />
          </div>
          
          <div className="d-grid mt-4">
            <CButton color={naturalezaFiltro === 'INGRESO' ? 'success' : 'danger'} className="text-white py-2" onClick={handleRegistrar} disabled={guardando}>
              {guardando ? <CSpinner size="sm" /> : 'Guardar Movimiento'}
            </CButton>
          </div>
        </CForm>
      </COffcanvasBody>
    </COffcanvas>
  )
}

export default PanelMovimientosCaja
