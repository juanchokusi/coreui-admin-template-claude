import React, { useState, useEffect, useMemo, useCallback } from 'react'
import PropTypes from 'prop-types'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  CCloseButton,
  COffcanvasBody,
  CBadge,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CImage,
  CAlert,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCalendar } from '@coreui/icons'
import DataTableGenerico, { RenderCeldaMedia } from '../../components/common/DataTableGenerico'
import { cajaService } from '../../services/cajaService'
import { formatMoneySoles } from '../../utils/validaciones'

const NOMBRES_MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/**
 * Genera todos los días calendario del mes de una fecha 'YYYY-MM-DD' como respaldo
 * garantizando que siempre se listen del día 01 al último día del mes (28/29/30/31).
 */
const generarDiasCalendarioMes = (fechaStr) => {
  const partes = (fechaStr || '').split('-')
  const anio = Number(partes[0]) || new Date().getFullYear()
  const mes = Number(partes[1]) || new Date().getMonth() + 1
  const ultimoDia = new Date(anio, mes, 0).getDate()

  const dias = []
  const mesPad = String(mes).padStart(2, '0')
  for (let d = 1; d <= ultimoDia; d++) {
    const diaPad = String(d).padStart(2, '0')
    dias.push({
      fecha: `${anio}-${mesPad}-${diaPad}`,
      id_caja: null,
      saldo_inicial: 0,
      saldo_final: 0,
      estado: 'SIN APERTURA',
      voucher_url: null,
    })
  }
  return dias
}

