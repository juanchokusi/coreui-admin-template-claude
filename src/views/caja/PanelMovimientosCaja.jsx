import React, { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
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
  CSpinner,
} from '@coreui/react'
import SelectGenerico from '../../components/common/SelectGenerico'
import CardGenerico from '../../components/common/CardGenerico'
import { cajaService } from '../../services/cajaService'
import { branchService } from '../../services/branchService'
import { agenteBancarioService } from '../../services/agenteBancarioService'
import { useSession } from '../../hooks/useSession'
import { toUpperCaseText, formatATM } from '../../utils/validaciones'

const PanelMovimientosCaja = ({
  visible,
  setVisible,
  naturalezaFiltro,
  conceptos = [],
  token,
  onGuardadoExitoso,
  mostrarAlerta,
}) => {
  const { id_sucursal: sessionBranchId, nombres, apellidos } = useSession()
  const nombreCajero = `${nombres || ''} ${apellidos || ''}`.trim() || 'Cajero'

  const [formulario, setFormulario] = useState({
    id_concepto: '',
    id_sucursal_destino: '',
    id_agente_destino: '',
    monto: '',
    descripcion: '',
    responsable: '',
  })
  const [sucursalesTodas, setSucursalesTodas] = useState([])
  const [cargandoSucursales, setCargandoSucursales] = useState(false)
  const [agentesDestino, setAgentesDestino] = useState([])
  const [cargandoAgentes, setCargandoAgentes] = useState(false)
  const [guardando, setGuardando] = useState(false)

  // Resetear formulario y cargar sucursales activas al abrir el panel
  useEffect(() => {
    if (visible) {
      setFormulario({
        id_concepto: '',
        id_sucursal_destino: '',
        id_agente_destino: '',
        monto: '',
        descripcion: '',
        responsable: '',
      })
      setAgentesDestino([])

      const cargarSucursales = async () => {
        try {
          setCargandoSucursales(true)
          // Obtenemos todas las sucursales activas de la empresa (sin excluir aún la actual)
          const data = await branchService.listarSucursalesActivas(token, null)
          setSucursalesTodas(data || [])
        } catch (e) {
          console.warn('Error cargando sucursales para traslado:', e)
        } finally {
          setCargandoSucursales(false)
        }
      }

      if (token) {
        cargarSucursales()
      }
    }
  }, [visible, naturalezaFiltro, token, sessionBranchId])

  const conceptoSeleccionado = conceptos.find(
    (c) => String(c.id_concepto) === String(formulario.id_concepto)
  )

  const esTrasladoAgente = Boolean(
    conceptoSeleccionado &&
      (Number(conceptoSeleccionado.id_concepto) === 21 ||
        conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO DE EFECTIVO-->AGENTE') ||
        (conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO DE EFECTIVO') &&
          conceptoSeleccionado.nombre?.toUpperCase().includes('AGENTE')))
  )

  const esTrasladoSucursal = Boolean(
    conceptoSeleccionado &&
      !esTrasladoAgente &&
      (Number(conceptoSeleccionado.id_concepto) === 7 ||
        conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO DE EFECTIVO-->SUCURSAL') ||
        (conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO DE EFECTIVO') &&
          conceptoSeleccionado.nombre?.toUpperCase().includes('SUCURSAL')))
  )

  // Cargar agentes de la sucursal seleccionada cuando es Traslado a Agente
  useEffect(() => {
    if (esTrasladoAgente && formulario.id_sucursal_destino) {
      const cargarAgentes = async () => {
        try {
          setCargandoAgentes(true)
          const data = await agenteBancarioService.listarAgentesPorSucursal(
            token,
            formulario.id_sucursal_destino
          )
          setAgentesDestino(data || [])
        } catch (e) {
          console.warn('Error cargando agentes de la sucursal:', e)
          setAgentesDestino([])
        } finally {
          setCargandoAgentes(false)
        }
      }
      cargarAgentes()
    } else {
      setAgentesDestino([])
    }
  }, [esTrasladoAgente, formulario.id_sucursal_destino, token])

  const handleInputChange = (e) => {
    let { name, value } = e.target

    if (name === 'monto') {
      const rawVal = value.replace(/\D/g, '')
      if (rawVal === '') {
        setFormulario((prev) => ({ ...prev, monto: '' }))
      } else {
        const numericValue = (parseInt(rawVal, 10) / 100).toFixed(2)
        setFormulario((prev) => ({ ...prev, monto: numericValue }))
      }
      return
    }

    if (name === 'responsable') value = toUpperCaseText(value)

    setFormulario((prev) => ({ ...prev, [name]: value }))
  }

  const handleSelectChange = (opcionSeleccionada, { name }) => {
    const val = opcionSeleccionada ? opcionSeleccionada.value : ''
    setFormulario((prev) => {
      const updated = { ...prev, [name]: val }
      // Si cambia de concepto, limpiar campos dependientes
      if (name === 'id_concepto') {
        updated.id_sucursal_destino = ''
        updated.id_agente_destino = ''
      }
      // Si cambia la sucursal destino, limpiar agente
      if (name === 'id_sucursal_destino') {
        updated.id_agente_destino = ''
      }
      return updated
    })
  }

  const handleRegistrar = async () => {
    if (!formulario.id_concepto) {
      mostrarAlerta('Por favor seleccione un concepto.', 'warning')
      return
    }

    if (!formulario.monto || parseFloat(formulario.monto) <= 0) {
      mostrarAlerta('Por favor ingrese un monto válido mayor a S/ 0.00.', 'warning')
      return
    }

    // Validación de Responsable (obligatorio para movimientos ordinarios y traslados entre sucursales)
    if (!esTrasladoAgente && (!formulario.responsable || !formulario.responsable.trim())) {
      mostrarAlerta('El campo Responsable es obligatorio.', 'warning')
      return
    }

    try {
      setGuardando(true)

      if (esTrasladoAgente) {
        if (!formulario.id_sucursal_destino) {
          mostrarAlerta('Debe seleccionar la sucursal del agente destino.', 'warning')
          setGuardando(false)
          return
        }

        if (!formulario.id_agente_destino) {
          mostrarAlerta('Debe seleccionar el agente bancario destino.', 'warning')
          setGuardando(false)
          return
        }

        const agenteSel = agentesDestino.find(
          (a) => String(a.id_agente) === String(formulario.id_agente_destino)
        )
        if (agenteSel && agenteSel.estado_turno !== 'ABIERTA') {
          mostrarAlerta(
            `El agente seleccionado (${agenteSel.nombre_agente}) no cuenta con un turno abierto para recibir efectivo.`,
            'warning'
          )
          setGuardando(false)
          return
        }

        const data = await cajaService.registrarTrasladoEfectivoAgente({
          token,
          idSucursalDestino: formulario.id_sucursal_destino,
          idAgenteDestino: formulario.id_agente_destino,
          monto: parseFloat(formulario.monto),
          observaciones: formulario.descripcion,
          idConcepto: formulario.id_concepto || 21,
          idTipoTransaccion: 43,
        })

        if (data?.exito) {
          setVisible(false)
          onGuardadoExitoso(data.mensaje || 'Traslado de efectivo a agente registrado correctamente.')
        } else {
          mostrarAlerta(data?.mensaje || 'Error al procesar el traslado al agente.', 'danger')
        }
      } else if (esTrasladoSucursal) {
        if (!formulario.id_sucursal_destino) {
          mostrarAlerta('Debe seleccionar la sucursal de destino para el traslado.', 'warning')
          setGuardando(false)
          return
        }

        const data = await cajaService.registrarTrasladoEfectivo({
          token,
          idSucursalDestino: formulario.id_sucursal_destino,
          monto: parseFloat(formulario.monto),
          responsable: formulario.responsable,
          descripcion: formulario.descripcion,
          idConceptoEgreso: formulario.id_concepto,
          idConceptoIngreso: 22,
        })

        if (data?.exito) {
          setVisible(false)
          onGuardadoExitoso(data.mensaje || 'Traslado de efectivo registrado correctamente.')
        } else {
          mostrarAlerta(data?.mensaje || 'Error al procesar el traslado.', 'danger')
        }
      } else {
        const data = await cajaService.registrarMovimiento({
          p_token: token,
          p_monto: parseFloat(formulario.monto),
          p_id_concepto: formulario.id_concepto,
          p_descripcion: formulario.descripcion,
          p_responsable: formulario.responsable,
          p_id_sucursal: sessionBranchId,
        })

        if (data?.exito) {
          setVisible(false)
          onGuardadoExitoso(data.mensaje || 'Movimiento registrado correctamente.')
        } else {
          mostrarAlerta(data?.mensaje || 'Error al guardar el movimiento.', 'danger')
        }
      }
    } catch (error) {
      console.error('Error registrando movimiento:', error)
      mostrarAlerta(error.message || 'Hubo un error al registrar el movimiento.', 'danger')
    } finally {
      setGuardando(false)
    }
  }

  // Lista de sucursales para el select:
  // - Si es traslado entre sucursales: excluye la sucursal origen
  // - Si es traslado a agente: incluye todas las sucursales (incluso la actual)
  const sucursalesOpciones = esTrasladoSucursal
    ? sucursalesTodas.filter((s) => String(s.id_sucursal) !== String(sessionBranchId))
    : sucursalesTodas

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
            <CFormLabel className="small mb-1 fw-semibold">Concepto *</CFormLabel>
            <SelectGenerico
              name="id_concepto"
              value={
                formulario.id_concepto
                  ? {
                      value: formulario.id_concepto,
                      label:
                        conceptos.find(
                          (c) => String(c.id_concepto) === String(formulario.id_concepto)
                        )?.nombre || 'Seleccione...',
                    }
                  : null
              }
              onChange={handleSelectChange}
              placeholder="Seleccione concepto..."
              isClearable
              options={conceptos
                .filter(
                  (c) =>
                    c.naturaleza?.toUpperCase() === naturalezaFiltro?.toUpperCase()
                )
                .map((c) => ({ value: c.id_concepto, label: c.nombre }))}
            />
          </div>

          {/* Campo condicional para Traslado entre Sucursales */}
          {esTrasladoSucursal && (
            <CardGenerico className="mb-3 p-3 bg-light border border-warning shadow-sm">
              <CFormLabel className="small mb-1 fw-bold">
                Sucursal Destino *
              </CFormLabel>
              <SelectGenerico
                name="id_sucursal_destino"
                value={
                  formulario.id_sucursal_destino
                    ? {
                        value: formulario.id_sucursal_destino,
                        label:
                          sucursalesOpciones.find(
                            (s) =>
                              String(s.id_sucursal) ===
                              String(formulario.id_sucursal_destino)
                          )?.nombre || 'Seleccione...',
                      }
                    : null
                }
                onChange={handleSelectChange}
                placeholder={
                  cargandoSucursales
                    ? 'Cargando sucursales...'
                    : 'Seleccione sucursal de destino...'
                }
                isLoading={cargandoSucursales}
                isClearable
                options={sucursalesOpciones.map((s) => ({
                  value: s.id_sucursal,
                  label: s.nombre,
                }))}
              />
              <small className="text-muted mt-2 d-block" style={{ fontSize: '0.75rem' }}>
                <i className="bi bi-info-circle me-1"></i>
                Se generará automáticamente un egreso en esta caja y un ingreso en la caja abierta de la sucursal de destino.
              </small>
            </CardGenerico>
          )}

          {/* Campos condicionales para Traslado de Efectivo a Agente */}
          {esTrasladoAgente && (
            <CardGenerico className="mb-3 p-3 bg-light border border-warning shadow-sm">
              <div className="mb-3">
                <CFormLabel className="small mb-1 fw-bold">
                  Sucursal del Agente *
                </CFormLabel>
                <SelectGenerico
                  name="id_sucursal_destino"
                  value={
                    formulario.id_sucursal_destino
                      ? {
                          value: formulario.id_sucursal_destino,
                          label:
                            sucursalesOpciones.find(
                              (s) =>
                                String(s.id_sucursal) ===
                                String(formulario.id_sucursal_destino)
                            )?.nombre || 'Seleccione...',
                        }
                      : null
                  }
                  onChange={handleSelectChange}
                  placeholder={
                    cargandoSucursales
                      ? 'Cargando sucursales...'
                      : 'Seleccione sucursal...'
                  }
                  isLoading={cargandoSucursales}
                  isClearable
                  options={sucursalesOpciones.map((s) => ({
                    value: s.id_sucursal,
                    label: s.nombre,
                  }))}
                />
              </div>

              <div>
                <CFormLabel className="small mb-1 fw-bold">
                  Agente Destino *
                </CFormLabel>
                <SelectGenerico
                  name="id_agente_destino"
                  value={
                    formulario.id_agente_destino
                      ? {
                          value: formulario.id_agente_destino,
                          label: (() => {
                            const a = agentesDestino.find(
                              (item) => String(item.id_agente) === String(formulario.id_agente_destino)
                            )
                            if (!a) return 'Seleccione agente...'
                            return `${a.banco_abreviatura || a.banco_nombre} - ${a.nombre_agente} (${a.estado_turno === 'ABIERTA' ? 'Turno Abierto: ' + (a.empleado_turno_nombre || 'Activo') : 'SIN TURNO'})`
                          })(),
                        }
                      : null
                  }
                  onChange={handleSelectChange}
                  placeholder={
                    !formulario.id_sucursal_destino
                      ? 'Primero seleccione una sucursal...'
                      : cargandoAgentes
                        ? 'Cargando agentes...'
                        : agentesDestino.length === 0
                          ? 'No hay agentes asignados a esta sucursal'
                          : 'Seleccione agente bancario destino...'
                  }
                  isDisabled={!formulario.id_sucursal_destino || cargandoAgentes}
                  isLoading={cargandoAgentes}
                  isClearable
                  options={agentesDestino.map((a) => ({
                    value: a.id_agente,
                    label: `${a.banco_abreviatura || a.banco_nombre} - ${a.nombre_agente} (${a.estado_turno === 'ABIERTA' ? 'Turno Abierto: ' + (a.empleado_turno_nombre || 'Activo') : 'SIN TURNO'})`,
                  }))}
                />
                <small className="text-muted mt-2 d-block" style={{ fontSize: '0.75rem' }}>
                  <i className="bi bi-info-circle me-1"></i>
                  El agente debe contar con un turno abierto para recibir el efectivo en ventanilla.
                </small>
              </div>
            </CardGenerico>
          )}

          <div className="mb-3">
            <CFormLabel className="small mb-1 fw-semibold">Monto (S/) *</CFormLabel>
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
            <CFormLabel className="small mb-1 fw-semibold">
              Responsable / Entregado a {esTrasladoAgente ? '(Automático)' : '*'}
            </CFormLabel>
            <CFormInput
              type="text"
              name="responsable"
              value={esTrasladoAgente ? nombreCajero : formulario.responsable}
              onChange={handleInputChange}
              disabled={esTrasladoAgente}
              placeholder={
                esTrasladoAgente
                  ? `Cajero: ${nombreCajero}`
                  : 'Persona responsable del traslado / entrega'
              }
              className={esTrasladoAgente ? 'text-muted' : ''}
            />
            {esTrasladoAgente && (
              <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                Se asigna automáticamente al cajero que entrega el dinero físico de la caja.
              </small>
            )}
          </div>

          <div className="mb-4">
            <CFormLabel className="small mb-1 fw-semibold">
              Observaciones / Descripción (Opcional)
            </CFormLabel>
            <CFormTextarea
              name="descripcion"
              value={formulario.descripcion}
              onChange={handleInputChange}
              rows="3"
              placeholder={
                esTrasladoAgente
                  ? 'Detalles u observaciones del traslado al agente...'
                  : 'Detalles u observaciones adicionales...'
              }
            />
          </div>

          <div className="d-grid mt-4">
            <CButton
              color={
                naturalezaFiltro === 'INGRESO'
                  ? 'success'
                  : esTrasladoSucursal || esTrasladoAgente
                    ? 'warning'
                    : 'danger'
              }
              className={`${esTrasladoSucursal || esTrasladoAgente ? 'text-dark' : 'text-white'} py-2 fw-bold`}
              onClick={handleRegistrar}
              disabled={guardando}
            >
              {guardando ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Procesando...
                </>
              ) : esTrasladoAgente ? (
                'Registrar Traslado a Agente'
              ) : esTrasladoSucursal ? (
                'Registrar Traslado de Efectivo'
              ) : (
                'Guardar Movimiento'
              )}
            </CButton>
          </div>
        </CForm>
      </COffcanvasBody>
    </COffcanvas>
  )
}

PanelMovimientosCaja.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  naturalezaFiltro: PropTypes.string,
  conceptos: PropTypes.array,
  token: PropTypes.string,
  onGuardadoExitoso: PropTypes.func.isRequired,
  mostrarAlerta: PropTypes.func.isRequired,
}

export default PanelMovimientosCaja
