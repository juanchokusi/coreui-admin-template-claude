import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CCard,
  CCardHeader,
  CCardBody,
  CRow,
  CCol,
  CButton,
  CBadge,
  CSpinner,
  CAlert,
  CFormInput,
  CFormSelect,
  CButtonGroup,
  CAvatar,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilPeople,
  cilSearch,
  cilBuilding,
  cilPhone,
  cilEnvelopeClosed,
  cilCalendar,
  cilReload,
  cilList,
  cilGrid,
  cilInfo,
  cilCheckCircle,
  cilUser,
} from '@coreui/icons'
import { useSession } from '../../hooks/useSession'
import { directorioService } from '../../services/directorioService'
import { branchService } from '../../services/branchService'
import CardGenerico from '../../components/common/CardGenerico'

/**
 * Nombres de meses en español
 */
const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Setiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/**
 * Formateador de fecha simple
 */
const formatFecha = (str) => {
  if (!str) return '-'
  try {
    const [y, m, d] = str.split('-')
    return `${d}/${m}/${y}`
  } catch {
    return str
  }
}

/**
 * Vista de Directorio del Personal y Calendario de Cumpleaños (MOD-17 / RN-RH-12).
 */
const DirectorioPersonal = () => {
  const { token, id_sucursal: sessionBranchId } = useSession()

  // Estados de carga y datos
  const [directorio, setDirectorio] = useState([])
  const [sucursales, setSucursales] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorMsg, setErrorMsg] = useState(null)

  // Filtros
  const [busqueda, setBusqueda] = useState('')
  const [filtroSucursal, setFiltroSucursal] = useState('0')
  const [filtroCumple, setFiltroCumple] = useState('todos') // 'todos' | 'semana' | 'mes'
  const [modoVista, setModoVista] = useState('cards') // 'cards' | 'tabla'

  // Modal de Ficha de Colaborador
  const [colaboradorModal, setColaboradorModal] = useState(null)

  // Cargar sucursales
  useEffect(() => {
    const cargarSucursales = async () => {
      if (!token) return
      try {
        const res = await branchService.listarSucursales(token)
        setSucursales(res || [])
      } catch (err) {
        console.warn('Error al cargar sucursales:', err)
      }
    }
    cargarSucursales()
  }, [token])

  // Cargar Directorio
  const cargarDirectorio = useCallback(async () => {
    if (!token) return
    setCargando(true)
    setErrorMsg(null)
    try {
      const sucId = filtroSucursal !== '0' ? filtroSucursal : null
      const data = await directorioService.listarDirectorio(
        { idSucursal: sucId, busqueda: busqueda || null },
        token,
      )
      setDirectorio(data || [])
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo cargar el directorio.')
    } finally {
      setCargando(false)
    }
  }, [token, filtroSucursal, busqueda])

  useEffect(() => {
    const timeout = setTimeout(() => {
      cargarDirectorio()
    }, 250)
    return () => clearTimeout(timeout)
  }, [cargarDirectorio])

  // Filtrado reactivo en cliente para los botones de cumpleaños
  const colaboradoresFiltrados = useMemo(() => {
    return directorio.filter((emp) => {
      if (filtroCumple === 'semana') return emp.es_cumpleanos_semana
      if (filtroCumple === 'mes') return emp.es_cumpleanos_mes
      return true
    })
  }, [directorio, filtroCumple])

  // Métricas rápidas
  const metricas = useMemo(() => {
    let cumpleHoy = 0
    let cumpleSemana = 0
    let cumpleMes = 0

    directorio.forEach((emp) => {
      if (emp.es_cumpleanos_hoy) cumpleHoy += 1
      if (emp.es_cumpleanos_semana) cumpleSemana += 1
      if (emp.es_cumpleanos_mes) cumpleMes += 1
    })

    return {
      total: directorio.length,
      cumpleHoy,
      cumpleSemana,
      cumpleMes,
    }
  }, [directorio])

  return (
    <div className="directorio-personal-container">
      {/* Alerta de Error */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="mb-3">
          {errorMsg}
        </CAlert>
      )}

      {/* Banner de Cumpleaños de Hoy (si aplica) */}
      {metricas.cumpleHoy > 0 && (
        <CAlert color="warning" className="d-flex align-items-center mb-3 shadow-sm border-warning">
          <span className="fs-3 me-3" role="img" aria-label="celebración">
            🎉
          </span>
          <div>
            <h6 className="fw-bold mb-0">¡Hoy es un día especial en la empresa!</h6>
            <span className="small">
              Tenemos <strong>{metricas.cumpleHoy}</strong> compañero(s) festejando su cumpleaños el día de hoy.
              ¡No olvides saludarlo(s)!
            </span>
          </div>
        </CAlert>
      )}

      {/* Tarjeta Superior de Filtros */}
      <CardGenerico className="mb-3">
        <CCardBody className="p-3">
          <CRow className="align-items-center gy-3">
            <CCol md={5}>
              <div className="d-flex align-items-center">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center me-3"
                  style={{
                    width: '48px',
                    height: '48px',
                    backgroundColor: 'rgba(var(--cui-primary-rgb), 0.12)',
                    color: 'var(--cui-primary)',
                  }}
                >
                  <CIcon icon={cilPeople} size="xl" />
                </div>
                <div>
                  <h4 className="mb-0 fw-bold">Directorio Corporativo</h4>
                  <p className="text-secondary small mb-0">
                    Equipo de trabajo, canales de contacto y fechas de aniversario
                  </p>
                </div>
              </div>
            </CCol>

            <CCol md={7}>
              <div className="d-flex flex-wrap gap-2 justify-content-md-end align-items-center">
                {/* Buscador */}
                <div style={{ minWidth: '220px', maxWidth: '300px' }} className="flex-grow-1">
                  <CFormInput
                    size="sm"
                    placeholder="Buscar por nombre, cargo, DNI..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>

                {/* Filtro Sucursal */}
                <CFormSelect
                  size="sm"
                  style={{ width: '160px' }}
                  value={filtroSucursal}
                  onChange={(e) => setFiltroSucursal(e.target.value)}
                >
                  <option value="0">Todas las Sedes</option>
                  {sucursales.map((s) => (
                    <option key={s.id_sucursal} value={s.id_sucursal}>
                      {s.nombre}
                    </option>
                  ))}
                </CFormSelect>

                {/* Switch de Modo de Vista */}
                <CButtonGroup size="sm">
                  <CButton
                    color="primary"
                    variant={modoVista === 'cards' ? undefined : 'outline'}
                    onClick={() => setModoVista('cards')}
                    title="Vista en Tarjetas"
                  >
                    <CIcon icon={cilGrid} />
                  </CButton>
                  <CButton
                    color="primary"
                    variant={modoVista === 'tabla' ? undefined : 'outline'}
                    onClick={() => setModoVista('tabla')}
                    title="Vista en Tabla"
                  >
                    <CIcon icon={cilList} />
                  </CButton>
                </CButtonGroup>

                {/* Botón Refrescar */}
                <CButton
                  color="secondary"
                  variant="outline"
                  size="sm"
                  onClick={cargarDirectorio}
                  title="Refrescar directorio"
                >
                  <CIcon icon={cilReload} />
                </CButton>
              </div>
            </CCol>
          </CRow>

          {/* Filtros Rápidos de Cumpleaños */}
          <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top align-items-center">
            <span className="small text-secondary fw-semibold me-1">Filtrar por:</span>
            <CButton
              size="sm"
              color={filtroCumple === 'todos' ? 'primary' : 'secondary'}
              variant={filtroCumple === 'todos' ? undefined : 'outline'}
              onClick={() => setFiltroCumple('todos')}
            >
              Todos ({metricas.total})
            </CButton>

            <CButton
              size="sm"
              color={filtroCumple === 'semana' ? 'warning' : 'secondary'}
              variant={filtroCumple === 'semana' ? undefined : 'outline'}
              onClick={() => setFiltroCumple('semana')}
              className="d-flex align-items-center gap-1"
            >
              🎂 Próximos 7 días
              {metricas.cumpleSemana > 0 && (
                <CBadge color="danger" shape="rounded-pill">
                  {metricas.cumpleSemana}
                </CBadge>
              )}
            </CButton>

            <CButton
              size="sm"
              color={filtroCumple === 'mes' ? 'info' : 'secondary'}
              variant={filtroCumple === 'mes' ? undefined : 'outline'}
              onClick={() => setFiltroCumple('mes')}
              className="d-flex align-items-center gap-1"
            >
              🗓️ Cumpleaños del Mes
              {metricas.cumpleMes > 0 && (
                <CBadge color="primary" shape="rounded-pill">
                  {metricas.cumpleMes}
                </CBadge>
              )}
            </CButton>
          </div>
        </CCardBody>
      </CardGenerico>

      {/* Contenido Principal */}
      {cargando ? (
        <div className="text-center py-5">
          <CSpinner color="primary" />
          <p className="mt-2 text-secondary small">Cargando directorio de colaboradores...</p>
        </div>
      ) : colaboradoresFiltrados.length === 0 ? (
        <CardGenerico className="text-center py-5">
          <CCardBody>
            <CIcon icon={cilPeople} size="xl" className="text-secondary opacity-50 mb-2" />
            <h5 className="text-secondary">No se encontraron colaboradores</h5>
            <p className="text-secondary small mb-0">
              Pruebe cambiando los términos de búsqueda o los filtros aplicados.
            </p>
          </CCardBody>
        </CardGenerico>
      ) : modoVista === 'cards' ? (
        /* ======================================================== */
        /* VISTA EN TARJETAS (CARDS)                                */
        /* ======================================================== */
        <CRow className="g-3">
          {colaboradoresFiltrados.map((emp) => {
            const telLimpio = emp.telefono ? emp.telefono.replace(/\D/g, '') : null
            return (
              <CCol key={emp.id_empleado} xs={12} sm={6} lg={4} xl={3}>
                <CardGenerico className="h-100 position-relative shadow-sm hover-shadow transition-all">
                  {/* Badge de Cumpleaños Destacado */}
                  {emp.es_cumpleanos_hoy ? (
                    <div
                      className="position-absolute top-0 end-0 m-2 badge bg-danger text-white shadow-sm py-1 px-2"
                      style={{ fontSize: '0.72rem', zIndex: 1 }}
                    >
                      🎉 ¡CUMPLEAÑOS HOY!
                    </div>
                  ) : emp.es_cumpleanos_semana ? (
                    <div
                      className="position-absolute top-0 end-0 m-2 badge bg-warning text-dark shadow-sm py-1 px-2"
                      style={{ fontSize: '0.72rem', zIndex: 1 }}
                    >
                      🎂 En {emp.dias_faltantes_cumple} {emp.dias_faltantes_cumple === 1 ? 'día' : 'días'}
                    </div>
                  ) : null}

                  <CCardBody className="p-3 d-flex flex-column">
                    {/* Cabecera de la Tarjeta con Avatar */}
                    <div className="d-flex align-items-center mb-3">
                      {emp.foto_url ? (
                        <CAvatar src={emp.foto_url} size="lg" className="me-3 border shadow-sm" />
                      ) : (
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold me-3 shadow-sm flex-shrink-0"
                          style={{
                            width: '48px',
                            height: '48px',
                            backgroundColor: emp.es_cumpleanos_hoy ? '#e55353' : '#321fdb',
                            fontSize: '1.1rem',
                          }}
                        >
                          {emp.nombres?.charAt(0)}
                          {emp.apellidos?.charAt(0)}
                        </div>
                      )}

                      <div className="overflow-hidden">
                        <h6
                          className="fw-bold mb-0 text-truncate"
                          title={`${emp.apellidos}, ${emp.nombres}`}
                        >
                          {emp.apellidos}, {emp.nombres}
                        </h6>
                        <div className="text-secondary small text-truncate">{emp.cargo}</div>
                        <CBadge color="secondary" variant="outline" className="mt-1" style={{ fontSize: '0.7rem' }}>
                          <CIcon icon={cilBuilding} className="me-1" size="sm" />
                          {emp.sucursal_nombre}
                        </CBadge>
                      </div>
                    </div>

                    <hr className="my-2" />

                    {/* Datos de Contacto y Fecha */}
                    <div className="small flex-grow-1 space-y-1">
                      {emp.dia_cumple && emp.mes_cumple && (
                        <div className="d-flex align-items-center text-secondary mb-1">
                          <CIcon icon={cilCalendar} className="me-2 text-primary" />
                          <span>
                            Cumpleaños:{' '}
                            <strong className="text-body">
                              {emp.dia_cumple} de {MESES[emp.mes_cumple - 1]}
                            </strong>
                            {emp.edad_actual && ` (${emp.edad_actual} años)`}
                          </span>
                        </div>
                      )}

                      {emp.email && (
                        <div className="d-flex align-items-center text-secondary mb-1 text-truncate">
                          <CIcon icon={cilEnvelopeClosed} className="me-2 text-info" />
                          <a
                            href={`mailto:${emp.email}`}
                            className="text-decoration-none text-truncate"
                            title={emp.email}
                          >
                            {emp.email}
                          </a>
                        </div>
                      )}

                      {emp.telefono && (
                        <div className="d-flex align-items-center text-secondary mb-1">
                          <CIcon icon={cilPhone} className="me-2 text-success" />
                          <a href={`tel:${telLimpio}`} className="text-decoration-none fw-semibold">
                            {emp.telefono}
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Botones de Acción Directa */}
                    <div className="d-flex gap-2 mt-3 pt-2 border-top">
                      {telLimpio && (
                        <>
                          <CButton
                            color="success"
                            variant="outline"
                            size="sm"
                            className="flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                            href={`https://wa.me/51${telLimpio}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Chat de WhatsApp"
                          >
                            WhatsApp
                          </CButton>
                          <CButton
                            color="primary"
                            variant="outline"
                            size="sm"
                            className="flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                            href={`tel:${telLimpio}`}
                            title="Llamada directa"
                          >
                            <CIcon icon={cilPhone} size="sm" />
                            Llamar
                          </CButton>
                        </>
                      )}

                      <CButton
                        color="secondary"
                        variant="outline"
                        size="sm"
                        onClick={() => setColaboradorModal(emp)}
                        title="Ver detalles"
                      >
                        <CIcon icon={cilInfo} size="sm" />
                      </CButton>
                    </div>
                  </CCardBody>
                </CardGenerico>
              </CCol>
            )
          })}
        </CRow>
      ) : (
        /* ======================================================== */
        /* VISTA EN TABLA                                           */
        /* ======================================================== */
        <CardGenerico>
          <CCardBody className="p-0">
            <div className="table-responsive">
              <CTable align="middle" hover className="mb-0">
                <CTableHead color="light">
                  <CTableRow>
                    <CTableHeaderCell>Colaborador</CTableHeaderCell>
                    <CTableHeaderCell>Cargo</CTableHeaderCell>
                    <CTableHeaderCell>Sede Asignada</CTableHeaderCell>
                    <CTableHeaderCell>Teléfono</CTableHeaderCell>
                    <CTableHeaderCell>Correo</CTableHeaderCell>
                    <CTableHeaderCell>Cumpleaños</CTableHeaderCell>
                    <CTableHeaderCell className="text-end pe-3">Acciones</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {colaboradoresFiltrados.map((emp) => {
                    const telLimpio = emp.telefono ? emp.telefono.replace(/\D/g, '') : null
                    return (
                      <CTableRow key={emp.id_empleado}>
                        <CTableDataCell>
                          <div className="d-flex align-items-center">
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold me-2"
                              style={{
                                width: '34px',
                                height: '34px',
                                backgroundColor: emp.es_cumpleanos_hoy ? '#e55353' : '#321fdb',
                                fontSize: '0.85rem',
                              }}
                            >
                              {emp.nombres?.charAt(0)}
                              {emp.apellidos?.charAt(0)}
                            </div>
                            <div>
                              <div className="fw-semibold">
                                {emp.apellidos}, {emp.nombres}
                              </div>
                              <div className="text-secondary small">
                                DNI: {emp.numero_documento} | Cód: {emp.codigo_empleado}
                              </div>
                            </div>
                          </div>
                        </CTableDataCell>

                        <CTableDataCell>
                          <CBadge color="secondary" variant="outline">
                            {emp.cargo}
                          </CBadge>
                        </CTableDataCell>

                        <CTableDataCell className="small">
                          {emp.sucursal_nombre}
                        </CTableDataCell>

                        <CTableDataCell className="small">
                          {emp.telefono ? (
                            <a href={`tel:${telLimpio}`} className="text-decoration-none">
                              {emp.telefono}
                            </a>
                          ) : (
                            <span className="text-secondary">-</span>
                          )}
                        </CTableDataCell>

                        <CTableDataCell className="small">
                          {emp.email ? (
                            <a href={`mailto:${emp.email}`} className="text-decoration-none">
                              {emp.email}
                            </a>
                          ) : (
                            <span className="text-secondary">-</span>
                          )}
                        </CTableDataCell>

                        <CTableDataCell className="small">
                          {emp.dia_cumple && emp.mes_cumple ? (
                            <div>
                              <span className="fw-semibold">
                                {emp.dia_cumple} de {MESES[emp.mes_cumple - 1]}
                              </span>
                              {emp.es_cumpleanos_hoy ? (
                                <CBadge color="danger" className="ms-1">
                                  ¡HOY!
                                </CBadge>
                              ) : emp.es_cumpleanos_semana ? (
                                <CBadge color="warning" className="ms-1 text-dark">
                                  En {emp.dias_faltantes_cumple}d
                                </CBadge>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-secondary">-</span>
                          )}
                        </CTableDataCell>

                        <CTableDataCell className="text-end pe-3">
                          <div className="d-flex justify-content-end gap-1">
                            {telLimpio && (
                              <CButton
                                color="success"
                                variant="outline"
                                size="sm"
                                href={`https://wa.me/51${telLimpio}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Enviar WhatsApp"
                              >
                                WhatsApp
                              </CButton>
                            )}
                            <CButton
                              color="secondary"
                              variant="outline"
                              size="sm"
                              onClick={() => setColaboradorModal(emp)}
                              title="Ver Ficha"
                            >
                              <CIcon icon={cilInfo} size="sm" />
                            </CButton>
                          </div>
                        </CTableDataCell>
                      </CTableRow>
                    )
                  })}
                </CTableBody>
              </CTable>
            </div>
          </CCardBody>
        </CardGenerico>
      )}

      {/* ======================================================== */}
      {/* MODAL: Ficha de Perfil del Colaborador                   */}
      {/* ======================================================== */}
      <CModal visible={!!colaboradorModal} onClose={() => setColaboradorModal(null)}>
        <CModalHeader closeButton>
          <CModalTitle className="d-flex align-items-center gap-2">
            <CIcon icon={cilUser} className="text-primary" />
            Ficha de Contacto
          </CModalTitle>
        </CModalHeader>

        <CModalBody>
          {colaboradorModal && (
            <div>
              <div className="text-center mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold mx-auto mb-2 shadow"
                  style={{ width: '64px', height: '64px', backgroundColor: '#321fdb', fontSize: '1.4rem' }}
                >
                  {colaboradorModal.nombres?.charAt(0)}
                  {colaboradorModal.apellidos?.charAt(0)}
                </div>
                <h5 className="fw-bold mb-0">
                  {colaboradorModal.nombres} {colaboradorModal.apellidos}
                </h5>
                <CBadge color="primary" className="mt-1">
                  {colaboradorModal.cargo}
                </CBadge>
              </div>

              <div className="bg-body-tertiary p-3 rounded border small space-y-2">
                <div className="d-flex justify-content-between py-1 border-bottom">
                  <span className="text-secondary">Código Empleado:</span>
                  <span className="fw-semibold">{colaboradorModal.codigo_empleado}</span>
                </div>
                <div className="d-flex justify-content-between py-1 border-bottom">
                  <span className="text-secondary">Nro. Documento (DNI):</span>
                  <span className="fw-semibold">{colaboradorModal.numero_documento}</span>
                </div>
                <div className="d-flex justify-content-between py-1 border-bottom">
                  <span className="text-secondary">Sede de Trabajo:</span>
                  <span className="fw-semibold">{colaboradorModal.sucursal_nombre}</span>
                </div>
                <div className="d-flex justify-content-between py-1 border-bottom">
                  <span className="text-secondary">Fecha de Ingreso:</span>
                  <span className="fw-semibold">{formatFecha(colaboradorModal.fecha_ingreso)}</span>
                </div>
                <div className="d-flex justify-content-between py-1 border-bottom">
                  <span className="text-secondary">Cumpleaños:</span>
                  <span className="fw-bold text-primary">
                    {colaboradorModal.dia_cumple
                      ? `${colaboradorModal.dia_cumple} de ${MESES[colaboradorModal.mes_cumple - 1]}`
                      : '-'}
                  </span>
                </div>
                <div className="d-flex justify-content-between py-1 border-bottom">
                  <span className="text-secondary">Teléfono:</span>
                  <span className="fw-semibold">{colaboradorModal.telefono || '-'}</span>
                </div>
                <div className="d-flex justify-content-between py-1">
                  <span className="text-secondary">Correo Electrónico:</span>
                  <span className="fw-semibold">{colaboradorModal.email || '-'}</span>
                </div>
              </div>
            </div>
          )}
        </CModalBody>

        <CModalFooter>
          <CButton color="secondary" onClick={() => setColaboradorModal(null)}>
            Cerrar
          </CButton>
        </CModalFooter>
      </CModal>
    </div>
  )
}

export default DirectorioPersonal

