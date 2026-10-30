import React, { useState, useEffect, useCallback, useMemo } from 'react'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import CIcon from '@coreui/icons-react'
import {
  cilPlus,
  cilPencil,
  cilBan,
  cilCheck,
  cilList,
  cilTrash,
  cilDescription,
  cilBuilding,
  cilLockLocked,
} from '@coreui/icons'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CBadge,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormLabel,
  CFormSwitch,
  CFormSelect,
  CAlert,
} from '@coreui/react'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { useSession } from '../../hooks/useSession'
import { comprobantesService } from '../../services/comprobantesService'
import { branchService } from '../../services/branchService'
import { toUpperCaseText } from '../../utils/validaciones'

const CODIGOS_SUNAT_CATALOGO = [
  { codigo: '01', label: '01 — Factura', esFiscal: true, color: 'primary' },
  { codigo: '03', label: '03 — Boleta de Venta', esFiscal: true, color: 'info' },
  { codigo: '07', label: '07 — Nota de Crédito', esFiscal: true, color: 'warning' },
  { codigo: '08', label: '08 — Nota de Débito', esFiscal: true, color: 'danger' },
  {
    codigo: '00',
    label: '00 — Ticket / Nota Interna (No Fiscal)',
    esFiscal: false,
    color: 'secondary',
  },
]

const obtenerInfoCodigoSunat = (codigo, nombre = '') => {
  const clean = String(codigo || '').trim()
  const encontrado = CODIGOS_SUNAT_CATALOGO.find((item) => item.codigo === clean && clean !== '00')
  if (encontrado) return encontrado

  if (clean === '00' && nombre) {
    const upper = nombre.toUpperCase()
    if (upper.includes('FACTURA')) return CODIGOS_SUNAT_CATALOGO[0]
    if (upper.includes('BOLETA')) return CODIGOS_SUNAT_CATALOGO[1]
    if (upper.includes('CREDITO') || upper.includes('CRÉDITO')) return CODIGOS_SUNAT_CATALOGO[2]
    if (upper.includes('DEBITO') || upper.includes('DÉBITO')) return CODIGOS_SUNAT_CATALOGO[3]
  }

  return CODIGOS_SUNAT_CATALOGO[4]
}

