import React, { useState, useEffect, useCallback } from 'react'
import {
  CRow,
  CCol,
  CForm,
  CFormInput,
  CFormLabel,
  CInputGroup,
  CInputGroupText,
  CButton,
  CAlert,
  CBadge,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilShieldAlt,
  cilLockLocked,
  cilSave,
  cilWarning,
  cilCheckCircle,
  cilReload,
  cilInfo,
} from '@coreui/icons'

import { useSession } from '../../../hooks/useSession'
import { parametrosService } from '../../../services/parametrosService'
import CardGenerico from '../../../components/common/CardGenerico'
import { formatMoneySoles } from '../../../utils/validaciones'

const UmbralesSupervisionPin = () => {
  const { token, usuario } = useSession()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  const [updatedAt, setUpdatedAt] = useState(null)

  const [form, setForm] = useState({
    max_monto_envio_remesa: '0.00',
    max_monto_pago_remesa: '0.00',
    max_monto_egreso_caja: '0.00',
    max_monto_agente: '0.00',
    tolerancia_descuadre_caja: '0.00',
  })

  // Cargar políticas vigentes de la empresa
  const cargarPoliticas = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setMensaje(null)
    try {
      const res = await parametrosService.obtenerPoliticasEmpresa(token)
      if (res?.exito && res?.politicas) {
        const p = res.politicas
        setForm({
          max_monto_envio_remesa: Number(p.max_monto_envio_remesa || 0).toFixed(2),
          max_monto_pago_remesa: Number(p.max_monto_pago_remesa || 0).toFixed(2),
          max_monto_egreso_caja: Number(p.max_monto_egreso_caja || 0).toFixed(2),
          max_monto_agente: Number(p.max_monto_agente || 0).toFixed(2),
          tolerancia_descuadre_caja: Number(p.tolerancia_descuadre_caja || 0).toFixed(2),
        })
        setUpdatedAt(p.updated_at)
      } else {
        setMensaje({ tipo: 'danger', texto: res?.mensaje || 'Error al cargar políticas.' })
      }
    } catch (err) {
      console.error('Error cargando políticas de empresa:', err)
      setMensaje({ tipo: 'danger', texto: err.message || 'Error de conexión con el servidor.' })
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    cargarPoliticas()
  }, [cargarPoliticas])

  const handleInputChange = (field, value) => {
    // Permitir vacío temporalmente o números con hasta 2 decimales
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }))
    if (mensaje) setMensaje(null)
  }

  const handleGuardar = async (e) => {
    e.preventDefault()
    if (!token) return

    setSaving(true)
    setMensaje(null)

    try {
      const payload = {
        max_monto_envio_remesa: Math.max(0, Number(form.max_monto_envio_remesa) || 0),
        max_monto_pago_remesa: Math.max(0, Number(form.max_monto_pago_remesa) || 0),
        max_monto_egreso_caja: Math.max(0, Number(form.max_monto_egreso_caja) || 0),
        max_monto_agente: Math.max(0, Number(form.max_monto_agente) || 0),
        tolerancia_descuadre_caja: Math.max(0, Number(form.tolerancia_descuadre_caja) || 0),
      }

      const res = await parametrosService.guardarPoliticasEmpresa(token, payload)
      if (res?.exito) {
        setMensaje({ tipo: 'success', texto: res.mensaje || 'Políticas y umbrales actualizados exitosamente.' })
        await cargarPoliticas()
      } else {
        setMensaje({ tipo: 'danger', texto: res?.mensaje || 'No se pudieron guardar las políticas.' })
      }
    } catch (err) {
      console.error('Error guardando políticas:', err)
      setMensaje({ tipo: 'danger', texto: err.message || 'Error al conectar con la base de datos.' })
    } finally {
      setSaving(false)
    }
  }

  const handleResetSinLimites = () => {
    setForm({
      max_monto_envio_remesa: '0.00',
      max_monto_pago_remesa: '0.00',
      max_monto_egreso_caja: '0.00',
      max_monto_agente: '0.00',
      tolerancia_descuadre_caja: '0.00',
    })
  }

  const esAdminOSupervisor = ['ADMIN', 'SUPERVISOR'].includes(usuario?.rol?.toUpperCase?.())

  // Renderizador de Badge según valor numérico
  const renderBadgeEstado = (valStr, isTolerancia = false) => {
    const val = Number(valStr) || 0
    if (val <= 0) {
      if (isTolerancia) {
        return (
          <CBadge color="secondary" className="px-2 py-1">
            0.00 (Estricto - Cualquier descuadre exige PIN)
          </CBadge>
        )
      }
      return (
        <CBadge color="success" className="px-2 py-1">
          Sin Límite (Libre)
        </CBadge>
      )
    }

    if (isTolerancia) {
      return (
        <CBadge color="info" className="px-2 py-1">
          Margen permitido: ± {formatMoneySoles(val)}
        </CBadge>
      )
    }

    return (
      <CBadge color="warning" className="px-2 py-1 text-dark fw-bold">
        <CIcon icon={cilLockLocked} size="sm" className="me-1" />
        Requiere PIN si supera {formatMoneySoles(val)}
      </CBadge>
    )
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <CSpinner color="primary" />
        <p className="text-body-secondary mt-2 small">Cargando umbrales de supervisión...</p>
      </div>
    )
  }

  return (
    <div>
      {/* Banner Explicativo de Regla de Negocio RN-PAR-07 */}
      <CAlert color="info" className="d-flex align-items-center gap-3 mb-4 shadow-sm">
        <CIcon icon={cilInfo} size="xl" className="text-info flex-shrink-0" />
        <div className="small">
          <strong>Regla de Negocio (RN-PAR-07):</strong> Todos los umbrales son configurables a nivel de empresa.
          El valor <strong>0.00</strong> desactiva la restricción (<strong>Sin Límite</strong>). Cualquier valor superior
          establece el tope a partir del cual el sistema exigirá obligatoriamente un <strong>código PIN de supervisor</strong> de 6 caracteres.
        </div>
      </CAlert>

      {/* Alerta de Feedback */}
      {mensaje && (
        <CAlert
          color={mensaje.tipo}
          dismissible
          onClose={() => setMensaje(null)}
          className="d-flex align-items-center gap-2 mb-3 shadow-sm"
        >
          <CIcon icon={mensaje.tipo === 'success' ? cilCheckCircle : cilWarning} />
          <span>{mensaje.texto}</span>
        </CAlert>
      )}

      <CForm onSubmit={handleGuardar}>
        <CRow className="g-3">
          {/* Card 1: Envío de Remesas */}
          <CCol md={6}>
            <CardGenerico
              title="Tope Máximo por Envío de Remesa"
              subtitle="Monto máximo que el cajero puede registrar sin PIN de supervisor."
              icon={cilShieldAlt}
              className="h-100 shadow-sm"
              headerActions={renderBadgeEstado(form.max_monto_envio_remesa)}
            >
              <div className="mb-2">
                <CFormLabel htmlFor="max_envio" className="small fw-semibold text-body">
                  Monto Máximo Permitido (PEN):
                </CFormLabel>
                <CInputGroup>
                  <CInputGroupText className="bg-body-secondary fw-bold">S/.</CInputGroupText>
                  <CFormInput
                    id="max_envio"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!esAdminOSupervisor}
                    value={form.max_monto_envio_remesa}
                    onChange={(e) => handleInputChange('max_monto_envio_remesa', e.target.value)}
                    placeholder="0.00"
                  />
                </CInputGroup>
                <div className="form-text small text-body-secondary mt-1">
                  Envíos en USD se convierten a PEN según el T/C oficial para evaluar si exceden este tope.
                </div>
              </div>
            </CardGenerico>
          </CCol>

          {/* Card 2: Pago / Liquidación de Remesas */}
          <CCol md={6}>
            <CardGenerico
              title="Tope Máximo de Pago en Ventanilla"
              subtitle="Monto máximo en efectivo a desembolsar al beneficiario sin PIN supervisor."
              icon={cilShieldAlt}
              className="h-100 shadow-sm"
              headerActions={renderBadgeEstado(form.max_monto_pago_remesa)}
            >
              <div className="mb-2">
                <CFormLabel htmlFor="max_pago" className="small fw-semibold text-body">
                  Monto Máximo de Pago (PEN):
                </CFormLabel>
                <CInputGroup>
                  <CInputGroupText className="bg-body-secondary fw-bold">S/.</CInputGroupText>
                  <CFormInput
                    id="max_pago"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!esAdminOSupervisor}
                    value={form.max_monto_pago_remesa}
                    onChange={(e) => handleInputChange('max_monto_pago_remesa', e.target.value)}
                    placeholder="0.00"
                  />
                </CInputGroup>
                <div className="form-text small text-body-secondary mt-1">
                  Aplica al momento en que el cajero liquida y entrega el efectivo en ventanilla.
                </div>
              </div>
            </CardGenerico>
          </CCol>

          {/* Card 3: Egresos Directos de Caja */}
          <CCol md={6}>
            <CardGenerico
              title="Tope de Egresos Manuales de Caja"
              subtitle="Monto máximo de gastos operativos o salidas sin PIN de supervisor."
              icon={cilShieldAlt}
              className="h-100 shadow-sm"
              headerActions={renderBadgeEstado(form.max_monto_egreso_caja)}
            >
              <div className="mb-2">
                <CFormLabel htmlFor="max_egreso" className="small fw-semibold text-body">
                  Monto Máximo por Egreso (PEN):
                </CFormLabel>
                <CInputGroup>
                  <CInputGroupText className="bg-body-secondary fw-bold">S/.</CInputGroupText>
                  <CFormInput
                    id="max_egreso"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!esAdminOSupervisor}
                    value={form.max_monto_egreso_caja}
                    onChange={(e) => handleInputChange('max_monto_egreso_caja', e.target.value)}
                    placeholder="0.00"
                  />
                </CInputGroup>
                <div className="form-text small text-body-secondary mt-1">
                  Protege la gaveta frente a retiros o gastos extraordinarios imprevistos.
                </div>
              </div>
            </CardGenerico>
          </CCol>

          {/* Card 4: Operaciones de Agente Bancario */}
          <CCol md={6}>
            <CardGenerico
              title="Tope por Operación de Agente Corresponsal"
              subtitle="Monto máximo por depósito o retiro en agente bancario sin PIN supervisor."
              icon={cilShieldAlt}
              className="h-100 shadow-sm"
              headerActions={renderBadgeEstado(form.max_monto_agente)}
            >
              <div className="mb-2">
                <CFormLabel htmlFor="max_agente" className="small fw-semibold text-body">
                  Monto Máximo por Transacción (PEN):
                </CFormLabel>
                <CInputGroup>
                  <CInputGroupText className="bg-body-secondary fw-bold">S/.</CInputGroupText>
                  <CFormInput
                    id="max_agente"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!esAdminOSupervisor}
                    value={form.max_monto_agente}
                    onChange={(e) => handleInputChange('max_monto_agente', e.target.value)}
                    placeholder="0.00"
                  />
                </CInputGroup>
                <div className="form-text small text-body-secondary mt-1">
                  Regula transacciones de gran volumen en corresponsalías (BCP, BBVA, Interbank, etc.).
                </div>
              </div>
            </CardGenerico>
          </CCol>

          {/* Card 5: Tolerancia de Descuadre en Cierre de Caja */}
          <CCol md={12}>
            <CardGenerico
              title="Tolerancia de Descuadre en Arqueo de Cierre"
              subtitle="Margen de diferencia física aceptable por redondeo antes de exigir PIN de supervisor."
              icon={cilShieldAlt}
              className="shadow-sm"
              headerActions={renderBadgeEstado(form.tolerancia_descuadre_caja, true)}
            >
              <div className="mb-2" style={{ maxWidth: '400px' }}>
                <CFormLabel htmlFor="tolerancia_caja" className="small fw-semibold text-body">
                  Margen de Tolerancia Máximo (PEN):
                </CFormLabel>
                <CInputGroup>
                  <CInputGroupText className="bg-body-secondary fw-bold">± S/.</CInputGroupText>
                  <CFormInput
                    id="tolerancia_caja"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!esAdminOSupervisor}
                    value={form.tolerancia_descuadre_caja}
                    onChange={(e) => handleInputChange('tolerancia_descuadre_caja', e.target.value)}
                    placeholder="0.00"
                  />
                </CInputGroup>
                <div className="form-text small text-body-secondary mt-1">
                  Si la diferencia entre el conteo ciego y el sistema es menor o igual a este monto, se permite cerrar registrando el descuadre. Si lo excede, se exigirá PIN supervisor.
                </div>
              </div>
            </CardGenerico>
          </CCol>
        </CRow>

        {/* Barra de Acciones y Footer */}
        <div className="d-flex flex-wrap justify-content-between align-items-center mt-4 pt-3 border-top gap-3">
          <div className="small text-body-secondary">
            {updatedAt ? (
              <span>
                Última actualización de políticas: <strong>{new Date(updatedAt).toLocaleString()}</strong>
              </span>
            ) : (
              <span>Políticas con valores por defecto (Sin Límite)</span>
            )}
          </div>

          <div className="d-flex gap-2">
            <CButton
              color="secondary"
              variant="outline"
              disabled={!esAdminOSupervisor || saving}
              onClick={handleResetSinLimites}
            >
              <CIcon icon={cilReload} className="me-1" />
              Restablecer Todos a 0.00 (Sin Límite)
            </CButton>

            <CButton
              color="primary"
              type="submit"
              disabled={!esAdminOSupervisor || saving}
              className="d-flex align-items-center gap-2"
            >
              {saving ? (
                <>
                  <CSpinner size="sm" />
                  Guardando Políticas...
                </>
              ) : (
                <>
                  <CIcon icon={cilSave} />
                  Guardar Políticas y Umbrales
                </>
              )}
            </CButton>
          </div>
        </div>
      </CForm>
    </div>
  )
}

export default UmbralesSupervisionPin
