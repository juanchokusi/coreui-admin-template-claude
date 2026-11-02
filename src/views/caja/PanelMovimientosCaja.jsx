import React, { useState, useEffect, useMemo } from 'react'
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
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CBadge,
  CAlert,
} from '@coreui/react'
import SelectGenerico from '../../components/common/SelectGenerico'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import LogoEntidad from '../../components/common/LogoEntidad'
import { cajaService } from '../../services/cajaService'
import { branchService } from '../../services/branchService'
import { agenteBancarioService } from '../../services/agenteBancarioService'
import { cuentasEmpresaService } from '../../services/cuentasEmpresaService'
import { useSession } from '../../hooks/useSession'
import { toUpperCaseText, formatATM, formatMoneySoles } from '../../utils/validaciones'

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
    id_cuenta_destino: '',
    monto: '',
    descripcion: '',
    responsable: '',
    nro_operacion: '',
  })
  const [sucursalesTodas, setSucursalesTodas] = useState([])
  const [cargandoSucursales, setCargandoSucursales] = useState(false)
  const [agentesDestino, setAgentesDestino] = useState([])
  const [cargandoAgentes, setCargandoAgentes] = useState(false)
  const [cuentasDestino, setCuentasDestino] = useState([])
  const [cargandoCuentas, setCargandoCuentas] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [modalConfirmacionVisible, setModalConfirmacionVisible] = useState(false)
  const [modalConfirmacionCuentaVisible, setModalConfirmacionCuentaVisible] = useState(false)

  // Resetear formulario y cargar sucursales activas al abrir el panel
  useEffect(() => {
    if (!visible) return

    const timer = setTimeout(() => {
      setFormulario({
        id_concepto: '',
        id_sucursal_destino: '',
        id_agente_destino: '',
        id_cuenta_destino: '',
        monto: '',
        descripcion: '',
        responsable: '',
        nro_operacion: '',
      })
      setAgentesDestino([])
      setCuentasDestino([])
      setModalConfirmacionVisible(false)
      setModalConfirmacionCuentaVisible(false)
    }, 0)

    const cargarSucursales = async () => {
      try {
        setCargandoSucursales(true)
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
    return () => clearTimeout(timer)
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

  const esTrasladoCuentaAgente = Boolean(
    conceptoSeleccionado &&
      !esTrasladoAgente &&
      (Number(conceptoSeleccionado.id_concepto) === 9 ||
        conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO-->CUENTA AGENTE') ||
        (conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO') &&
          conceptoSeleccionado.nombre?.toUpperCase().includes('CUENTA AGENTE')))
  )

  const esTrasladoCuentaAsociado = Boolean(
    conceptoSeleccionado &&
      !esTrasladoAgente &&
      !esTrasladoCuentaAgente &&
      (Number(conceptoSeleccionado.id_concepto) === 8 ||
        conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO-->CUENTA ASOCIADO') ||
        (conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO') &&
          conceptoSeleccionado.nombre?.toUpperCase().includes('CUENTA ASOCIADO')))
  )

  const esTrasladoSucursal = Boolean(
    conceptoSeleccionado &&
      !esTrasladoAgente &&
      !esTrasladoCuentaAgente &&
      !esTrasladoCuentaAsociado &&
      (Number(conceptoSeleccionado.id_concepto) === 7 ||
        conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO DE EFECTIVO-->SUCURSAL') ||
        (conceptoSeleccionado.nombre?.toUpperCase().includes('TRASLADO DE EFECTIVO') &&
          conceptoSeleccionado.nombre?.toUpperCase().includes('SUCURSAL')))
  )

  const esCualquierTrasladoCuenta = esTrasladoCuentaAgente || esTrasladoCuentaAsociado
  const necesitaAnchoExtendido = esCualquierTrasladoCuenta || esTrasladoAgente

  // Cargar agentes activos de toda la empresa cuando es Traslado a Agente (efectivo o cuenta)
  useEffect(() => {
    if ((!esTrasladoAgente && !esTrasladoCuentaAgente) || !token) return

    let cancelado = false
    const cargarAgentes = async () => {
      try {
        setCargandoAgentes(true)
        const data = await agenteBancarioService.listarAgentesActivosEmpresa(token)
        if (!cancelado) {
          setAgentesDestino(data || [])
        }
      } catch (e) {
        console.warn('Error cargando agentes activos de la empresa:', e)
        if (!cancelado) {
          setAgentesDestino([])
        }
      } finally {
        if (!cancelado) {
          setCargandoAgentes(false)
        }
      }
    }
    cargarAgentes()

    return () => {
      cancelado = true
    }
  }, [esTrasladoAgente, esTrasladoCuentaAgente, token])

  // Cargar cuentas empresa activas en Soles (PEN) cuando es Traslado a Cuenta Asociado
  useEffect(() => {
    if (!esTrasladoCuentaAsociado || !token) return

    let cancelado = false
    const cargarCuentas = async () => {
      try {
        setCargandoCuentas(true)
        const data = await cuentasEmpresaService.listarCuentasEmpresa(token)
        if (!cancelado) {
          // Filtrar cuentas activas en Soles (PEN)
          const cuentasSoles = (data || []).filter(
            (c) => c.activo !== false && (c.moneda || 'PEN').toUpperCase() === 'PEN'
          )
          setCuentasDestino(cuentasSoles)
        }
      } catch (e) {
        console.warn('Error cargando cuentas empresa activas:', e)
        if (!cancelado) {
          setCuentasDestino([])
        }
      } finally {
        if (!cancelado) {
          setCargandoCuentas(false)
        }
      }
    }
    cargarCuentas()

    return () => {
      cancelado = true
    }
  }, [esTrasladoCuentaAsociado, token])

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
        updated.id_cuenta_destino = ''
        updated.nro_operacion = ''
      }
      // Si cambia el agente destino, auto-asignar su sucursal
      if (name === 'id_agente_destino') {
        const ag = agentesDestino.find((item) => String(item.id_agente) === String(val))
        updated.id_sucursal_destino = ag?.id_sucursal || ''
      }
      // Si cambia la sucursal destino en traslados entre sucursales
      if (name === 'id_sucursal_destino' && !esTrasladoAgente && !esTrasladoCuentaAgente) {
        updated.id_agente_destino = ''
      }
      return updated
    })
  }

  // Doble clic sobre una fila para seleccionar el agente destino
  const handleDobleClickAgente = (agente) => {
    setFormulario((prev) => ({
      ...prev,
      id_agente_destino: agente.id_agente,
      id_sucursal_destino: agente.id_sucursal || '',
    }))
  }

  // Doble clic sobre una fila para seleccionar la cuenta asociada destino
  const handleDobleClickCuenta = (cuenta) => {
    setFormulario((prev) => ({
      ...prev,
      id_cuenta_destino: cuenta.id_cuenta_empresa,
    }))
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

    // Traslado a Cuenta de Agente: Validar agente seleccionado y abrir modal de confirmación
    if (esTrasladoCuentaAgente) {
      if (!formulario.id_agente_destino) {
        mostrarAlerta(
          'Debe seleccionar un agente destino de la tabla haciendo doble clic sobre su fila.',
          'warning'
        )
        return
      }
      setModalConfirmacionVisible(true)
      return
    }

    // Traslado a Cuenta de Asociado: Validar cuenta seleccionada y abrir modal de confirmación
    if (esTrasladoCuentaAsociado) {
      if (!formulario.id_cuenta_destino) {
        mostrarAlerta(
          'Debe seleccionar una cuenta corporativa destino de la tabla haciendo doble clic sobre su fila.',
          'warning'
        )
        return
      }
      setModalConfirmacionCuentaVisible(true)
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
        if (!formulario.id_agente_destino) {
          mostrarAlerta(
            'Debe seleccionar un agente destino de la tabla haciendo doble clic sobre su fila.',
            'warning'
          )
          setGuardando(false)
          return
        }

        const data = await cajaService.registrarTrasladoEfectivoAgente({
          token,
          idSucursalDestino: formulario.id_sucursal_destino || null,
          idAgenteDestino: formulario.id_agente_destino,
          monto: parseFloat(formulario.monto),
          observaciones: formulario.descripcion,
          idConcepto: formulario.id_concepto || 21,
          idTipoTransaccion: 32,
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

  // Ejecución definitiva del traslado a cuenta agente tras confirmación del modal
  const ejecutarGuardadoCuentaAgente = async () => {
    try {
      setGuardando(true)
      const data = await cajaService.registrarTrasladoCuentaAgente({
        token,
        idAgenteDestino: formulario.id_agente_destino,
        monto: parseFloat(formulario.monto),
        nroOperacion: formulario.nro_operacion,
        observaciones: formulario.descripcion,
        idConcepto: formulario.id_concepto || 9,
        idTipoTransaccion: 23,
      })

      if (data?.exito) {
        setModalConfirmacionVisible(false)
        setVisible(false)
        onGuardadoExitoso(
          data.mensaje || 'Traslado a cuenta de agente registrado correctamente.'
        )
      } else {
        mostrarAlerta(data?.mensaje || 'Error al procesar el traslado a cuenta.', 'danger')
      }
    } catch (error) {
      console.error('Error registrando traslado a cuenta de agente:', error)
      mostrarAlerta(
        error.message || 'Hubo un error al registrar el traslado a la cuenta del agente.',
        'danger'
      )
    } finally {
      setGuardando(false)
    }
  }

  // Ejecución definitiva del traslado a cuenta asociado tras confirmación del modal
  const ejecutarGuardadoCuentaEmpresa = async () => {
    try {
      setGuardando(true)
      const data = await cajaService.registrarTrasladoCuentaEmpresa({
        token,
        idCuentaDestino: formulario.id_cuenta_destino,
        monto: parseFloat(formulario.monto),
        nroOperacion: formulario.nro_operacion,
        observaciones: formulario.descripcion,
        idConcepto: formulario.id_concepto || 8,
        idTipoTransaccion: 46,
      })

      if (data?.exito) {
        setModalConfirmacionCuentaVisible(false)
        setVisible(false)
        onGuardadoExitoso(
          data.mensaje || 'Traslado a cuenta de asociado registrado correctamente.'
        )
      } else {
        mostrarAlerta(data?.mensaje || 'Error al procesar el traslado a cuenta de asociado.', 'danger')
      }
    } catch (error) {
      console.error('Error registrando traslado a cuenta de asociado:', error)
      mostrarAlerta(
        error.message || 'Hubo un error al registrar el traslado a la cuenta de asociado.',
        'danger'
      )
    } finally {
      setGuardando(false)
    }
  }

  // Lista de sucursales para el select
  const sucursalesOpciones = esTrasladoSucursal
    ? sucursalesTodas.filter((s) => String(s.id_sucursal) !== String(sessionBranchId))
    : sucursalesTodas

  // Columnas para la tabla de agentes en Traslado a Cuenta de Agente
  const columnasAgentes = useMemo(() => [
    {
      name: 'Banco',
      selector: (row) => `${row.banco_abreviatura || row.banco_nombre || ''} ${row.numero_cuenta || ''}`,
      sortable: true,
      width: '180px',
      cell: (row) => (
        <div className="d-flex align-items-center py-1">
          <LogoEntidad
            tipo="banco"
            nombre={row.banco_abreviatura || row.banco_nombre || ''}
            src={row.banco_logo_url}
            size={26}
            shape="circle"
            className="me-2 flex-shrink-0"
          />
          <div className="text-truncate">
            <strong className="d-block text-truncate small">
              {row.banco_abreviatura || row.banco_nombre}
            </strong>
            <span className="text-body-secondary small font-monospace" style={{ fontSize: '0.75rem' }}>
              {row.numero_cuenta || 'S/N'}
            </span>
          </div>
        </div>
      ),
    },
    {
      name: 'Nombre Agente',
      selector: (row) => `${row.nombre_agente || ''} ${row.sucursal_nombre || ''}`,
      sortable: true,
      grow: 1,
      cell: (row) => (
        <div className="py-1">
          <strong className="d-block small text-truncate" title={row.nombre_agente}>
            {row.nombre_agente}
          </strong>
          {row.sucursal_nombre && (
            <span className="text-muted small" style={{ fontSize: '0.72rem' }}>
              {row.sucursal_nombre}
            </span>
          )}
        </div>
      ),
    },
    {
      name: 'Saldo en Cuenta',
      selector: (row) => Number(row.saldo_cuenta_actual || 0),
      sortable: true,
      right: true,
      width: '135px',
      cell: (row) => {
        const saldo = Number(row.saldo_cuenta_actual || 0)
        return (
          <span className={`font-monospace small fw-bold ${saldo < 0 ? 'text-danger' : 'text-primary'}`}>
            {formatMoneySoles(saldo)}
          </span>
        )
      },
    },
    {
      name: 'Saldo en Efectivo',
      selector: (row) => Number(row.saldo_efectivo_actual || 0),
      sortable: true,
      right: true,
      width: '135px',
      cell: (row) => {
        const saldo = Number(row.saldo_efectivo_actual || 0)
        return (
          <span className={`font-monospace small fw-bold ${saldo < 0 ? 'text-danger' : 'text-success'}`}>
            {formatMoneySoles(saldo)}
          </span>
        )
      },
    },
  ], [])

  const conditionalRowStylesAgentes = useMemo(() => [
    {
      when: (row) => String(row.id_agente) === String(formulario.id_agente_destino),
      style: {
        backgroundColor: 'rgba(13, 110, 253, 0.12)',
        fontWeight: 'bold',
        borderLeft: '4px solid #0d6efd',
      },
    },
  ], [formulario.id_agente_destino])

  const agenteSelCuenta = agentesDestino.find(
    (item) => String(item.id_agente) === String(formulario.id_agente_destino)
  )

  // Columnas para la tabla de cuentas de asociado en Traslado a Cuenta Asociado
  const columnasCuentas = useMemo(() => [
    {
      name: 'Banco / Cuenta',
      selector: (row) => `${row.banco_abreviatura || row.banco_nombre || ''} ${row.numero_cuenta || ''}`,
      sortable: true,
      width: '180px',
      cell: (row) => (
        <div className="d-flex align-items-center py-1">
          <LogoEntidad
            tipo="banco"
            nombre={row.banco_abreviatura || row.banco_nombre || ''}
            src={row.banco_logo_url}
            size={26}
            shape="circle"
            className="me-2 flex-shrink-0"
          />
          <div className="text-truncate">
            <strong className="d-block text-truncate small">
              {row.banco_abreviatura || row.banco_nombre}
            </strong>
            <span className="text-body-secondary small font-monospace" style={{ fontSize: '0.75rem' }}>
              {row.numero_cuenta || 'S/N'}
            </span>
          </div>
        </div>
      ),
    },
    {
      name: 'Alias / Tipo',
      selector: (row) => `${row.alias_cuenta || ''} ${row.tipo_cuenta || ''}`,
      sortable: true,
      width: '130px',
      cell: (row) => (
        <div className="py-1">
          <strong className="d-block small text-truncate" title={row.alias_cuenta || 'Sin Alias'}>
            {row.alias_cuenta || 'Sin Alias'}
          </strong>
          <span className="text-muted small" style={{ fontSize: '0.72rem' }}>
            {row.tipo_cuenta || 'AHORROS'}
          </span>
        </div>
      ),
    },
    {
      name: 'Titular / Asignado',
      selector: (row) => row.empleado_asignado_nombre || '',
      sortable: true,
      grow: 1,
      cell: (row) => (
        <div className="py-1">
          <span className="small text-truncate d-block" title={row.empleado_asignado_nombre || 'Empresa General'}>
            {row.empleado_asignado_nombre || 'Empresa General'}
          </span>
        </div>
      ),
    },
    {
      name: 'Saldo Actual',
      selector: (row) => Number(row.saldo_actual || 0),
      sortable: true,
      right: true,
      width: '135px',
      cell: (row) => {
        const saldo = Number(row.saldo_actual || 0)
        return (
          <span className={`font-monospace small fw-bold ${saldo < 0 ? 'text-danger' : 'text-primary'}`}>
            {formatMoneySoles(saldo)}
          </span>
        )
      },
    },
  ], [])

  const conditionalRowStylesCuentas = useMemo(() => [
    {
      when: (row) => String(row.id_cuenta_empresa) === String(formulario.id_cuenta_destino),
      style: {
        backgroundColor: 'rgba(13, 110, 253, 0.12)',
        fontWeight: 'bold',
        borderLeft: '4px solid #0d6efd',
      },
    },
  ], [formulario.id_cuenta_destino])

  const cuentaSelAsociado = cuentasDestino.find(
    (item) => String(item.id_cuenta_empresa) === String(formulario.id_cuenta_destino)
  )

  return (
    <>
      <COffcanvas
        placement="end"
        visible={visible}
        onHide={() => setVisible(false)}
        style={{
          width: necesitaAnchoExtendido ? '48vw' : '33vw',
          minWidth: necesitaAnchoExtendido ? '620px' : '360px',
          maxWidth: '95vw',
          transition: 'width 0.25s ease-in-out',
        }}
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

            {/* Tabla de Selección de Agente para Traslado de Efectivo a Agente */}
            {esTrasladoAgente && (() => {
              const agenteSel = agentesDestino.find(
                (item) => String(item.id_agente) === String(formulario.id_agente_destino)
              )

              return (
                <CardGenerico className="mb-3 p-3 bg-light border border-warning shadow-sm">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <CFormLabel className="small mb-0 fw-bold text-dark">
                      Seleccione Agente Destino *
                    </CFormLabel>
                    <span className="badge bg-secondary text-white" style={{ fontSize: '0.72rem' }}>
                      {agentesDestino.length} Agente(s) activo(s)
                    </span>
                  </div>

                  {agenteSel ? (
                    <>
                      <CardGenerico className="p-2 px-3 mb-2 border border-warning-subtle border-start border-start-4 border-start-warning shadow-sm bg-body">
                        <div className="d-flex align-items-center justify-content-between">
                          <div className="d-flex align-items-center gap-2 text-truncate me-2">
                            <LogoEntidad
                              tipo="banco"
                              nombre={agenteSel.banco_abreviatura || agenteSel.banco_nombre || ''}
                              src={agenteSel.banco_logo_url}
                              size={28}
                              shape="circle"
                              className="flex-shrink-0"
                            />
                            <div className="text-truncate">
                              <div className="small fw-bold text-truncate">
                                Agente Seleccionado:{' '}
                                <span className="text-primary">{agenteSel.nombre_agente}</span>
                                {agenteSel.sucursal_nombre && (
                                  <span className="text-muted fw-normal ms-1">({agenteSel.sucursal_nombre})</span>
                                )}
                              </div>
                              <div className="text-body-secondary small font-monospace text-truncate" style={{ fontSize: '0.75rem' }}>
                                {agenteSel.banco_abreviatura || agenteSel.banco_nombre} • Saldo Efectivo:{' '}
                                <span className={`fw-bold ${Number(agenteSel.saldo_efectivo_actual || 0) < 0 ? 'text-danger' : 'text-success'}`}>
                                  {formatMoneySoles(agenteSel.saldo_efectivo_actual || 0)}
                                </span>
                                {' '}• Cta:{' '}
                                <span className="text-body">{formatMoneySoles(agenteSel.saldo_cuenta_actual || 0)}</span>
                              </div>
                            </div>
                          </div>
                          <CButton
                            size="sm"
                            color="warning"
                            variant="outline"
                            className="flex-shrink-0"
                            onClick={() =>
                              setFormulario((prev) => ({
                                ...prev,
                                id_agente_destino: '',
                                id_sucursal_destino: '',
                              }))
                            }
                            title="Deseleccionar agente y volver a ver la lista"
                          >
                            Cambiar
                          </CButton>
                        </div>
                      </CardGenerico>

                      {agenteSel.estado_turno !== 'ABIERTA' && (
                        <CAlert color="warning" className="mt-2 mb-0 py-2 px-3 small border border-warning">
                          <i className="bi bi-exclamation-triangle-fill me-1 text-warning"></i>
                          <strong>Advertencia:</strong> El agente seleccionado no cuenta con un turno abierto actualmente. El dinero se acreditará directamente a su saldo general de efectivo.
                        </CAlert>
                      )}

                      {agenteSel.estado_turno === 'ABIERTA' && (
                        <CAlert color="info" className="mt-2 mb-0 py-2 px-3 small border border-info">
                          <i className="bi bi-check-circle-fill me-1 text-info"></i>
                          <strong>Turno Abierto:</strong> Operado actualmente por <strong>{agenteSel.empleado_turno_nombre}</strong> en <strong>{agenteSel.sucursal_nombre}</strong>.
                        </CAlert>
                      )}
                    </>
                  ) : (
                    <>
                      <small className="text-muted d-block mb-2 fst-italic" style={{ fontSize: '0.78rem' }}>
                        <i className="bi bi-info-circle me-1"></i>
                        Haga <strong>doble clic</strong> sobre una fila para seleccionar el agente destino.
                      </small>

                      <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                        <DataTableGenerico
                          columns={columnasAgentes}
                          data={agentesDestino}
                          cargando={cargandoAgentes}
                          buscador={true}
                          pagination={false}
                          conditionalRowStyles={conditionalRowStylesAgentes}
                          onRowDoubleClicked={handleDobleClickAgente}
                          highlightOnHover
                          pointerOnHover
                          dense
                          noDataText="No hay agentes activos disponibles."
                        />
                      </div>
                    </>
                  )}
                </CardGenerico>
              )
            })()}

            {/* Tabla de Selección de Agente para Traslado a Cuenta Agente */}
            {esTrasladoCuentaAgente && (
              <CardGenerico className="mb-3 p-3 bg-light border border-primary-subtle shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <CFormLabel className="small mb-0 fw-bold text-primary">
                    Seleccione Agente Destino *
                  </CFormLabel>
                  <span className="badge bg-primary text-white" style={{ fontSize: '0.72rem' }}>
                    {agentesDestino.length} Agente(s) activo(s)
                  </span>
                </div>

                {agenteSelCuenta ? (
                  <CardGenerico className="p-2 px-3 mb-1 border border-primary-subtle border-start border-start-4 border-start-primary shadow-sm bg-body">
                    <div className="d-flex align-items-center justify-content-between">
                      <div className="d-flex align-items-center gap-2 text-truncate me-2">
                        <LogoEntidad
                          tipo="banco"
                          nombre={agenteSelCuenta.banco_abreviatura || agenteSelCuenta.banco_nombre || ''}
                          src={agenteSelCuenta.banco_logo_url}
                          size={28}
                          shape="circle"
                          className="flex-shrink-0"
                        />
                        <div className="text-truncate">
                          <div className="small fw-bold text-truncate">
                            Agente Seleccionado:{' '}
                            <span className="text-primary">{agenteSelCuenta.nombre_agente}</span>
                          </div>
                          <div className="text-body-secondary small font-monospace text-truncate" style={{ fontSize: '0.75rem' }}>
                            {agenteSelCuenta.banco_abreviatura || agenteSelCuenta.banco_nombre} • Cta:{' '}
                            <span className="text-body">{agenteSelCuenta.numero_cuenta || 'S/N'}</span> • Saldo Cta:{' '}
                            <span className={`fw-bold ${Number(agenteSelCuenta.saldo_cuenta_actual || 0) < 0 ? 'text-danger' : 'text-primary'}`}>
                              {formatMoneySoles(agenteSelCuenta.saldo_cuenta_actual || 0)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <CButton
                        size="sm"
                        color="primary"
                        variant="outline"
                        className="flex-shrink-0"
                        onClick={() =>
                          setFormulario((prev) => ({
                            ...prev,
                            id_agente_destino: '',
                            id_sucursal_destino: '',
                          }))
                        }
                        title="Deseleccionar agente y volver a ver la lista"
                      >
                        Cambiar
                      </CButton>
                    </div>
                  </CardGenerico>
                ) : (
                  <>
                    <small className="text-muted d-block mb-2 fst-italic" style={{ fontSize: '0.78rem' }}>
                      <i className="bi bi-info-circle me-1"></i>
                      Haga <strong>doble clic</strong> sobre una fila para seleccionar el agente destino.
                    </small>

                    <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                      <DataTableGenerico
                        columns={columnasAgentes}
                        data={agentesDestino}
                        cargando={cargandoAgentes}
                        buscador={true}
                        pagination={false}
                        conditionalRowStyles={conditionalRowStylesAgentes}
                        onRowDoubleClicked={handleDobleClickAgente}
                        highlightOnHover
                        pointerOnHover
                        dense
                        noDataText="No hay agentes activos disponibles."
                      />
                    </div>
                  </>
                )}
              </CardGenerico>
            )}

            {/* Tabla de Selección de Cuenta Asociado para Traslado a Cuenta Asociado */}
            {esTrasladoCuentaAsociado && (
              <CardGenerico className="mb-3 p-3 bg-light border border-primary-subtle shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <CFormLabel className="small mb-0 fw-bold text-primary">
                    Seleccione Cuenta Corporativa Destino (Soles) *
                  </CFormLabel>
                  <span className="badge bg-primary text-white" style={{ fontSize: '0.72rem' }}>
                    {cuentasDestino.length} Cuenta(s) activa(s)
                  </span>
                </div>

                {cuentaSelAsociado ? (
                  <CardGenerico className="p-2 px-3 mb-1 border border-primary-subtle border-start border-start-4 border-start-primary shadow-sm bg-body">
                    <div className="d-flex align-items-center justify-content-between">
                      <div className="d-flex align-items-center gap-2 text-truncate me-2">
                        <LogoEntidad
                          tipo="banco"
                          nombre={cuentaSelAsociado.banco_abreviatura || cuentaSelAsociado.banco_nombre || ''}
                          src={cuentaSelAsociado.banco_logo_url}
                          size={28}
                          shape="circle"
                          className="flex-shrink-0"
                        />
                        <div className="text-truncate">
                          <div className="small fw-bold text-truncate">
                            Cuenta Seleccionada:{' '}
                            <span className="text-primary">
                              {cuentaSelAsociado.banco_abreviatura || cuentaSelAsociado.banco_nombre}
                            </span>{' '}
                            • <span className="font-monospace text-body">{cuentaSelAsociado.numero_cuenta}</span>
                          </div>
                          <div className="text-body-secondary small font-monospace text-truncate" style={{ fontSize: '0.75rem' }}>
                            Alias: <strong className="text-body">{cuentaSelAsociado.alias_cuenta || 'Sin Alias'}</strong> • Titular:{' '}
                            <strong className="text-body">{cuentaSelAsociado.empleado_asignado_nombre || 'Empresa General'}</strong> • Saldo:{' '}
                            <span className={`fw-bold ${Number(cuentaSelAsociado.saldo_actual || 0) < 0 ? 'text-danger' : 'text-primary'}`}>
                              {formatMoneySoles(cuentaSelAsociado.saldo_actual || 0)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <CButton
                        size="sm"
                        color="primary"
                        variant="outline"
                        className="flex-shrink-0"
                        onClick={() =>
                          setFormulario((prev) => ({
                            ...prev,
                            id_cuenta_destino: '',
                          }))
                        }
                        title="Deseleccionar cuenta y volver a ver la lista"
                      >
                        Cambiar
                      </CButton>
                    </div>
                  </CardGenerico>
                ) : (
                  <>
                    <small className="text-muted d-block mb-2 fst-italic" style={{ fontSize: '0.78rem' }}>
                      <i className="bi bi-info-circle me-1"></i>
                      Haga <strong>doble clic</strong> sobre una fila para seleccionar la cuenta asociada destino.
                    </small>

                    <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                      <DataTableGenerico
                        columns={columnasCuentas}
                        data={cuentasDestino}
                        cargando={cargandoCuentas}
                        buscador={true}
                        pagination={false}
                        conditionalRowStyles={conditionalRowStylesCuentas}
                        onRowDoubleClicked={handleDobleClickCuenta}
                        highlightOnHover
                        pointerOnHover
                        dense
                        noDataText="No hay cuentas en Soles activas disponibles."
                      />
                    </div>
                  </>
                )}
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

            {/* Campo Nro. de Operación: Visible en Traslados a Cuenta Agente o Cuenta Asociado */}
            {esCualquierTrasladoCuenta && (
              <div className="mb-3">
                <CFormLabel className="small mb-1 fw-semibold">
                  Nro. de Operación (Opcional)
                </CFormLabel>
                <CFormInput
                  type="text"
                  name="nro_operacion"
                  value={formulario.nro_operacion}
                  onChange={handleInputChange}
                  placeholder="Ej. Nro. de operación o transferencia bancaria"
                />
                <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                  Opcional. Ingrese el número de operación bancaria si cuenta con él.
                </small>
              </div>
            )}

            {/* Campo Responsable: Oculto en Traslado a Cuentas (se asigna 'Sistema') */}
            {!esCualquierTrasladoCuenta && (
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
            )}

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
                  esTrasladoCuentaAsociado
                    ? 'Detalles u observaciones del traslado a la cuenta del asociado...'
                    : esTrasladoCuentaAgente
                      ? 'Detalles u observaciones del traslado a la cuenta del agente...'
                      : esTrasladoAgente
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
                    : esCualquierTrasladoCuenta
                      ? 'primary'
                      : esTrasladoSucursal || esTrasladoAgente
                        ? 'warning'
                        : 'danger'
                }
                className={`${esCualquierTrasladoCuenta ? 'text-white' : esTrasladoSucursal || esTrasladoAgente ? 'text-dark' : 'text-white'} py-2 fw-bold`}
                onClick={handleRegistrar}
                disabled={guardando}
              >
                {guardando ? (
                  <>
                    <CSpinner size="sm" className="me-2" />
                    Procesando...
                  </>
                ) : esTrasladoCuentaAsociado ? (
                  'Registrar Traslado a Cuenta Asociado'
                ) : esTrasladoCuentaAgente ? (
                  'Registrar Traslado a Cuenta Agente'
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

      {/* Modal de Confirmación Previo al Traslado a Cuenta Agente */}
      <CModal
        visible={modalConfirmacionVisible}
        onClose={() => setModalConfirmacionVisible(false)}
        alignment="center"
        backdrop="static"
      >
        <CModalHeader closeButton>
          <CModalTitle className="fs-5 fw-bold">Confirmar Traslado a Cuenta de Agente</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="text-muted small mb-3">
            Por favor verifique los datos del traslado antes de registrar la operación. Se descontará el efectivo de su caja y se acreditará directamente a la cuenta del agente.
          </p>
          <CardGenerico className="border rounded p-3 bg-light">
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Agente Destino:</span>
              <strong className="text-end small">
                {agenteSelCuenta?.nombre_agente || 'N/A'}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Banco / Cuenta:</span>
              <span className="text-end small font-monospace">
                {agenteSelCuenta?.banco_abreviatura || agenteSelCuenta?.banco_nombre} • {agenteSelCuenta?.numero_cuenta || 'S/N'}
              </span>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Monto a Trasladar:</span>
              <strong className="text-danger fs-6">
                - {formatMoneySoles(formulario.monto)}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Saldo Actual en Cuenta:</span>
              <span className="text-end small font-monospace">
                {formatMoneySoles(agenteSelCuenta?.saldo_cuenta_actual || 0)}
              </span>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Nuevo Saldo Proyectado:</span>
              <strong className="text-primary fs-6">
                {formatMoneySoles(
                  Number(agenteSelCuenta?.saldo_cuenta_actual || 0) +
                    Number(formulario.monto || 0)
                )}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Nro. de Operación:</span>
              <span className="text-end small font-monospace">
                {formulario.nro_operacion?.trim() || '(No especificado)'}
              </span>
            </div>
            <div className="d-flex justify-content-between">
              <span className="text-muted small">Responsable:</span>
              <CBadge color="info">Sistema</CBadge>
            </div>
          </CardGenerico>
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            variant="outline"
            onClick={() => setModalConfirmacionVisible(false)}
            disabled={guardando}
          >
            Cancelar / Corregir
          </CButton>
          <CButton
            color="primary"
            onClick={ejecutarGuardadoCuentaAgente}
            disabled={guardando}
          >
            {guardando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Procesando Traslado...
              </>
            ) : (
              'Confirmar Traslado'
            )}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* Modal de Confirmación Previo al Traslado a Cuenta Asociado */}
      <CModal
        visible={modalConfirmacionCuentaVisible}
        onClose={() => setModalConfirmacionCuentaVisible(false)}
        alignment="center"
        backdrop="static"
      >
        <CModalHeader closeButton>
          <CModalTitle className="fs-5 fw-bold">Confirmar Traslado a Cuenta de Asociado</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <p className="text-muted small mb-3">
            Por favor verifique los datos del traslado antes de registrar la operación. Se descontará el efectivo de su caja y se acreditará directamente a la cuenta corporativa del asociado.
          </p>
          <CardGenerico className="border rounded p-3 bg-light">
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Banco / Cuenta:</span>
              <span className="text-end small font-monospace">
                {cuentaSelAsociado?.banco_abreviatura || cuentaSelAsociado?.banco_nombre} • {cuentaSelAsociado?.numero_cuenta || 'S/N'}
              </span>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Alias / Tipo:</span>
              <span className="text-end small">
                {cuentaSelAsociado?.alias_cuenta || 'Sin Alias'} ({cuentaSelAsociado?.tipo_cuenta || 'AHORROS'})
              </span>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Titular / Asignado:</span>
              <strong className="text-end small">
                {cuentaSelAsociado?.empleado_asignado_nombre || 'Empresa General'}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Monto a Trasladar:</span>
              <strong className="text-danger fs-6">
                - {formatMoneySoles(formulario.monto)}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Saldo Actual en Cuenta:</span>
              <span className="text-end small font-monospace">
                {formatMoneySoles(cuentaSelAsociado?.saldo_actual || 0)}
              </span>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Nuevo Saldo Proyectado:</span>
              <strong className="text-primary fs-6">
                {formatMoneySoles(
                  Number(cuentaSelAsociado?.saldo_actual || 0) +
                    Number(formulario.monto || 0)
                )}
              </strong>
            </div>
            <div className="d-flex justify-content-between mb-2 pb-2 border-bottom">
              <span className="text-muted small">Nro. de Operación:</span>
              <span className="text-end small font-monospace">
                {formulario.nro_operacion?.trim() || '(No especificado)'}
              </span>
            </div>
            <div className="d-flex justify-content-between">
              <span className="text-muted small">Responsable:</span>
              <CBadge color="info">Sistema</CBadge>
            </div>
          </CardGenerico>
        </CModalBody>
        <CModalFooter>
          <CButton
            color="secondary"
            variant="outline"
            onClick={() => setModalConfirmacionCuentaVisible(false)}
            disabled={guardando}
          >
            Cancelar / Corregir
          </CButton>
          <CButton
            color="primary"
            onClick={ejecutarGuardadoCuentaEmpresa}
            disabled={guardando}
          >
            {guardando ? (
              <>
                <CSpinner size="sm" className="me-2" />
                Procesando Traslado...
              </>
            ) : (
              'Confirmar Traslado'
            )}
          </CButton>
        </CModalFooter>
      </CModal>
    </>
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