const ComprobantesAdmin = () => {
  const { token, id_empresa, nombre_empresa, rol } = useSession()
  const esAdmin = rol === 'ADMIN'

  // 1. Estados principales
  const [tipos, setTipos] = useState([])
  const [loadingTipos, setLoadingTipos] = useState(true)
  const [selectedTipoId, setSelectedTipoId] = useState(null)

  // Derivar el objeto del tipo seleccionado a partir de la lista cargada
  const tipoSeleccionado = useMemo(() => {
    if (!selectedTipoId) return null
    return tipos.find((t) => t.id_tipo_comprobante === selectedTipoId) || null
  }, [tipos, selectedTipoId])

  // Series del tipo seleccionado
  const [series, setSeries] = useState([])
  const [loadingSeries, setLoadingSeries] = useState(false)

  // Sucursales de la empresa activa
  const [sucursales, setSucursales] = useState([])

  // Alertas
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // 2. Modales para Tipo de Comprobante
  const [modalTipoVisible, setModalTipoVisible] = useState(false)
  const [formTipo, setFormTipo] = useState({
    id_tipo_comprobante: null,
    id_empresa: id_empresa || '',
    codigo_sunat: '00',
    nombre: '',
    es_fiscal: false,
    genera_correlativo: true,
    activo: true,
    total_emitidos: 0,
  })

  // Modal para Desactivar / Activar Tipo
  const [modalEstadoVisible, setModalEstadoVisible] = useState(false)
  const [tipoParaEstado, setTipoParaEstado] = useState(null)

  // 3. Modales para Serie y Numeración
  const [modalSerieVisible, setModalSerieVisible] = useState(false)
  const [formSerie, setFormSerie] = useState({
    id_numeracion: null,
    id_sucursal: '',
    serie: '',
    correlativo_actual: 0,
    correlativo_actual_original: 0,
    es_contingencia: false,
    activo: true,
    total_emitidos: 0,
    max_correlativo_emitido: 0,
  })

  // Modal para Eliminar Serie
  const [modalEliminarSerieVisible, setModalEliminarSerieVisible] = useState(false)
  const [serieParaEliminar, setSerieParaEliminar] = useState(null)

  // Cargar sucursales de la empresa de la sesión (RN-LOG-02)
  const cargarSucursales = useCallback(async () => {
    if (!token) return
    try {
      const data = await branchService.listarSucursales(token)
      setSucursales(data || [])
    } catch (err) {
      console.error('Error al cargar sucursales:', err)
    }
  }, [token])

  useEffect(() => {
    cargarSucursales()
  }, [cargarSucursales])

  // Cargar catálogo de tipos de comprobante
  const cargarTipos = useCallback(async () => {
    if (!token) return
    try {
      setLoadingTipos(true)
      setError('')
      const data = await comprobantesService.listarTiposComprobante(token, id_empresa)
      setTipos(data || [])
    } catch (err) {
      setError(err.message || 'Error al cargar los tipos de comprobante.')
    } finally {
      setLoadingTipos(false)
    }
  }, [token, id_empresa])

  useEffect(() => {
    cargarTipos()
  }, [cargarTipos])

  // Cargar series del tipo seleccionado
  const cargarSeries = useCallback(
    async (idTipo) => {
      if (!idTipo || !token) {
        setSeries([])
        return
      }
      try {
        setLoadingSeries(true)
        const data = await comprobantesService.listarNumeraciones(token, idTipo)
        setSeries(data || [])
      } catch (err) {
        setError(err.message || 'Error al cargar las series del comprobante.')
      } finally {
        setLoadingSeries(false)
      }
    },
    [token],
  )

  useEffect(() => {
    if (selectedTipoId) {
      cargarSeries(selectedTipoId)
    } else {
      setSeries([])
    }
  }, [selectedTipoId, cargarSeries])

  // ==========================================
  // HANDLERS: TIPOS DE COMPROBANTE
  // ==========================================
  const handleNuevoTipo = () => {
    if (!esAdmin) return
    setFormTipo({
      id_tipo_comprobante: null,
      id_empresa: id_empresa || '',
      codigo_sunat: '03',
      nombre: '',
      es_fiscal: true,
      genera_correlativo: true,
      activo: true,
      total_emitidos: 0,
    })
    setError('')
    setSuccess('')
    setModalTipoVisible(true)
  }

  const handleEditarTipo = (tipo) => {
    if (!esAdmin) return
    const infoSunat = obtenerInfoCodigoSunat(tipo.codigo_sunat, tipo.nombre)
    setFormTipo({
      id_tipo_comprobante: tipo.id_tipo_comprobante,
      id_empresa: tipo.id_empresa || id_empresa || '',
      codigo_sunat: tipo.codigo_sunat || infoSunat.codigo || '00',
      nombre: tipo.nombre || '',
      es_fiscal: Boolean(tipo.es_fiscal),
      genera_correlativo: Boolean(tipo.genera_correlativo),
      activo: tipo.activo !== false,
      total_emitidos: Number(tipo.total_emitidos || 0),
    })
    setError('')
    setSuccess('')
    setModalTipoVisible(true)
  }

  const handleChangeCodigoSunat = (nuevoCodigo) => {
    const esFiscal = ['01', '03', '07', '08'].includes(nuevoCodigo)
    setFormTipo((prev) => ({
      ...prev,
      codigo_sunat: nuevoCodigo,
      es_fiscal: esFiscal,
      genera_correlativo: esFiscal ? true : prev.genera_correlativo,
    }))
  }

  const handleGuardarTipo = async (e) => {
    e.preventDefault()
    if (!esAdmin) return

    const trimmedNombre = (formTipo.nombre || '').trim()
    if (!trimmedNombre) {
      setError('El nombre del tipo de comprobante es obligatorio.')
      return
    }

    if (!id_empresa) {
      setError('No se identificó la empresa activa de su sesión.')
      return
    }

    try {
      setError('')
      setSuccess('')
      await comprobantesService.guardarTipoComprobante(token, {
        ...formTipo,
        id_empresa: id_empresa,
        nombre: trimmedNombre,
      })

      setSuccess(
        formTipo.id_tipo_comprobante
          ? 'Tipo de comprobante actualizado con éxito.'
          : 'Tipo de comprobante creado con éxito.',
      )
      setModalTipoVisible(false)
      cargarTipos()
    } catch (err) {
      setError(err.message || 'Error al guardar el tipo de comprobante.')
    }
  }

  const handleEstadoClick = (tipo) => {
    if (!esAdmin) return
    setTipoParaEstado(tipo)
    setModalEstadoVisible(true)
  }

  const handleConfirmarEstado = async () => {
    if (!tipoParaEstado || !esAdmin) return
    try {
      setError('')
      setSuccess('')
      const nuevoEstado = !tipoParaEstado.activo
      await comprobantesService.cambiarEstadoTipoComprobante(
        token,
        tipoParaEstado.id_tipo_comprobante,
        nuevoEstado,
      )
      setSuccess(
        nuevoEstado
          ? 'Tipo de comprobante reactivado con éxito.'
          : 'Tipo de comprobante desactivado con éxito.',
      )
      setModalEstadoVisible(false)
      cargarTipos()
    } catch (err) {
      setError(err.message || 'Error al cambiar estado.')
      setModalEstadoVisible(false)
    }
  }

  // ==========================================
  // HANDLERS: SERIES Y NUMERACIÓN
  // ==========================================
  const handleNuevaSerie = () => {
    if (!esAdmin) return
    if (!tipoSeleccionado) {
      setError('Primero seleccione un tipo de comprobante arriba.')
      return
    }
    setFormSerie({
      id_numeracion: null,
      id_sucursal: sucursales.length > 0 ? String(sucursales[0].id_sucursal) : '',
      serie: '',
      correlativo_actual: 0,
      correlativo_actual_original: 0,
      es_contingencia: false,
      activo: true,
      total_emitidos: 0,
      max_correlativo_emitido: 0,
    })
    setError('')
    setSuccess('')
    setModalSerieVisible(true)
  }

  const handleEditarSerie = (item) => {
    if (!esAdmin) return
    setFormSerie({
      id_numeracion: item.id_numeracion,
      id_sucursal: String(item.id_sucursal),
      serie: item.serie || '',
      correlativo_actual: Number(item.correlativo_actual || 0),
      correlativo_actual_original: Number(item.correlativo_actual || 0),
      es_contingencia: Boolean(item.es_contingencia),
      activo: item.activo !== false,
      total_emitidos: Number(item.total_emitidos || 0),
      max_correlativo_emitido: Number(item.max_correlativo_emitido || 0),
    })
    setError('')
    setSuccess('')
    setModalSerieVisible(true)
  }

  const serieTieneEmitidos = Boolean(
    formSerie.id_numeracion && Number(formSerie.total_emitidos) > 0,
  )
  const minCorrelativoSerie = serieTieneEmitidos
    ? Math.max(
        Number(formSerie.correlativo_actual_original || 0),
        Number(formSerie.max_correlativo_emitido || 0),
      )
    : 0

  const handleGuardarSerie = async (e) => {
    e.preventDefault()
    if (!esAdmin) return

    const trimmedSerie = (formSerie.serie || '').trim().toUpperCase()
    const correlativoNum = Number(formSerie.correlativo_actual || 0)

    if (!formSerie.id_sucursal) {
      setError('Debe seleccionar una sucursal.')
      return
    }
    if (!trimmedSerie || trimmedSerie.length < 1 || trimmedSerie.length > 4) {
      setError(
        'La serie es obligatoria y debe tener entre 1 y 4 caracteres alfanuméricos (Ej: F001, B001, T001, 0001).',
      )
      return
    }
    if (correlativoNum < 0) {
      setError('El correlativo actual no puede ser menor a cero.')
      return
    }
    if (serieTieneEmitidos && correlativoNum < minCorrelativoSerie) {
      setError(
        `El correlativo de la serie ${trimmedSerie} no puede retroceder (mínimo permitido: ${minCorrelativoSerie}) porque ya cuenta con comprobantes emitidos (RN-FAC-17).`,
      )
      return
    }

    try {
      setError('')
      setSuccess('')
      await comprobantesService.guardarNumeracion(token, {
        id_numeracion: formSerie.id_numeracion,
        id_empresa: tipoSeleccionado.id_empresa || id_empresa,
        id_sucursal: formSerie.id_sucursal,
        id_tipo_comprobante: tipoSeleccionado.id_tipo_comprobante,
        serie: trimmedSerie,
        correlativo_actual: correlativoNum,
        es_contingencia: Boolean(formSerie.es_contingencia),
        activo: formSerie.activo !== false,
      })

      setSuccess(
        formSerie.id_numeracion
          ? 'Serie y correlativo actualizados con éxito.'
          : 'Serie y correlativo creados con éxito.',
      )
      setModalSerieVisible(false)
      cargarSeries(selectedTipoId)
      cargarTipos()
    } catch (err) {
      setError(err.message || 'Error al guardar la serie.')
    }
  }

  const handleEliminarSerieClick = (item) => {
    if (!esAdmin) return
    if (Number(item.total_emitidos) > 0) {
      setError(
        `No se puede eliminar la serie ${item.serie} porque ya cuenta con ${item.total_emitidos} comprobantes emitidos (RN-FAC-17).`,
      )
      return
    }
    setSerieParaEliminar(item)
    setModalEliminarSerieVisible(true)
  }

  const handleConfirmarEliminarSerie = async () => {
    if (!serieParaEliminar || !esAdmin) return
    try {
      setError('')
      setSuccess('')
      await comprobantesService.eliminarNumeracion(token, serieParaEliminar.id_numeracion)
      setSuccess('Serie eliminada con éxito.')
      setModalEliminarSerieVisible(false)
      cargarSeries(selectedTipoId)
      cargarTipos()
    } catch (err) {
      setError(err.message || 'Error al eliminar la serie.')
      setModalEliminarSerieVisible(false)
    }
  }

  // Estilo condicional para resaltar la fila seleccionada
  const conditionalRowStyles = [
    {
      when: (row) => selectedTipoId && row.id_tipo_comprobante === selectedTipoId,
      style: {
        backgroundColor: 'var(--cui-primary-bg-subtle, #cfe2ff)',
        fontWeight: 'bold',
      },
    },
  ]

  // Acciones por fila de Tipos según rol (RN-FAC-17)
  const accionesTipos = useMemo(() => {
    const base = [
      {
        id: 'series',
        icono: cilList,
        color: 'primary',
        title: 'Ver y Gestionar Series',
        onClick: (data) => setSelectedTipoId(data.id_tipo_comprobante),
      },
    ]
    if (esAdmin) {
      base.push(
        {
          id: 'editar',
          icono: cilPencil,
          color: 'info',
          title: 'Editar Tipo',
          onClick: (data) => handleEditarTipo(data),
        },
        {
          id: 'desactivar',
          icono: (data) => (data.activo ? cilBan : cilCheck),
          color: (data) => (data.activo ? 'danger' : 'success'),
          title: (data) => (data.activo ? 'Desactivar' : 'Reactivar'),
          onClick: (data) => handleEstadoClick(data),
        },
      )
    }
    return base
  }, [esAdmin])

  // Acciones por fila de Series según rol (RN-FAC-17)
  const accionesSeries = useMemo(() => {
    if (!esAdmin) return []
    return [
      {
        id: 'editar_serie',
        icono: cilPencil,
        color: 'info',
        title: 'Editar Serie / Correlativo',
        onClick: (data) => handleEditarSerie(data),
      },
      {
        id: 'eliminar_serie',
        icono: cilTrash,
        color: 'danger',
        title: (data) =>
          Number(data.total_emitidos) > 0
            ? 'No se puede eliminar (tiene comprobantes emitidos)'
            : 'Eliminar Serie',
        disabled: (data) => Number(data.total_emitidos) > 0,
        onClick: (data) => handleEliminarSerieClick(data),
      },
    ]
  }, [esAdmin])

  const tipoTieneEmitidos = Boolean(
    formTipo.id_tipo_comprobante && Number(formTipo.total_emitidos) > 0,
  )

  return (
    <CRow>
      {/* 1. SECCIÓN SUPERIOR: CATÁLOGO DE TIPOS DE COMPROBANTE */}
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="d-flex align-items-center gap-2">
              <CIcon icon={cilDescription} size="lg" className="text-primary" />
              <strong>Catálogo de Tipos de Comprobante</strong>
              {nombre_empresa && (
                <CBadge color="secondary" className="d-inline-flex align-items-center gap-1 ms-1">
                  <CIcon icon={cilBuilding} size="sm" />
                  {nombre_empresa}
                </CBadge>
              )}
            </div>

            <div className="d-flex align-items-center gap-2">
              {!esAdmin ? (
                <CBadge color="warning" className="d-inline-flex align-items-center gap-1">
                  <CIcon icon={cilLockLocked} size="sm" />
                  Modo solo lectura (Solo ADMIN edita)
                </CBadge>
              ) : (
                <CButton color="primary" size="sm" onClick={handleNuevoTipo}>
                  <CIcon icon={cilPlus} className="me-2" />
                  Nuevo Tipo
                </CButton>
              )}
            </div>
          </CCardHeader>

          <CCardBody>
            {error && (
              <AutoDismissAlert color="danger" dismissible onClose={() => setError('')}>
                {error}
              </AutoDismissAlert>
            )}
            {success && (
              <AutoDismissAlert color="success" dismissible onClose={() => setSuccess('')}>
                {success}
              </AutoDismissAlert>
            )}

            <p className="text-body-secondary small mb-3">
              Seleccione un tipo de comprobante en la tabla para gestionar sus series y numeraciones
              por sucursal en el panel inferior.
            </p>

            <DataTableGenerico
              columns={[
                {
                  name: 'Nombre / Tipo',
                  selector: (row) => row.nombre,
                  sortable: true,
                  cell: (row) => (
                    <div className="d-flex flex-column">
                      <strong className="text-primary">{row.nombre}</strong>
                      <small className="text-body-secondary">ID: #{row.id_tipo_comprobante}</small>
                    </div>
                  ),
                },
                {
                  name: 'Código / Naturaleza',
                  selector: (row) => row.codigo_sunat || '00',
                  sortable: true,
                  center: true,
                  cell: (row) => {
                    const info = obtenerInfoCodigoSunat(row.codigo_sunat, row.nombre)
                    return (
                      <CBadge color={info.color} className="font-monospace">
                        {info.label}
                      </CBadge>
                    )
                  },
                },
                {
                  name: 'Ámbito Fiscal',
                  selector: (row) => row.es_fiscal,
                  sortable: true,
                  center: true,
                  cell: (row) => (
                    <CBadge color={row.es_fiscal ? 'info' : 'secondary'}>
                      {row.es_fiscal ? 'SUNAT / Fiscal' : 'Interno'}
                    </CBadge>
                  ),
                },
                {
                  name: 'Auto-Correlativo',
                  selector: (row) => row.genera_correlativo,
                  sortable: true,
                  center: true,
                  cell: (row) => (
                    <CBadge color={row.genera_correlativo ? 'success' : 'secondary'}>
                      {row.genera_correlativo ? 'Sí' : 'No'}
                    </CBadge>
                  ),
                },
                {
                  name: 'Series Config.',
                  selector: (row) => row.total_series || 0,
                  sortable: true,
                  center: true,
                  cell: (row) => (
                    <CBadge color={Number(row.total_series) > 0 ? 'primary' : 'warning'}>
                      {row.total_series || 0} {Number(row.total_series) === 1 ? 'serie' : 'series'}
                    </CBadge>
                  ),
                },
                {
                  name: 'Emitidos',
                  selector: (row) => row.total_emitidos || 0,
                  sortable: true,
                  center: true,
                  cell: (row) => (
                    <span className="badge bg-body-tertiary text-body border font-monospace">
                      {row.total_emitidos || 0}
                    </span>
                  ),
                },
                {
                  name: 'Estado',
                  selector: (row) => row.activo,
                  sortable: true,
                  center: true,
                  cell: (row) => (
                    <CBadge color={row.activo ? 'success' : 'danger'}>
                      {row.activo ? 'Activo' : 'Inactivo'}
                    </CBadge>
                  ),
                },
              ]}
              data={tipos}
              cargando={loadingTipos}
              buscador={true}
              exportar={true}
              nombreExportacion="catalogo_tipos_comprobante"
              mostrarNumeracion={true}
              pointerOnHover={true}
              highlightOnHover={true}
              conditionalRowStyles={conditionalRowStyles}
              onRowClicked={(row) => setSelectedTipoId(row.id_tipo_comprobante)}
              accionesFila={accionesTipos}
              paginationPerPage={10}
              noDataText="No se encontraron tipos de comprobante."
            />
          </CCardBody>
        </CCard>
      </CCol>

      {/* 2. SECCIÓN INFERIOR: MAESTRO-DETALLE DE SERIES Y CORRELATIVOS */}
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <strong>Series y Numeración por Sucursal</strong>
              {tipoSeleccionado && (
                <span className="ms-2 badge bg-primary">{tipoSeleccionado.nombre}</span>
              )}
            </div>

            {tipoSeleccionado && esAdmin && (
              <CButton color="success" size="sm" onClick={handleNuevaSerie}>
                <CIcon icon={cilPlus} className="me-2" />
                Nueva Serie
              </CButton>
            )}
          </CCardHeader>

          <CCardBody>
            {!tipoSeleccionado ? (
              <CAlert color="info" className="d-flex align-items-center mb-0">
                <CIcon icon={cilList} className="flex-shrink-0 me-2" size="xl" />
                <div>
                  <strong>No hay tipo de comprobante seleccionado.</strong>
                  <div className="small">
                    Haga clic sobre una fila del catálogo superior o presione el botón de la lista
                    de acciones para desplegar y configurar sus series y correlativos.
                  </div>
                </div>
              </CAlert>
            ) : (
              <>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h6 className="mb-0 text-primary">
                      Configuración de Series: {tipoSeleccionado.nombre}
                    </h6>
                    <small className="text-body-secondary">
                      Cada sucursal puede emitir comprobantes con series automáticas (ej: F001,
                      B001, T001) o series físicas de contingencia (ej: 0001).
                    </small>
                  </div>
                </div>

                <DataTableGenerico
                  columns={[
                    {
                      name: 'Sucursal',
                      selector: (row) => row.sucursal_nombre,
                      sortable: true,
                      cell: (row) => (
                        <div>
                          <strong>{row.sucursal_nombre}</strong>
                          {row.sucursal_codigo && (
                            <span className="text-body-secondary ms-1">
                              ({row.sucursal_codigo})
                            </span>
                          )}
                        </div>
                      ),
                    },
                    {
                      name: 'Serie',
                      selector: (row) => row.serie,
                      sortable: true,
                      center: true,
                      cell: (row) => (
                        <span className="badge bg-secondary font-monospace fs-6 px-3 py-1">
                          {row.serie}
                        </span>
                      ),
                    },
                    {
                      name: 'Modalidad',
                      selector: (row) => Boolean(row.es_contingencia),
                      sortable: true,
                      center: true,
                      cell: (row) => (
                        <CBadge color={row.es_contingencia ? 'warning' : 'info'}>
                          {row.es_contingencia ? 'Contingencia Física' : 'Automática'}
                        </CBadge>
                      ),
                    },
                    {
                      name: 'Correlativo Actual',
                      selector: (row) => row.correlativo_actual,
                      sortable: true,
                      center: true,
                      cell: (row) => (
                        <span className="badge bg-body-tertiary text-body border font-monospace fs-6 px-3 py-1">
                          {String(row.correlativo_actual || 0).padStart(8, '0')}
                        </span>
                      ),
                    },
                    {
                      name: 'Emitidos',
                      selector: (row) => row.total_emitidos || 0,
                      sortable: true,
                      center: true,
                      cell: (row) => (
                        <CBadge color={Number(row.total_emitidos) > 0 ? 'primary' : 'secondary'}>
                          {row.total_emitidos || 0}
                        </CBadge>
                      ),
                    },
                    {
                      name: 'Estado',
                      selector: (row) => row.activo !== false,
                      sortable: true,
                      center: true,
                      cell: (row) => (
                        <CBadge color={row.activo !== false ? 'success' : 'danger'}>
                          {row.activo !== false ? 'Activa' : 'Inactiva'}
                        </CBadge>
                      ),
                    },
                    {
                      name: 'Última Emisión / Cambio',
                      selector: (row) => row.updated_at,
                      sortable: true,
                      cell: (row) => (
                        <small className="text-body-secondary">
                          {row.updated_at ? new Date(row.updated_at).toLocaleString() : '-'}
                        </small>
                      ),
                    },
                  ]}
                  data={series}
                  cargando={loadingSeries}
                  buscador={true}
                  exportar={true}
                  nombreExportacion={`series_${tipoSeleccionado.nombre.toLowerCase().replace(/\s+/g, '_')}`}
                  mostrarNumeracion={true}
                  accionesFila={accionesSeries}
                  paginationPerPage={10}
                  noDataText={`No se han registrado series para '${tipoSeleccionado.nombre}'. Presione 'Nueva Serie' para agregar una.`}
                />
              </>
            )}
          </CCardBody>
        </CCard>
      </CCol>

      {/* ==================================================== */}
      {/* MODAL: FORMULARIO TIPO DE COMPROBANTE               */}
      {/* ==================================================== */}
      <CModal
        visible={modalTipoVisible}
        onClose={() => setModalTipoVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>
            {formTipo.id_tipo_comprobante
              ? 'Editar Tipo de Comprobante'
              : 'Nuevo Tipo de Comprobante'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGuardarTipo}>
          <CModalBody>
            {tipoTieneEmitidos && (
              <CAlert color="warning" className="small py-2">
                <CIcon icon={cilLockLocked} className="me-1" />
                Este tipo ya cuenta con <strong>{formTipo.total_emitidos}</strong> comprobantes
                emitidos. Su código SUNAT y condición fiscal están protegidos (RN-FAC-17).
              </CAlert>
            )}

            <div className="mb-3">
              <CFormLabel htmlFor="codigo_sunat">
                Código / Naturaleza del Comprobante (RN-FAC-03)
              </CFormLabel>
              <CFormSelect
                id="codigo_sunat"
                value={formTipo.codigo_sunat}
                onChange={(e) => handleChangeCodigoSunat(e.target.value)}
                disabled={tipoTieneEmitidos}
                required
              >
                {CODIGOS_SUNAT_CATALOGO.map((item) => (
                  <option key={item.codigo} value={item.codigo}>
                    {item.label}
                  </option>
                ))}
              </CFormSelect>
              <div className="form-text">
                Identifica el comportamiento tributario (Factura exige RUC; Nota de Crédito anula
                Boleta/Factura; Ticket Interno no desglosa IGV).
              </div>
            </div>

            <div className="mb-3">
              <CFormLabel htmlFor="nombre">Nombre del Comprobante</CFormLabel>
              <CFormInput
                type="text"
                id="nombre"
                placeholder="Ej: FACTURA, BOLETA DE VENTA, TICKET INTERNO"
                value={formTipo.nombre}
                onChange={(e) =>
                  setFormTipo({ ...formTipo, nombre: toUpperCaseText(e.target.value) })
                }
                required
              />
              <div className="form-text">Nombre representativo dentro de la empresa.</div>
            </div>

            <div className="mb-3">
              <CFormSwitch
                id="es_fiscal"
                label="¿Es comprobante fiscal (SUNAT / CPE)?"
                checked={formTipo.es_fiscal}
                disabled={
                  tipoTieneEmitidos || ['01', '03', '07', '08'].includes(formTipo.codigo_sunat)
                }
                onChange={(e) => setFormTipo({ ...formTipo, es_fiscal: e.target.checked })}
              />
              <div className="form-text">
                Los comprobantes con código 01, 03, 07 y 08 son siempre fiscales.
              </div>
            </div>

            <div className="mb-3">
              <CFormSwitch
                id="genera_correlativo"
                label="¿Genera control de correlativo automático?"
                checked={formTipo.genera_correlativo}
                onChange={(e) => setFormTipo({ ...formTipo, genera_correlativo: e.target.checked })}
              />
              <div className="form-text">
                Habilita el autoincremento secuencial de numeración al emitir comprobantes.
              </div>
            </div>

            <div className="mb-3">
              <CFormSwitch
                id="activo"
                label="Estado Activo"
                checked={formTipo.activo}
                onChange={(e) => setFormTipo({ ...formTipo, activo: e.target.checked })}
              />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalTipoVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="primary" type="submit">
              Guardar
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* ==================================================== */}
      {/* MODAL: FORMULARIO SERIE Y NUMERACIÓN                */}
      {/* ==================================================== */}
      <CModal
        visible={modalSerieVisible}
        onClose={() => setModalSerieVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>
            {formSerie.id_numeracion ? 'Editar Serie / Correlativo' : 'Nueva Serie de Comprobante'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGuardarSerie}>
          <CModalBody>
            <div className="bg-body-tertiary border rounded p-3 mb-3">
              <div className="small text-body-secondary">Tipo de comprobante:</div>
              <strong className="text-body">{tipoSeleccionado?.nombre}</strong>
            </div>

            {serieTieneEmitidos && (
              <CAlert color="warning" className="small py-2">
                <CIcon icon={cilLockLocked} className="me-1" />
                Esta serie ya tiene <strong>{formSerie.total_emitidos}</strong> comprobantes
                emitidos. No se puede cambiar su sucursal, código de serie ni modalidad, y el
                correlativo solo puede avanzar (mínimo: <strong>{minCorrelativoSerie}</strong>)
                (RN-FAC-17).
              </CAlert>
            )}

            <div className="mb-3">
              <CFormLabel htmlFor="id_sucursal">Sucursal Asignada</CFormLabel>
              <CFormSelect
                id="id_sucursal"
                value={formSerie.id_sucursal}
                onChange={(e) => setFormSerie({ ...formSerie, id_sucursal: e.target.value })}
                disabled={serieTieneEmitidos}
                required
              >
                <option value="">Seleccione una sucursal...</option>
                {sucursales.map((suc) => (
                  <option key={suc.id_sucursal} value={suc.id_sucursal}>
                    {suc.nombre} {suc.codigo ? `(${suc.codigo})` : ''}
                  </option>
                ))}
              </CFormSelect>
            </div>

            <div className="mb-3">
              <CFormLabel htmlFor="serie">Serie (Hasta 4 caracteres)</CFormLabel>
              <CFormInput
                type="text"
                id="serie"
                placeholder={formSerie.es_contingencia ? 'Ej: 0001, 0002' : 'Ej: F001, B001, TK01'}
                maxLength={4}
                value={formSerie.serie}
                disabled={serieTieneEmitidos}
                onChange={(e) =>
                  setFormSerie({
                    ...formSerie,
                    serie: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''),
                  })
                }
                required
              />
              <div className="form-text">
                Código alfanumérico identificador de la serie (máximo 4 caracteres).
              </div>
            </div>

            <div className="mb-3">
              <CFormSwitch
                id="es_contingencia"
                label="¿Es serie física de contingencia (talonario manual)?"
                checked={Boolean(formSerie.es_contingencia)}
                disabled={serieTieneEmitidos}
                onChange={(e) => setFormSerie({ ...formSerie, es_contingencia: e.target.checked })}
              />
              <div className="form-text">
                Si se activa, al emitir un comprobante con esta serie el cajero deberá digitar
                manualmente el número correlativo del talonario físico (RN-FAC-18).
              </div>
            </div>

            <div className="mb-3">
              <CFormLabel htmlFor="correlativo_actual">
                Correlativo Actual (Último emitido)
              </CFormLabel>
              <CFormInput
                type="number"
                id="correlativo_actual"
                min={minCorrelativoSerie}
                step="1"
                value={formSerie.correlativo_actual}
                onChange={(e) =>
                  setFormSerie({
                    ...formSerie,
                    correlativo_actual: parseInt(e.target.value, 10) || 0,
                  })
                }
                required
              />
              <div className="form-text">
                {formSerie.es_contingencia
                  ? 'Referencia del último número registrado del talonario físico.'
                  : 'El próximo comprobante emitido tomará el correlativo siguiente (ej: 0 iniciará en 00000001).'}
              </div>
            </div>

            <div className="mb-2">
              <CFormSwitch
                id="serie_activa"
                label="Serie Activa para Emisión"
                checked={formSerie.activo !== false}
                onChange={(e) => setFormSerie({ ...formSerie, activo: e.target.checked })}
              />
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalSerieVisible(false)}>
              Cancelar
            </CButton>
            <CButton color="success" type="submit">
              Guardar Serie
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* ==================================================== */}
      {/* MODAL: CONFIRMACIÓN DESACTIVAR / ACTIVAR TIPO       */}
      {/* ==================================================== */}
      <CModal
        visible={modalEstadoVisible}
        onClose={() => setModalEstadoVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Confirmar Cambio de Estado</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {tipoParaEstado && (
            <p className="mb-0">
              ¿Está seguro de que desea{' '}
              <strong>{tipoParaEstado.activo ? 'desactivar' : 'reactivar'}</strong> el tipo de
              comprobante <strong>{tipoParaEstado.nombre}</strong>?
            </p>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalEstadoVisible(false)}>
            Cancelar
          </CButton>
          <CButton
            color={tipoParaEstado?.activo ? 'danger' : 'success'}
            onClick={handleConfirmarEstado}
          >
            {tipoParaEstado?.activo ? 'Desactivar' : 'Reactivar'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* ==================================================== */}
      {/* MODAL: CONFIRMACIÓN ELIMINAR SERIE                  */}
      {/* ==================================================== */}
      <CModal
        visible={modalEliminarSerieVisible}
        onClose={() => setModalEliminarSerieVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Confirmar Eliminación de Serie</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {serieParaEliminar && (
            <div>
              <p className="mb-2">
                ¿Está seguro de eliminar la serie{' '}
                <strong className="text-danger font-monospace">{serieParaEliminar.serie}</strong> de
                la sucursal <strong>{serieParaEliminar.sucursal_nombre}</strong>?
              </p>
              <div className="alert alert-warning small mb-0">
                <strong>Advertencia:</strong> Solo podrá eliminarse si no existen comprobantes
                emitidos con esta serie.
              </div>
            </div>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModalEliminarSerieVisible(false)}>
            Cancelar
          </CButton>
          <CButton color="danger" onClick={handleConfirmarEliminarSerie}>
            Eliminar Serie
          </CButton>
        </CModalFooter>
      </CModal>
    </CRow>
  )
}

export default ComprobantesAdmin
