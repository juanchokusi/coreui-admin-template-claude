import React, { useState, useEffect, useCallback } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CNav,
  CNavItem,
  CNavLink,
  CButton,
  CSpinner,
  CBadge,
  CInputGroup,
  CInputGroupText,
  CFormInput,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPrint, cilCloudDownload, cilSend, cilReload } from '@coreui/icons'
import { PDFViewer, pdf } from '@react-pdf/renderer'
import ComprobantePDF from './ComprobantePDF'
import { facturacionService } from '../../services/facturacionService'
import { generarQrBase64 } from '../../components/common/tickets/qrSunatHelper'
import { construirCadenaQrSunat, formatMoneyDivisa } from '../../utils/validaciones'
import { useSession } from '../../hooks/useSession'

const DEFAULT_TICKET_CONFIG = {
  logo_1_url: '',
  empresa_nombre: 'AGENCIA DE REMESAS',
  empresa_mensaje: '',
  agencia_info: '',
  msj_sec_7: '',
  msj_sec_8: '',
  visibilidad_secciones: {
    mostrar_logo: true,
    mostrar_empresa_nombre: true,
    mostrar_mensaje_empresa: true,
    mostrar_agencia_info: true,
    mostrar_msj_sec_7: true,
    mostrar_msj_sec_8: true,
    mostrar_firma_huella: false,
    mostrar_auditoria: true,
  },
}

const fusionarPlantillaTicket = (plantillaRaw, empresa = {}, comprobante = {}) => {
  const globalData = plantillaRaw?.globalData || {}
  const branchData = plantillaRaw?.branchData || {}

  return {
    logo_1_url: branchData.logo_1_url || globalData.logo_1_url || empresa.logo_url || '',
    empresa_nombre:
      branchData.empresa_nombre ||
      globalData.empresa_nombre ||
      empresa.razon_social ||
      DEFAULT_TICKET_CONFIG.empresa_nombre,
    empresa_mensaje: branchData.empresa_mensaje || globalData.empresa_mensaje || '',
    agencia_info:
      branchData.agencia_info ||
      globalData.agencia_info ||
      [
        comprobante.sucursal_nombre ? `Sucursal: ${comprobante.sucursal_nombre}` : null,
        comprobante.sucursal_direccion || empresa.direccion
          ? `Dir: ${comprobante.sucursal_direccion || empresa.direccion}`
          : null,
        comprobante.sucursal_telefono || empresa.telefono
          ? `Telf: ${comprobante.sucursal_telefono || empresa.telefono}`
          : null,
      ]
        .filter(Boolean)
        .join('\n'),
    msj_sec_7: branchData.msj_sec_7 || globalData.msj_sec_7 || '',
    msj_sec_8: branchData.msj_sec_8 || globalData.msj_sec_8 || '',
    visibilidad_secciones: {
      ...DEFAULT_TICKET_CONFIG.visibilidad_secciones,
      ...(globalData.visibilidad_secciones || {}),
      ...(branchData.visibilidad_secciones || {}),
    },
  }
}

