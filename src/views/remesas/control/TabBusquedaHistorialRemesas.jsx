import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CRow,
  CCol,
  CButton,
  CBadge,
  CSpinner,
  CAlert,
  CForm,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CButtonGroup,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CTable,
  CTableHead,
  CTableBody,
  CTableRow,
  CTableHeaderCell,
  CTableDataCell,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilSearch,
  cilReload,
  cilWarning,
  cilCloudDownload,
  cilCheckCircle,
  cilFilter,
  cilHistory,
  cilUser,
  cilLockUnlocked,
  cilFile,
  cilImage,
} from '@coreui/icons'

import { useSession } from '../../../hooks/useSession'
import { remesasService } from '../../../services/remesasService'
import { authService } from '../../../services/authService'
import CardGenerico from '../../../components/common/CardGenerico'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import FilaExpandibleGenerica from '../../../components/common/FilaExpandibleGenerica'
import { formatMoneySoles } from '../../../utils/validaciones'

const TabBusquedaHistorialRemesas = () => {
  const { token, usuario } = useSession()

  // Filtros de búsqueda
  const [filtros, setFiltros] = useState({
    codigo_remesa: '',
    busqueda_cliente: '',
    fecha_inicio: '',
    fecha_fin: '',
    estado: 'TODOS',
    modo_entrega: 'TODOS',
    id_sucursal_origen: '',
    id_sucursal_destino: '',
    monto_min: '',
    monto_max: '',
  })

  const [sucursales, setSucursales] = useState([])
  const [loading, setLoading] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [exitoMsg, setExitoMsg] = useState(null)

  const [remesas, setRemesas] = useState([])
  const [totalRegistros, setTotalRegistros] = useState(0)

  // Modal Reactivación
  const [modalReactivarVisible, setModalReactivarVisible] = useState(false)
  const [remesaSeleccionada, setRemesaSeleccionada] = useState(null)
  const [motivoReactivacion, setMotivoReactivacion] = useState('')
  const [reactivando, setReactivando] = useState(false)
  const [errorReactivar, setErrorReactivar] = useState(null)

  // Modal Vista Previa de Voucher
  const [modalVoucherVisible, setModalVoucherVisible] = useState(false)
  const [voucherUrl, setVoucherUrl] = useState('')

  const esAdminOSupervisor = ['ADMIN', 'SUPERVISOR'].includes(usuario?.rol?.toUpperCase?.())

  // Cargar sucursales para los filtros
  useEffect(() => {
    if (!token) return
    authService
      .getSucursalesPorToken(token)
      .then((data) => setSucursales(data || []))
      .catch((err) => console.warn('Error cargando sucursales:', err))
  }, [token])

  // Ejecutar búsqueda con filtros
  const ejecutarBusqueda = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setErrorMsg(null)
    try {
      const payloadFiltros = {
        codigo_remesa: filtros.codigo_remesa || undefined,
        busqueda_cliente: filtros.busqueda_cliente || undefined,
        fecha_inicio: filtros.fecha_inicio || undefined,
        fecha_fin: filtros.fecha_fin || undefined,
        estado: filtros.estado !== 'TODOS' ? filtros.estado : undefined,
        modo_entrega: filtros.modo_entrega !== 'TODOS' ? filtros.modo_entrega : undefined,
        id_sucursal_origen: filtros.id_sucursal_origen ? Number(filtros.id_sucursal_origen) : undefined,
        id_sucursal_destino: filtros.id_sucursal_destino ? Number(filtros.id_sucursal_destino) : undefined,
        monto_min: filtros.monto_min ? Number(filtros.monto_min) : undefined,
        monto_max: filtros.monto_max ? Number(filtros.monto_max) : undefined,
        limit: 100,
        offset: 0,
      }

      const res = await remesasService.buscarRemesasAvanzado(token, payloadFiltros)
      if (res?.exito) {
        setRemesas(res.remesas || [])
        setTotalRegistros(res.total || 0)
      } else {
        setErrorMsg(res?.mensaje || 'Error al ejecutar búsqueda de remesas.')
      }
    } catch (err) {
      console.error('Error al buscar remesas:', err)
      setErrorMsg(err.message || 'Error de conexión con el servidor.')
    } finally {
      setLoading(false)
    }
  }, [token, filtros])

  useEffect(() => {
    ejecutarBusqueda()
  }, []) // Búsqueda inicial automática al montar

  const handleInputChange = (field, value) => {
    setFiltros((prev) => ({ ...prev, [field]: value }))
  }

  const handleLimpiarFiltros = () => {
    setFiltros({
      codigo_remesa: '',
      busqueda_cliente: '',
      fecha_inicio: '',
      fecha_fin: '',
      estado: 'TODOS',
      modo_entrega: 'TODOS',
      id_sucursal_origen: '',
      id_sucursal_destino: '',
      monto_min: '',
      monto_max: '',
    })
  }

  // Atajos rápidos de fecha
  const aplicarAtajoFecha = (dias) => {
    const fin = new Date().toISOString().split('T')[0]
    let ini = ''
    if (dias === 0) {
      ini = fin
    } else if (dias === 1) {
      ini = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    } else if (dias === 7) {
      ini = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    } else if (dias === 'mes') {
      const now = new Date()
      ini = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
    }
    setFiltros((prev) => ({ ...prev, fecha_inicio: ini, fecha_fin: fin }))
  }

  // Exportar a Excel (CSV con cabecera BOM UTF-8) (RN-REM-09)
  const handleExportarExcel = () => {
    if (remesas.length === 0) {
      setErrorMsg('No hay remesas para exportar en la consulta actual.')
      return
    }
    setExportando(true)
    try {
      const exito = remesasService.exportarRemesasCSV(
        remesas,
        `historial_remesas_${new Date().toISOString().slice(0, 10)}.csv`
      )
      if (exito) {
        setExitoMsg('Archivo CSV/Excel generado y descargado exitosamente con codificación UTF-8.')
      }
    } catch (err) {
      console.error('Error al exportar:', err)
      setErrorMsg('Error al generar archivo para descarga: ' + err.message)
    } finally {
      setExportando(false)
    }
  }

  // Abrir modal de reactivación (RN-REM-07)
  const handleAbrirReactivar = (remesa) => {
    setRemesaSeleccionada(remesa)
    setMotivoReactivacion('')
    setErrorReactivar(null)
    setModalReactivarVisible(true)
  }

  // Confirmar reactivación de remesa vencida
  const handleConfirmarReactivacion = async (e) => {
    e.preventDefault()
    if (!remesaSeleccionada || !token) return
    if (!motivoReactivacion.trim()) {
      setErrorReactivar('Debes ingresar un motivo justificado para reactivar la remesa vencida.')
      return
    }

    setReactivando(true)
    setErrorReactivar(null)
    try {
      const res = await remesasService.reactivarRemesaVencida(
        token,
        remesaSeleccionada.id_remesa,
        motivoReactivacion.trim()
      )
      if (res?.exito) {
        setExitoMsg(`Remesa #${res.codigo_remesa} reactivada exitosamente a estado ${res.nuevo_estado}.`)
        setModalReactivarVisible(false)
        await ejecutarBusqueda()
      } else {
        setErrorReactivar(res?.mensaje || 'No se pudo reactivar la remesa.')
      }
    } catch (err) {
      console.error('Error al reactivar remesa:', err)
      setErrorReactivar(err.message || 'Error al conectar con la base de datos.')
    } finally {
      setReactivando(false)
    }
  }

  // Renderizador de Badge por Estado
  const renderBadgeEstado = (estado) => {
    switch (estado) {
      case 'REGISTRADA':
        return <CBadge color="warning" className="text-dark px-2 py-1">REGISTRADA</CBadge>
      case 'COBRADA_PARCIALMENTE':
        return <CBadge color="info" className="px-2 py-1">PARCIAL</CBadge>
      case 'COBRADA':
        return <CBadge color="success" className="px-2 py-1">COBRADA</CBadge>
      case 'ANULADA':
        return <CBadge color="danger" className="px-2 py-1">ANULADA</CBadge>
      case 'VENCIDA':
        return (
          <CBadge color="dark" className="px-2 py-1 fw-bold" title="Caducó tras 30 días calendario (RN-REM-07)">
            VENCIDA (30d)
          </CBadge>
        )
      default:
        return <CBadge color="secondary">{estado}</CBadge>
    }
  }

  // Definición de columnas de DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Código Giro',
        selector: (row) => row.codigo_remesa,
        sortable: true,
        width: '160px',
        cell: (row) => (
          <div>
            <span className="fw-bold font-monospace text-primary">{row.codigo_remesa}</span>
            <div className="small text-body-secondary" style={{ fontSize: '0.75rem' }}>
              {row.fecha_creacion ? new Date(row.fecha_creacion).toLocaleString() : ''}
            </div>
          </div>
        ),
      },
      {
        name: 'Remitente',
        selector: (row) => row.remitente?.nombre_completo,
        sortable: true,
        cell: (row) => (
          <div>
            <span className="fw-semibold text-body">{row.remitente?.nombre_completo}</span>
            <div className="small text-body-secondary">{row.remitente?.numero_documento}</div>
          </div>
        ),
      },
      {
        name: 'Beneficiario',
        selector: (row) => row.beneficiario?.nombre_completo,
        sortable: true,
        cell: (row) => (
          <div>
            <span className="fw-semibold text-body">{row.beneficiario?.nombre_completo}</span>
            <div className="small text-body-secondary">{row.beneficiario?.numero_documento}</div>
          </div>
        ),
      },
      {
        name: 'Ruta (Origen ➔ Destino)',
        selector: (row) => row.sucursal_origen_nombre,
        sortable: true,
        cell: (row) => (
          <div className="small">
            <span className="fw-semibold">{row.sucursal_origen_nombre}</span>
            <span className="text-body-secondary"> ➔ </span>
            <span className="fw-semibold text-info-emphasis">{row.sucursal_destino_nombre}</span>
            {row.sucursal_entrega_nombre && row.sucursal_entrega_nombre !== row.sucursal_destino_nombre && (
              <div className="text-success fw-semibold" style={{ fontSize: '0.72rem' }}>
                Entregado en: {row.sucursal_entrega_nombre} (Multisede)
              </div>
            )}
          </div>
        ),
      },
      {
        name: 'Monto & Comisión',
        selector: (row) => Number(row.monto || 0),
        sortable: true,
        cell: (row) => (
          <div>
            <span className="fw-bold text-success fs-6">
              {row.moneda === 'USD' ? `$ ${Number(row.monto).toFixed(2)}` : formatMoneySoles(row.monto)}
            </span>
            <div className="small text-body-secondary" style={{ fontSize: '0.72rem' }}>
              Comisión: {formatMoneySoles(row.comision)}
            </div>
          </div>
        ),
      },
      {
        name: 'Medio',
        selector: (row) => row.modo_entrega,
        sortable: true,
        width: '130px',
        cell: (row) => (
          <span className="badge bg-secondary-subtle text-secondary-emphasis">
            {row.modo_entrega}
          </span>
        ),
      },
      {
        name: 'Estado',
        selector: (row) => row.estado,
        sortable: true,
        width: '130px',
        cell: (row) => renderBadgeEstado(row.estado),
      },
      {
        name: 'Acciones',
        width: '120px',
        center: true,
        cell: (row) => (
          <div>
            {row.estado === 'VENCIDA' && esAdminOSupervisor && (
              <CButton
                color="warning"
                size="sm"
                variant="outline"
                onClick={() => handleAbrirReactivar(row)}
                className="d-flex align-items-center gap-1 py-0 px-2 fw-semibold"
                title="Reactivar remesa vencida (RN-REM-07)"
              >
                <CIcon icon={cilLockUnlocked} size="sm" />
                Reactivar
              </CButton>
            )}
          </div>
        ),
      },
    ],
    [esAdminOSupervisor]
  )

  // Componente expandible para detalles
  const ExpandedComponent = ({ data }) => {
    const r = data
    return (
      <FilaExpandibleGenerica>
        <CRow className="g-3">
          {/* Fracciones si las tiene */}
          {r.fracciones && r.fracciones.length > 0 && (
            <CCol md={6}>
              <div className="fw-bold small text-body mb-2 d-flex align-items-center gap-1">
                <CIcon icon={cilHistory} className="text-primary" />
                Fracciones de Pago ({r.fracciones.length} partes):
              </div>
              <CTable bordered small hover className="mb-0 text-center" style={{ fontSize: '0.78rem' }}>
                <CTableHead color="light">
                  <CTableRow>
                    <CTableHeaderCell>Parte</CTableHeaderCell>
                    <CTableHeaderCell>Monto</CTableHeaderCell>
                    <CTableHeaderCell>Estado</CTableHeaderCell>
                    <CTableHeaderCell>Fecha de Pago</CTableHeaderCell>
                  </CTableRow>
                </CTableHead>
                <CTableBody>
                  {r.fracciones.map((f) => (
                    <CTableRow key={f.id_fraccion}>
                      <CTableDataCell className="fw-bold">Parte #{f.numero_parte}</CTableDataCell>
                      <CTableDataCell className="fw-bold text-success">{formatMoneySoles(f.monto)}</CTableDataCell>
                      <CTableDataCell>
                        <CBadge color={f.estado === 'PAGADO' ? 'success' : 'warning'}>{f.estado}</CBadge>
                      </CTableDataCell>
                      <CTableDataCell className="text-body-secondary">
                        {f.fecha_pago ? new Date(f.fecha_pago).toLocaleString() : '-'}
                      </CTableDataCell>
                    </CTableRow>
                  ))}
                </CTableBody>
              </CTable>
            </CCol>
          )}

          {/* Vouchers y Comprobantes */}
          <CCol md={r.fracciones && r.fracciones.length > 0 ? 6 : 12}>
            <div className="fw-bold small text-body mb-2 d-flex align-items-center gap-1">
              <CIcon icon={cilFile} className="text-info" />
              Documentos y Comprobantes Adjuntos:
            </div>

            {/* Comprobantes Fiscales */}
            {r.comprobantes && r.comprobantes.length > 0 ? (
              <div className="mb-2">
                <span className="small text-body-secondary fw-semibold">Comprobantes Electrónicos:</span>
                <div className="d-flex flex-wrap gap-2 mt-1">
                  {r.comprobantes.map((c) => (
                    <CBadge key={c.id_comprobante} color="info" className="p-2 fs-8">
                      {c.tipo_comprobante} {c.serie_numero} ({formatMoneySoles(c.total)}) - {c.estado}
                    </CBadge>
                  ))}
                </div>
              </div>
            ) : (
              <div className="small text-body-secondary mb-2">Sin comprobante fiscal emitido.</div>
            )}

            {/* Vouchers */}
            {r.vouchers && r.vouchers.length > 0 && (
              <div className="mt-2">
                <span className="small text-body-secondary fw-semibold">Vouchers Adjuntos:</span>
                <div className="d-flex gap-2 mt-1">
                  {r.vouchers.map((v) => (
                    <CButton
                      key={v.id_voucher}
                      size="sm"
                      color="secondary"
                      variant="outline"
                      onClick={() => {
                        setVoucherUrl(v.url)
                        setModalVoucherVisible(true)
                      }}
                      className="d-flex align-items-center gap-1"
                    >
                      <CIcon icon={cilImage} />
                      Ver Voucher ({v.tipo || 'Operación'})
                    </CButton>
                  ))}
                </div>
              </div>
            )}

            {/* Auditoría y Observaciones */}
            <div className="mt-3 pt-2 border-top small text-body-secondary">
              <div>
                Registrado por: <strong>{r.creado_por_nombre || '-'}</strong>
                {r.entregado_por_nombre && <span> | Entregado por: <strong>{r.entregado_por_nombre}</strong></span>}
              </div>
              {r.observacion && (
                <div className="mt-1 p-2 bg-body-tertiary rounded font-monospace" style={{ fontSize: '0.75rem', whiteSpace: 'pre-wrap' }}>
                  {r.observacion}
                </div>
              )}
            </div>
          </CCol>
        </CRow>
      </FilaExpandibleGenerica>
    )
  }

  return (
    <div>
      {/* Alertas */}
      {errorMsg && (
        <CAlert color="danger" dismissible onClose={() => setErrorMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilWarning} />
          <span>{errorMsg}</span>
        </CAlert>
      )}

      {exitoMsg && (
        <CAlert color="success" dismissible onClose={() => setExitoMsg(null)} className="d-flex align-items-center gap-2 mb-3">
          <CIcon icon={cilCheckCircle} />
          <span>{exitoMsg}</span>
        </CAlert>
      )}

      {/* Panel de Filtros Colapsable */}
      <CardGenerico
        title="Filtros de Búsqueda Avanzada"
        subtitle="Consulta multicriterio paginada por código, clientes, sedes, estados y montos (RN-REM-09)."
        icon={cilFilter}
        className="shadow-sm mb-4"
        headerActions={
          <div className="d-flex gap-2">
            <CButton
              color="secondary"
              variant="outline"
              size="sm"
              onClick={handleLimpiarFiltros}
              disabled={loading}
            >
              Limpiar
            </CButton>
            <CButton
              color="success"
              variant="outline"
              size="sm"
              onClick={handleExportarExcel}
              disabled={loading || exportando || remesas.length === 0}
              className="d-flex align-items-center gap-1 text-success"
              title="Descargar set filtrado en CSV/Excel con codificación UTF-8 BOM"
            >
              <CIcon icon={cilCloudDownload} />
              Exportar Excel
            </CButton>
          </div>
        }
      >
        <CForm
          onSubmit={(e) => {
            e.preventDefault()
            ejecutarBusqueda()
          }}
        >
          <CRow className="g-2">
            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Código de Remesa:</CFormLabel>
              <CFormInput
                size="sm"
                placeholder="Ej. REM-202611-0001"
                value={filtros.codigo_remesa}
                onChange={(e) => handleInputChange('codigo_remesa', e.target.value)}
              />
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">DNI / Nombre Cliente:</CFormLabel>
              <CFormInput
                size="sm"
                placeholder="Remitente o Beneficiario..."
                value={filtros.busqueda_cliente}
                onChange={(e) => handleInputChange('busqueda_cliente', e.target.value)}
              />
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Estado:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.estado}
                onChange={(e) => handleInputChange('estado', e.target.value)}
              >
                <option value="TODOS">Todos los Estados</option>
                <option value="REGISTRADA">REGISTRADA (Pendiente)</option>
                <option value="COBRADA_PARCIALMENTE">PARCIAL (Cobrada Parcial)</option>
                <option value="COBRADA">COBRADA (Completada)</option>
                <option value="ANULADA">ANULADA</option>
                <option value="VENCIDA">VENCIDA (Más de 30 días)</option>
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Modo de Entrega:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.modo_entrega}
                onChange={(e) => handleInputChange('modo_entrega', e.target.value)}
              >
                <option value="TODOS">Todos los Modos</option>
                <option value="EFECTIVO">EFECTIVO</option>
                <option value="CUENTA_BANCARIA">CUENTA BANCARIA</option>
                <option value="BILLETERA_DIGITAL">BILLETERA DIGITAL</option>
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Sucursal Origen:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.id_sucursal_origen}
                onChange={(e) => handleInputChange('id_sucursal_origen', e.target.value)}
              >
                <option value="">Todas las Sedes Origen</option>
                {sucursales.map((s) => (
                  <option key={s.id_sucursal} value={s.id_sucursal}>
                    {s.nombre}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Sucursal Destino:</CFormLabel>
              <CFormSelect
                size="sm"
                value={filtros.id_sucursal_destino}
                onChange={(e) => handleInputChange('id_sucursal_destino', e.target.value)}
              >
                <option value="">Todas las Sedes Destino</option>
                {sucursales.map((s) => (
                  <option key={s.id_sucursal} value={s.id_sucursal}>
                    {s.nombre}
                  </option>
                ))}
              </CFormSelect>
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Fecha Desde:</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={filtros.fecha_inicio}
                onChange={(e) => handleInputChange('fecha_inicio', e.target.value)}
              />
            </CCol>

            <CCol md={3}>
              <CFormLabel className="small fw-semibold text-body">Fecha Hasta:</CFormLabel>
              <CFormInput
                type="date"
                size="sm"
                value={filtros.fecha_fin}
                onChange={(e) => handleInputChange('fecha_fin', e.target.value)}
              />
            </CCol>
          </CRow>

          {/* Atajos y Botón de Búsqueda */}
          <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 pt-2 border-top">
            <div className="d-flex align-items-center gap-2">
              <span className="small text-body-secondary">Atajos de Fecha:</span>
              <CButtonGroup size="sm">
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha(0)}>
                  Hoy
                </CButton>
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha(1)}>
                  Ayer
                </CButton>
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha(7)}>
                  7 días
                </CButton>
                <CButton color="secondary" variant="outline" onClick={() => aplicarAtajoFecha('mes')}>
                  Este mes
                </CButton>
              </CButtonGroup>
            </div>

            <CButton
              color="primary"
              size="sm"
              type="submit"
              disabled={loading}
              className="d-flex align-items-center gap-1 px-4"
            >
              {loading ? <CSpinner size="sm" /> : <CIcon icon={cilSearch} />}
              Buscar
            </CButton>
          </div>
        </CForm>
      </CardGenerico>

      {/* Grilla de Resultados */}
      <CardGenerico
        title="Historial de Remesas Encontradas"
        subtitle={`Total de registros encontrados: ${totalRegistros} remesas.`}
        icon={cilHistory}
        className="shadow-sm"
      >
        <DataTableGenerico
          data={remesas}
          columns={columns}
          cargando={loading}
          expandableRows
          expandableRowsComponent={ExpandedComponent}
          noDataText="No se encontraron remesas con los filtros aplicados."
        />
      </CardGenerico>

      {/* Modal de Reactivación de Remesa Vencida (RN-REM-07) */}
      <CModal
        visible={modalReactivarVisible}
        onClose={() => setModalReactivarVisible(false)}
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle className="fs-6 d-flex align-items-center gap-2">
            <CIcon icon={cilLockUnlocked} className="text-warning" />
            Reactivación de Remesa Vencida (RN-REM-07)
          </CModalTitle>
        </CModalHeader>

        <CForm onSubmit={handleConfirmarReactivacion}>
          <CModalBody>
            <p className="small text-body-secondary mb-3">
              Esta remesa superó los <strong>30 días calendario</strong> de caducidad y se encuentra bloqueada en ventanilla.
              Como supervisor o administrador, puedes autorizar su reactivación registrando la justificación auditada.
            </p>

            {remesaSeleccionada && (
              <div className="bg-body-secondary p-3 rounded mb-3 small">
                <div><strong>Código:</strong> {remesaSeleccionada.codigo_remesa}</div>
                <div><strong>Remitente:</strong> {remesaSeleccionada.remitente?.nombre_completo}</div>
                <div><strong>Beneficiario:</strong> {remesaSeleccionada.beneficiario?.nombre_completo}</div>
                <div><strong>Monto:</strong> {formatMoneySoles(remesaSeleccionada.monto)}</div>
                <div><strong>Fecha Emisión:</strong> {new Date(remesaSeleccionada.fecha_creacion).toLocaleString()}</div>
              </div>
            )}

            {errorReactivar && (
              <CAlert color="danger" className="py-2 small mb-3">
                {errorReactivar}
              </CAlert>
            )}

            <div className="mb-2">
              <CFormLabel htmlFor="motivoReactivacion" className="small fw-semibold text-body">
                Motivo de Reactivación (Obligatorio):
              </CFormLabel>
              <CFormInput
                id="motivoReactivacion"
                type="text"
                placeholder="Ej. Solicitud expresa del remitente por viaje prolongado..."
                value={motivoReactivacion}
                onChange={(e) => setMotivoReactivacion(e.target.value)}
                required
                disabled={reactivando}
                autoFocus
              />
            </div>
          </CModalBody>

          <CModalFooter>
            <CButton
              color="secondary"
              variant="ghost"
              onClick={() => setModalReactivarVisible(false)}
              disabled={reactivando}
            >
              Cancelar
            </CButton>
            <CButton
              color="warning"
              type="submit"
              disabled={reactivando || !motivoReactivacion.trim()}
              className="d-flex align-items-center gap-2"
            >
              {reactivando ? <CSpinner size="sm" /> : <CIcon icon={cilLockUnlocked} />}
              Confirmar Reactivación
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* Modal de Vista Previa de Voucher */}
      <CModal
        visible={modalVoucherVisible}
        onClose={() => setModalVoucherVisible(false)}
        alignment="center"
        size="lg"
      >
        <CModalHeader>
          <CModalTitle className="fs-6 d-flex align-items-center gap-2">
            <CIcon icon={cilImage} className="text-info" />
            Comprobante / Voucher de Remesa
          </CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center p-3">
          {voucherUrl ? (
            <img
              src={voucherUrl}
              alt="Voucher Remesa"
              className="img-fluid rounded border shadow-sm"
              style={{ maxHeight: '70vh' }}
            />
          ) : (
            <div className="text-body-secondary small py-4">No se pudo cargar la imagen del voucher.</div>
          )}
        </CModalBody>
      </CModal>
    </div>
  )
}

export default TabBusquedaHistorialRemesas

