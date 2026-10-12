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
import { companyService } from '../../services/companyService'
import { toUpperCaseText } from '../../utils/validaciones'

const ComprobantesAdmin = () => {
  const { token, id_empresa, rol } = useSession()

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

  // Sucursales y empresas para selects
  const [sucursales, setSucursales] = useState([])
  const [empresas, setEmpresas] = useState([])
  const [empresaFiltro, setEmpresaFiltro] = useState(id_empresa || '')

  // Alertas
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // 2. Modales para Tipo de Comprobante
  const [modalTipoVisible, setModalTipoVisible] = useState(false)
  const [formTipo, setFormTipo] = useState({
    id_tipo_comprobante: null,
    id_empresa: id_empresa || '',
    nombre: '',
    es_fiscal: false,
    genera_correlativo: true,
    activo: true,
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
  })

  // Modal para Eliminar Serie
  const [modalEliminarSerieVisible, setModalEliminarSerieVisible] = useState(false)
  const [serieParaEliminar, setSerieParaEliminar] = useState(null)

  // Determinar empresa efectiva
  const empresaActivaId = useMemo(() => {
    return empresaFiltro || id_empresa || null
  }, [empresaFiltro, id_empresa])

  // Cargar empresas si el rol es SUPERADMIN
  useEffect(() => {
    if (rol === 'SUPERADMIN' && token) {
      companyService.listarEmpresas(token).then((data) => {
        setEmpresas(data || [])
        if (!empresaFiltro && data?.length > 0) {
          setEmpresaFiltro(String(data[0].id_empresa))
        }
      }).catch((err) => console.error('Error al cargar empresas:', err))
    }
  }, [rol, token, empresaFiltro])

  // Cargar sucursales de la empresa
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
    if (!token && !empresaActivaId) return
    try {
      setLoadingTipos(true)
      setError('')
      const data = await comprobantesService.listarTiposComprobante(token, empresaActivaId)
      setTipos(data || [])
    } catch (err) {
      setError(err.message || 'Error al cargar los tipos de comprobante.')
    } finally {
      setLoadingTipos(false)
    }
  }, [token, empresaActivaId])

  useEffect(() => {
    cargarTipos()
  }, [cargarTipos])

  // Cargar series del tipo seleccionado
  const cargarSeries = useCallback(async (idTipo) => {
    if (!idTipo) {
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
  }, [token])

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
    setFormTipo({
      id_tipo_comprobante: null,
      id_empresa: empresaActivaId || '',
      nombre: '',
      es_fiscal: false,
      genera_correlativo: true,
      activo: true,
    })
    setError('')
    setSuccess('')
    setModalTipoVisible(true)
  }

  const handleEditarTipo = (tipo) => {
    setFormTipo({
      id_tipo_comprobante: tipo.id_tipo_comprobante,
      id_empresa: tipo.id_empresa || empresaActivaId || '',
      nombre: tipo.nombre || '',
      es_fiscal: Boolean(tipo.es_fiscal),
      genera_correlativo: Boolean(tipo.genera_correlativo),
      activo: tipo.activo !== false,
    })
    setError('')
    setSuccess('')
    setModalTipoVisible(true)
  }

  const handleGuardarTipo = async (e) => {
    e.preventDefault()
    const trimmedNombre = (formTipo.nombre || '').trim()

    if (!trimmedNombre) {
      setError('El nombre del tipo de comprobante es obligatorio.')
      return
    }

    const idEmpresaDestino = formTipo.id_empresa || empresaActivaId
    if (!idEmpresaDestino) {
      setError('Debe seleccionar o tener una empresa asignada.')
      return
    }

    try {
      setError('')
      setSuccess('')
      await comprobantesService.guardarTipoComprobante(token, {
        ...formTipo,
        id_empresa: idEmpresaDestino,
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
    setTipoParaEstado(tipo)
    setModalEstadoVisible(true)
  }

  const handleConfirmarEstado = async () => {
    if (!tipoParaEstado) return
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
    if (!tipoSeleccionado) {
      setError('Primero seleccione un tipo de comprobante arriba.')
      return
    }
    setFormSerie({
      id_numeracion: null,
      id_sucursal: sucursales.length > 0 ? String(sucursales[0].id_sucursal) : '',
      serie: '',
      correlativo_actual: 0,
    })
    setError('')
    setSuccess('')
    setModalSerieVisible(true)
  }

  const handleEditarSerie = (item) => {
    setFormSerie({
      id_numeracion: item.id_numeracion,
      id_sucursal: String(item.id_sucursal),
      serie: item.serie || '',
      correlativo_actual: item.correlativo_actual || 0,
    })
    setError('')
    setSuccess('')
    setModalSerieVisible(true)
  }

  const handleGuardarSerie = async (e) => {
    e.preventDefault()
    const trimmedSerie = (formSerie.serie || '').trim().toUpperCase()

    if (!formSerie.id_sucursal) {
      setError('Debe seleccionar una sucursal.')
      return
    }
    if (!trimmedSerie || trimmedSerie.length < 1 || trimmedSerie.length > 4) {
      setError('La serie es obligatoria y debe tener entre 1 y 4 caracteres alfanuméricos (Ej: F001, B001, T001).')
      return
    }
    if (formSerie.correlativo_actual < 0) {
      setError('El correlativo actual no puede ser menor a cero.')
      return
    }

    try {
      setError('')
      setSuccess('')
      await comprobantesService.guardarNumeracion(token, {
        id_numeracion: formSerie.id_numeracion,
        id_empresa: tipoSeleccionado.id_empresa || empresaActivaId,
        id_sucursal: formSerie.id_sucursal,
        id_tipo_comprobante: tipoSeleccionado.id_tipo_comprobante,
        serie: trimmedSerie,
        correlativo_actual: Number(formSerie.correlativo_actual || 0),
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
    setSerieParaEliminar(item)
    setModalEliminarSerieVisible(true)
  }

  const handleConfirmarEliminarSerie = async () => {
    if (!serieParaEliminar) return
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

  return (
    <CRow>
      {/* 1. SECCIÓN SUPERIOR: CATÁLOGO DE TIPOS DE COMPROBANTE */}
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="d-flex align-items-center gap-2">
              <CIcon icon={cilDescription} size="lg" className="text-primary" />
              <strong>Catálogo de Tipos de Comprobante</strong>
            </div>

            <div className="d-flex align-items-center gap-2">
              {rol === 'SUPERADMIN' && empresas.length > 0 && (
                <div className="d-flex align-items-center gap-1">
                  <CIcon icon={cilBuilding} className="text-secondary" />
                  <CFormSelect
                    size="sm"
                    value={empresaFiltro}
                    onChange={(e) => setEmpresaFiltro(e.target.value)}
                    style={{ minWidth: '180px' }}
                  >
                    {empresas.map((emp) => (
                      <option key={emp.id_empresa} value={emp.id_empresa}>
                        {emp.razon_social}
                      </option>
                    ))}
                  </CFormSelect>
                </div>
              )}

              <CButton color="primary" size="sm" onClick={handleNuevoTipo}>
                <CIcon icon={cilPlus} className="me-2" />
                Nuevo Tipo
              </CButton>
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
              Seleccione un tipo de comprobante en la tabla para gestionar sus series y numeraciones por sucursal en el panel inferior.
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
                    <CBadge color={row.genera_correlativo ? 'success' : 'light'} textColor={row.genera_correlativo ? 'white' : 'dark'}>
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
              accionesFila={[
                {
                  id: 'series',
                  icono: cilList,
                  color: 'primary',
                  title: 'Ver y Gestionar Series',
                  onClick: (data) => setSelectedTipoId(data.id_tipo_comprobante),
                },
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
              ]}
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
                <span className="ms-2 badge bg-primary">
                  {tipoSeleccionado.nombre}
                </span>
              )}
            </div>

            {tipoSeleccionado && (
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
                    Haga clic sobre una fila del catálogo superior o presione el botón de la lista de acciones para desplegar y configurar sus series y correlativos.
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
                      Cada sucursal puede emitir comprobantes con una serie única (ej: F001, B001, T001) y su control de correlativo independiente.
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
                      name: 'Correlativo Actual',
                      selector: (row) => row.correlativo_actual,
                      sortable: true,
                      center: true,
                      cell: (row) => (
                        <span className="badge bg-light text-dark border font-monospace fs-6 px-3 py-1">
                          {String(row.correlativo_actual).padStart(8, '0')}
                        </span>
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
                  accionesFila={[
                    {
                      id: 'editar_serie',
                      icono: cilPencil,
                      color: 'info',
                      title: 'Editar Serie',
                      onClick: (data) => handleEditarSerie(data),
                    },
                    {
                      id: 'eliminar_serie',
                      icono: cilTrash,
                      color: 'danger',
                      title: 'Eliminar Serie',
                      onClick: (data) => handleEliminarSerieClick(data),
                    },
                  ]}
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
            {formTipo.id_tipo_comprobante ? 'Editar Tipo de Comprobante' : 'Nuevo Tipo de Comprobante'}
          </CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleGuardarTipo}>
          <CModalBody>
            {rol === 'SUPERADMIN' && empresas.length > 0 && !formTipo.id_tipo_comprobante && (
              <div className="mb-3">
                <CFormLabel htmlFor="id_empresa">Empresa</CFormLabel>
                <CFormSelect
                  id="id_empresa"
                  value={formTipo.id_empresa}
                  onChange={(e) => setFormTipo({ ...formTipo, id_empresa: e.target.value })}
                  required
                >
                  <option value="">Seleccione una empresa...</option>
                  {empresas.map((emp) => (
                    <option key={emp.id_empresa} value={emp.id_empresa}>
                      {emp.razon_social}
                    </option>
                  ))}
                </CFormSelect>
              </div>
            )}

            <div className="mb-3">
              <CFormLabel htmlFor="nombre">Nombre del Comprobante</CFormLabel>
              <CFormInput
                type="text"
                id="nombre"
                placeholder="Ej: FACTURA, BOLETA DE VENTA, TICKET DE RECEPCION"
                value={formTipo.nombre}
                onChange={(e) =>
                  setFormTipo({ ...formTipo, nombre: toUpperCaseText(e.target.value) })
                }
                required
              />
              <div className="form-text">
                Nombre representativo para las operaciones de caja y remesas.
              </div>
            </div>

            <div className="mb-3">
              <CFormSwitch
                id="es_fiscal"
                label="¿Es comprobante fiscal (SUNAT / CPE)?"
                checked={formTipo.es_fiscal}
                onChange={(e) => setFormTipo({ ...formTipo, es_fiscal: e.target.checked })}
              />
              <div className="form-text">
                Marcar si el documento requiere emisión electrónica hacia la SUNAT (Factura, Boleta, Nota de Crédito).
              </div>
            </div>

            <div className="mb-3">
              <CFormSwitch
                id="genera_correlativo"
                label="¿Genera control de correlativo automático?"
                checked={formTipo.genera_correlativo}
                onChange={(e) =>
                  setFormTipo({ ...formTipo, genera_correlativo: e.target.checked })
                }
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
            <div className="alert alert-light border mb-3">
              <div className="small text-body-secondary">Tipo de comprobante:</div>
              <strong>{tipoSeleccionado?.nombre}</strong>
            </div>

            <div className="mb-3">
              <CFormLabel htmlFor="id_sucursal">Sucursal Asignada</CFormLabel>
              <CFormSelect
                id="id_sucursal"
                value={formSerie.id_sucursal}
                onChange={(e) => setFormSerie({ ...formSerie, id_sucursal: e.target.value })}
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
                placeholder="Ej: F001, B001, TK01"
                maxLength={4}
                value={formSerie.serie}
                onChange={(e) =>
                  setFormSerie({
                    ...formSerie,
                    serie: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''),
                  })
                }
                required
              />
              <div className="form-text">
                Código alfanumérico identificador de la serie (máximo 4 letras/números).
              </div>
            </div>

            <div className="mb-3">
              <CFormLabel htmlFor="correlativo_actual">Correlativo Actual (Último emitido)</CFormLabel>
              <CFormInput
                type="number"
                id="correlativo_actual"
                min="0"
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
                El próximo comprobante emitido tomará el correlativo siguiente (ej: 0 iniciará en 1).
              </div>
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
                <strong className="text-danger font-monospace">{serieParaEliminar.serie}</strong> de la sucursal{' '}
                <strong>{serieParaEliminar.sucursal_nombre}</strong>?
              </p>
              <div className="alert alert-warning small mb-0">
                <strong>Advertencia:</strong> Solo podrá eliminarse si no existen comprobantes emitidos con esta serie.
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