const formatearFechaCorta = (fechaIso) => {
  if (!fechaIso) return '-'
  const limpia = String(fechaIso).substring(0, 10)
  const partes = limpia.split('-')
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`
  }
  return limpia
}

const PanelHistorialCajasMes = ({
  visible,
  setVisible,
  token,
  fechaSeleccionada,
  idSucursal = null,
  idCajaReferencia = null,
  nombreSucursal = '',
  nombreCajero = '',
}) => {
  const [registrosMes, setRegistrosMes] = useState([])
  const [cargando, setCargando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [voucherSeleccionado, setVoucherSeleccionado] = useState(null)
  const [modalVoucherVisible, setModalVoucherVisible] = useState(false)

  // Extraer nombre del mes y año a partir de la fecha seleccionada en la vista principal
  const etiquetaMesAnio = useMemo(() => {
    const partes = (fechaSeleccionada || '').split('-')
    const anio = Number(partes[0]) || new Date().getFullYear()
    const mesIdx = (Number(partes[1]) || new Date().getMonth() + 1) - 1
    const nombreMes = NOMBRES_MESES[mesIdx] || 'Mes'
    return `${nombreMes} ${anio}`
  }, [fechaSeleccionada])

  const cargarResumenMes = useCallback(async () => {
    if (!token || !visible) return

    const baseCalendario = generarDiasCalendarioMes(fechaSeleccionada)
    try {
      setCargando(true)
      setErrorMsg('')
      const data = await cajaService.listarResumenCajasMes(
        token,
        fechaSeleccionada,
        idSucursal,
        idCajaReferencia
      )

      if (Array.isArray(data) && data.length > 0) {
        // Normalizar con el calendario completo del mes por si algún día faltara
        const mapaPorFecha = new Map()
        data.forEach((item) => {
          const clave = String(item.fecha || '').substring(0, 10)
          if (clave) mapaPorFecha.set(clave, item)
        })

        const fusionado = baseCalendario.map((diaBase) => {
          const encontrado = mapaPorFecha.get(diaBase.fecha)
          if (!encontrado) return diaBase
          return {
            fecha: diaBase.fecha,
            id_caja: encontrado.id_caja ?? null,
            saldo_inicial: Number(encontrado.saldo_inicial ?? 0),
            saldo_final: Number(encontrado.saldo_final ?? 0),
            estado: encontrado.estado || 'SIN APERTURA',
            voucher_url: encontrado.voucher_url || null,
          }
        })
        setRegistrosMes(fusionado)
      } else {
        setRegistrosMes(baseCalendario)
      }
    } catch (err) {
      console.error('Error cargando resumen mensual de cajas:', err)
      setErrorMsg('No se pudo obtener el resumen mensual desde el servidor. Mostrando calendario base.')
      setRegistrosMes(baseCalendario)
    } finally {
      setCargando(false)
    }
  }, [token, visible, fechaSeleccionada, idSucursal, idCajaReferencia])

  useEffect(() => {
    if (visible) {
      cargarResumenMes()
    }
  }, [visible, cargarResumenMes])

  const columnas = useMemo(
    () => [
      {
        name: 'Fecha',
        selector: (row) => row.fecha,
        width: '108px',
        compact: true,
        cell: (row) => {
          const esFechaActiva = row.fecha === fechaSeleccionada
          return (
            <span className={`small ${esFechaActiva ? 'fw-bold text-primary' : 'fw-semibold'}`}>
              {formatearFechaCorta(row.fecha)}
            </span>
          )
        },
      },
      {
        name: 'Saldo Inicial',
        selector: (row) => Number(row.saldo_inicial || 0),
        right: true,
        width: '120px',
        compact: true,
        cell: (row) => (
          <span className={`small ${row.estado === 'SIN APERTURA' ? 'text-muted' : 'fw-semibold'}`}>
            {formatMoneySoles(Number(row.saldo_inicial || 0))}
          </span>
        ),
      },
      {
        name: 'Saldo Final',
        selector: (row) => Number(row.saldo_final || 0),
        right: true,
        width: '120px',
        compact: true,
        cell: (row) => (
          <span
            className={`small ${
              row.estado === 'SIN APERTURA'
                ? 'text-muted'
                : row.estado === 'ABIERTA'
                  ? 'fw-bold text-info'
                  : 'fw-bold text-success'
            }`}
          >
            {formatMoneySoles(Number(row.saldo_final || 0))}
          </span>
        ),
      },
      {
        name: 'Estado',
        selector: (row) => row.estado,
        center: true,
        width: '125px',
        compact: true,
        cell: (row) => {
          let color = 'secondary'
          if (row.estado === 'CERRADA') color = 'success'
          else if (row.estado === 'ABIERTA') color = 'info'

          return (
            <CBadge color={color} className="small">
              {row.estado}
            </CBadge>
          )
        },
      },
      {
        name: 'Miniatura',
        center: true,
        width: '90px',
        compact: true,
        cell: (row) => (
          <RenderCeldaMedia
            url={row.voucher_url}
            placeholderText="-"
            onClick={() => {
              if (row.voucher_url) {
                setVoucherSeleccionado(row.voucher_url)
                setModalVoucherVisible(true)
              }
            }}
          />
        ),
      },
    ],
    [fechaSeleccionada]
  )

  return (
    <>
      <COffcanvas
        placement="end"
        visible={visible}
        onHide={() => setVisible(false)}
        style={{ minWidth: '380px', width: '52vw', maxWidth: '680px' }}
      >
        <COffcanvasHeader className="border-bottom d-flex justify-content-between align-items-center">
          <div>
            <COffcanvasTitle className="fs-5 fw-bold d-flex align-items-center gap-2">
              <CIcon icon={cilCalendar} className="text-primary" />
              <span>Resumen Mensual de Cajas</span>
              <CBadge color="primary" className="small">
                {etiquetaMesAnio}
              </CBadge>
            </COffcanvasTitle>
            <div className="small text-muted mt-1">
              Sucursal: <strong>{nombreSucursal || 'Sede actual'}</strong>
              {nombreCajero && (
                <>
                  {' '}
                  | Cajero: <strong>{nombreCajero}</strong>
                </>
              )}
            </div>
          </div>
          <CCloseButton className="text-reset" onClick={() => setVisible(false)} />
        </COffcanvasHeader>

        <COffcanvasBody className="p-3">
          {errorMsg && (
            <CAlert color="warning" className="py-2 small mb-3">
              {errorMsg}
            </CAlert>
          )}

          <DataTableGenerico
            columns={columnas}
            data={registrosMes}
            cargando={cargando}
            pagination
            paginationPerPage={31}
            paginationRowsPerPageOptions={[15, 31]}
            dense
            noDataText="No hay días para mostrar en este mes."
          />
        </COffcanvasBody>
      </COffcanvas>

      {/* Modal Visor de Miniatura / Voucher de Cierre */}
      <CModal
        visible={modalVoucherVisible}
        onClose={() => {
          setModalVoucherVisible(false)
          setVoucherSeleccionado(null)
        }}
        size="lg"
        alignment="center"
      >
        <CModalHeader>
          <CModalTitle>Sustento / Voucher de Cierre de Caja</CModalTitle>
        </CModalHeader>
        <CModalBody className="text-center p-0">
          {voucherSeleccionado && voucherSeleccionado.toLowerCase().endsWith('.pdf') ? (
            <iframe
              src={voucherSeleccionado}
              width="100%"
              style={{ height: '80vh', border: 'none' }}
              title="Voucher Cierre PDF"
            />
          ) : (
            voucherSeleccionado && (
              <div className="p-3">
                <CImage
                  src={voucherSeleccionado}
                  alt="Voucher Cierre de Caja"
                  className="img-fluid border rounded"
                  style={{ maxHeight: '75vh', objectFit: 'contain' }}
                />
              </div>
            )
          )}
        </CModalBody>
      </CModal>
    </>
  )
}

PanelHistorialCajasMes.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  token: PropTypes.string,
  fechaSeleccionada: PropTypes.string,
  idSucursal: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  idCajaReferencia: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  nombreSucursal: PropTypes.string,
  nombreCajero: PropTypes.string,
}

export default PanelHistorialCajasMes