const ModalImprimirComprobante = ({ visible, onClose, idComprobante }) => {
  const { token } = useSession()
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState(null)
  const [formato, setFormato] = useState('ticket80') // 'ticket80' | 'a4'
  const [comprobante, setComprobante] = useState(null)
  const [detalles, setDetalles] = useState([])
  const [empresa, setEmpresa] = useState({})
  const [configTicket, setConfigTicket] = useState(DEFAULT_TICKET_CONFIG)
  const [qrBase64, setQrBase64] = useState(null)
  const [telefonoWhatsapp, setTelefonoWhatsapp] = useState('')

  const cargarDetalle = useCallback(async () => {
    if (!idComprobante) return
    setLoading(true)
    setError(null)
    try {
      const res = await facturacionService.obtenerComprobanteDetalle(token, idComprobante)
      const comp = res?.comprobante || null
      const dets = res?.detalles || []
      const emp = res?.empresa || {}
      const plantilla = fusionarPlantillaTicket(res?.plantilla_ticket, emp, comp || {})

      setComprobante(comp)
      setDetalles(dets)
      setEmpresa(emp)
      setConfigTicket(plantilla)
      setTelefonoWhatsapp(String(comp?.cliente_telefono || '').replace(/\D/g, ''))

      if (comp && comp.es_fiscal && String(comp.codigo_sunat || '00') !== '00') {
        const cadenaQr = construirCadenaQrSunat(comp, emp)
        const qrImg = await generarQrBase64(cadenaQr)
        setQrBase64(qrImg)
      } else {
        setQrBase64(null)
      }
    } catch (err) {
      setError(err.message || 'No se pudo cargar el detalle del comprobante.')
    } finally {
      setLoading(false)
    }
  }, [idComprobante, token])

  useEffect(() => {
    if (visible && idComprobante) {
      cargarDetalle()
    }
  }, [visible, idComprobante, cargarDetalle])

  const handleDescargarPdf = async () => {
    if (!comprobante) return
    setDownloading(true)
    try {
      const blob = await pdf(
        <ComprobantePDF
          comprobante={comprobante}
          detalles={detalles}
          empresa={empresa}
          configTicket={configTicket}
          qrBase64={qrBase64}
          formato={formato}
        />,
      ).toBlob()

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      const sufijo = formato === 'a4' ? 'A4' : '80mm'
      link.href = url
      link.download = `${comprobante.serie}-${comprobante.correlativo}_${sufijo}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Error al descargar PDF:', err)
    } finally {
      setDownloading(false)
    }
  }

  const handleCompartirWhatsapp = () => {
    if (!comprobante) return
    const digitos = String(telefonoWhatsapp || '').replace(/\D/g, '')
    const fonoDestino = digitos.length === 9 ? `51${digitos}` : digitos

    const Lineas = [
      `*${empresa?.razon_social || 'COMPROBANTE DE PAGO'}*`,
      empresa?.ruc ? `RUC: ${empresa.ruc}` : null,
      `--------------------------------`,
      `*Tipo:* ${comprobante.tipo_comprobante_nombre || 'Comprobante'}`,
      `*Número:* ${comprobante.serie}-${comprobante.correlativo}`,
      `*Fecha:* ${comprobante.fecha_emision} ${comprobante.hora_emision || ''}`,
      `*Cliente:* ${comprobante.cliente_denominacion || '-'} (${comprobante.cliente_tipo_documento || 'DOC'}: ${comprobante.cliente_numero_documento || '-'})`,
      comprobante.codigo_remesa ? `*Cód. Remesa:* ${comprobante.codigo_remesa}` : null,
      `*Importe Total:* ${formatMoneyDivisa(comprobante.monto_total, comprobante.moneda)}`,
      `*Estado:* ${comprobante.estado}`,
    ].filter(Boolean)

    const textoEncoded = encodeURIComponent(Lineas.join('\n'))
    const urlWa = fonoDestino
      ? `https://wa.me/${fonoDestino}?text=${textoEncoded}`
      : `https://wa.me/?text=${textoEncoded}`

    window.open(urlWa, '_blank', 'noopener,noreferrer')
  }

  return (
    <CModal
      visible={visible}
      onClose={onClose}
      size="xl"
      alignment="center"
      backdrop="static"
    >
      <CModalHeader className="bg-body-tertiary text-body">
        <CModalTitle className="d-flex align-items-center gap-2">
          <CIcon icon={cilPrint} className="text-primary" />
          <span>
            Comprobante {comprobante ? `${comprobante.serie}-${comprobante.correlativo}` : ''}
          </span>
          {comprobante?.tipo_comprobante_nombre && (
            <CBadge color={comprobante.es_fiscal ? 'primary' : 'secondary'}>
              {comprobante.tipo_comprobante_nombre}
            </CBadge>
          )}
          {comprobante?.estado === 'ANULADO' && <CBadge color="danger">ANULADO</CBadge>}
        </CModalTitle>
      </CModalHeader>

      <CModalBody className="p-3">
        {!loading && !error && comprobante && (
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <CNav variant="pills" className="bg-body-tertiary p-1 rounded border">
              <CNavItem>
                <CNavLink
                  active={formato === 'ticket80'}
                  onClick={() => setFormato('ticket80')}
                  style={{ cursor: 'pointer', fontWeight: 600 }}
                >
                  🧾 Ticket Térmico 80 mm
                </CNavLink>
              </CNavItem>
              <CNavItem>
                <CNavLink
                  active={formato === 'a4'}
                  onClick={() => setFormato('a4')}
                  style={{ cursor: 'pointer', fontWeight: 600 }}
                >
                  📄 Formato A4 Corporativo
                </CNavLink>
              </CNavItem>
            </CNav>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <CInputGroup size="sm" style={{ maxWidth: '280px' }}>
                <CInputGroupText className="bg-body-tertiary text-body">WhatsApp</CInputGroupText>
                <CFormInput
                  type="text"
                  placeholder="Celular (ej. 999888777)"
                  value={telefonoWhatsapp}
                  onChange={(e) => setTelefonoWhatsapp(e.target.value.replace(/\D/g, ''))}
                  maxLength={12}
                />
                <CButton
                  color="success"
                  className="text-white"
                  onClick={handleCompartirWhatsapp}
                  title="Enviar resumen por WhatsApp (RN-FAC-25)"
                >
                  <CIcon icon={cilSend} className="me-1" />
                  Enviar
                </CButton>
              </CInputGroup>

              <CButton
                color="primary"
                size="sm"
                variant="outline"
                disabled={downloading}
                onClick={handleDescargarPdf}
              >
                <CIcon icon={cilCloudDownload} className="me-1" />
                {downloading ? 'Generando...' : `Descargar PDF (${formato === 'a4' ? 'A4' : '80mm'})`}
              </CButton>
            </div>
          </div>
        )}

        {loading && (
          <div
            className="d-flex flex-column justify-content-center align-items-center"
            style={{ height: '60vh' }}
          >
            <CSpinner color="primary" />
            <span className="mt-3 text-body-secondary fw-semibold">
              Preparando representación impresa del comprobante...
            </span>
          </div>
        )}

        {error && (
          <div className="alert alert-danger my-4 text-center">
            <div className="fw-bold mb-2">Error al cargar el comprobante</div>
            <div className="mb-3">{error}</div>
            <CButton color="danger" variant="outline" size="sm" onClick={cargarDetalle}>
              <CIcon icon={cilReload} className="me-1" />
              Reintentar
            </CButton>
          </div>
        )}

        {!loading && !error && comprobante && (
          <div
            style={{
              height: '66vh',
              minHeight: '480px',
              width: '100%',
              borderRadius: '6px',
              overflow: 'hidden',
              border: '1px solid var(--cui-border-color)',
            }}
          >
            <PDFViewer
              key={`${formato}-${comprobante.id_comprobante}-${qrBase64 ? 'qr' : 'noqr'}`}
              width="100%"
              height="100%"
              showToolbar={true}
              style={{ border: 'none', width: '100%', height: '100%' }}
            >
              <ComprobantePDF
                comprobante={comprobante}
                detalles={detalles}
                empresa={empresa}
                configTicket={configTicket}
                qrBase64={qrBase64}
                formato={formato}
              />
            </PDFViewer>
          </div>
        )}
      </CModalBody>

      <CModalFooter className="bg-body-tertiary">
        <CButton color="secondary" variant="outline" onClick={onClose}>
          Cerrar
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default ModalImprimirComprobante

