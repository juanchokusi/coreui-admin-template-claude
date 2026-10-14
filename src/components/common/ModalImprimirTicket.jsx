import React, { useState, useEffect } from 'react';
import { 
  CModal, 
  CModalBody, 
  CModalHeader, 
  CModalTitle, 
  CSpinner, 
  CNav, 
  CNavItem, 
  CNavLink, 
  CBadge,
  CButton
} from '@coreui/react';
import CIcon from '@coreui/icons-react';
import { cilPrint } from '@coreui/icons';
import { PDFViewer } from '@react-pdf/renderer';
import TicketPDF from './TicketPDF';
import { getTicketConfig, getTiposComprobante } from '../../services/ticketConfigService';
import { remesasService } from '../../services/remesasService';
import { useSession } from '../../hooks/useSession';

const ModalImprimirTicket = ({ visible, onClose, idRemesa, idFraccion, tipoTicket, tipoComprobante }) => {
  const { token, id_empresa: sessionCompanyId, id_sucursal: sessionBranchId } = useSession();
  const [loading, setLoading] = useState(false);
  const [configCliente, setConfigCliente] = useState(null);
  const [configControl, setConfigControl] = useState(null);
  const [remesa, setRemesa] = useState(null);
  const [error, setError] = useState(null);
  const [vistaActiva, setVistaActiva] = useState('ambos'); // 'ambos' | 'cliente' | 'control_interno'

  useEffect(() => {
    if (visible && idRemesa) {
      setVistaActiva('ambos');
      cargarDatos();
    }
  }, [visible, idRemesa, idFraccion]);

  const cargarDatos = async () => {
    setLoading(true);
    setError(null);

    try {
      const rem = await remesasService.obtenerDatosTicketRemesa(token, idRemesa);
      if (!rem) throw new Error('No se encontró la información de la remesa.');

      // Determinar IDs de empresa y sucursal efectivos
      const targetEmpresa = rem.id_empresa || sessionCompanyId;
      const targetSucursal = rem.id_sucursal_entrega || rem.id_sucursal_origen || sessionBranchId;

      // Evaluar si corresponde a un flujo de entrega (pago total, parcial o estado cobrada)
      const tipoLower = (tipoTicket || tipoComprobante || rem.tipo_comprobante_nombre || '').toLowerCase();
      const esEntregaFlujo = Boolean(
        idFraccion ||
        tipoLower.includes('entrega') ||
        tipoLower.includes('pago') ||
        tipoLower.includes('liquidacion') ||
        tipoLower.includes('liquidación') ||
        rem.estado === 'COBRADA'
      );

      if (esEntregaFlujo) {
        // Obtener catálogo de tipos de comprobante de la empresa para ubicar las plantillas de Cliente y Operador
        let tipos = [];
        try {
          tipos = await getTiposComprobante(targetEmpresa);
        } catch (e) {
          console.warn('No se pudo obtener catálogo de comprobantes, se usarán fallbacks:', e);
        }

        // 1. Tipo para Cliente: "Ticket Entrega" (sin control/interno)
        const tipoObjCliente = tipos.find(t => {
          const n = (t.nombre || '').toLowerCase();
          return n.includes('entrega') && !n.includes('control') && !n.includes('interno');
        });

        // 2. Tipo para Operador: "Ticket Control Interno Entrega"
        const tipoObjControl = tipos.find(t => {
          const n = (t.nombre || '').toLowerCase();
          return n.includes('control') || (n.includes('interno') && n.includes('entrega'));
        });

        const idTipoCliente = tipoObjCliente?.id_tipo_comprobante || null;
        const idTipoControl = tipoObjControl?.id_tipo_comprobante || null;

        // Cargar ambas configuraciones en paralelo
        const [resCliente, resControl] = await Promise.all([
          getTicketConfig(token, targetEmpresa, targetSucursal, idTipoCliente),
          idTipoControl && idTipoControl !== idTipoCliente
            ? getTicketConfig(token, targetEmpresa, targetSucursal, idTipoControl)
            : Promise.resolve(null)
        ]);

        const confCli = resCliente?.result || {
          logo_1_url: '',
          empresa_nombre: 'AGENCIA DE REMESAS',
          empresa_mensaje: '',
          agencia_info: '',
          msj_sec_7: '',
          msj_sec_8: ''
        };

        const confCtrl = resControl?.result || confCli;

        setConfigCliente(confCli);
        setConfigControl(confCtrl);
      } else {
        // Comprobante estándar (ej. Recepción o fiscal)
        const resSingle = await getTicketConfig(token, targetEmpresa, targetSucursal, null);
        const confSingle = resSingle?.result || {
          logo_1_url: '',
          empresa_nombre: 'AGENCIA DE REMESAS',
          empresa_mensaje: '',
          agencia_info: '',
          msj_sec_7: '',
          msj_sec_8: ''
        };
        setConfigCliente(confSingle);
        setConfigControl(confSingle);
      }

      setRemesa(rem);
    } catch (err) {
      console.error('Error al preparar los tickets:', err);
      setError(err.message || 'Error al preparar los tickets.');
    } finally {
      setLoading(false);
    }
  };

  const tipoLower = (tipoTicket || tipoComprobante || remesa?.tipo_comprobante_nombre || '').toLowerCase();
  const esFlujoEntrega = Boolean(
    idFraccion ||
    tipoLower.includes('entrega') ||
    tipoLower.includes('pago') ||
    tipoLower.includes('liquidacion') ||
    tipoLower.includes('liquidación') ||
    remesa?.estado === 'COBRADA'
  );

  return (
    <CModal
      visible={visible}
      onClose={onClose}
      size="lg"
      alignment="center"
      backdrop="static"
    >
      <CModalHeader className="d-flex justify-content-between align-items-center">
        <CModalTitle className="d-flex align-items-center gap-2">
          <CIcon icon={cilPrint} className="text-primary" />
          <span>
            {esFlujoEntrega ? 'Impresión de Tickets de Entrega' : 'Imprimir Comprobante'}
          </span>
          {esFlujoEntrega && (
            <CBadge color="info" className="ms-2">
              Doble Ejemplar
            </CBadge>
          )}
        </CModalTitle>
      </CModalHeader>

      <CModalBody className="p-3">
        {/* Selector de pestañas para entrega dual */}
        {esFlujoEntrega && !loading && !error && (
          <div className="d-flex flex-column align-items-center mb-3">
            <CNav variant="pills" className="bg-light p-1 rounded border shadow-sm">
              <CNavItem>
                <CNavLink
                  active={vistaActiva === 'ambos'}
                  onClick={() => setVistaActiva('ambos')}
                  style={{ cursor: 'pointer', fontWeight: 500 }}
                >
                  📑 Ambos Tickets (Cliente + Operador)
                </CNavLink>
              </CNavItem>
              <CNavItem>
                <CNavLink
                  active={vistaActiva === 'cliente'}
                  onClick={() => setVistaActiva('cliente')}
                  style={{ cursor: 'pointer', fontWeight: 500 }}
                >
                  👤 Ticket Cliente (Entrega)
                </CNavLink>
              </CNavItem>
              <CNavItem>
                <CNavLink
                  active={vistaActiva === 'control_interno'}
                  onClick={() => setVistaActiva('control_interno')}
                  style={{ cursor: 'pointer', fontWeight: 500 }}
                >
                  💼 Ticket Operador (Control Interno)
                </CNavLink>
              </CNavItem>
            </CNav>
            <div className="text-muted small mt-2">
              {vistaActiva === 'ambos' && '📌 Enviará ambas copias consecutivas (Cliente y Control Interno con firma/huella) a la ticketera.'}
              {vistaActiva === 'cliente' && '📌 Imprime únicamente el ejemplar de Entrega para el cliente (sin firma ni huella).'}
              {vistaActiva === 'control_interno' && '📌 Imprime únicamente el ejemplar de Control Interno para archivo de agencia (con firma y huella).'}
            </div>
          </div>
        )}

        {loading && (
          <div className="d-flex flex-column justify-content-center align-items-center" style={{ height: '60vh' }}>
            <CSpinner color="primary" />
            <span className="mt-3 text-secondary fw-semibold">Cargando plantillas de ticket y preparando documento...</span>
          </div>
        )}

        {error && (
          <div className="alert alert-danger my-4 text-center" role="alert">
            <p className="mb-2 fw-semibold">Ocurrió un inconveniente al cargar el ticket:</p>
            <p className="mb-3">{error}</p>
            <CButton color="outline-danger" size="sm" onClick={cargarDatos}>
              Reintentar
            </CButton>
          </div>
        )}

        {!loading && !error && configCliente && remesa && (
          <div style={{ height: '65vh', width: '100%', borderRadius: '4px', overflow: 'hidden' }}>
            <PDFViewer width="100%" height="100%" showToolbar={true}>
              <TicketPDF 
                configCliente={configCliente}
                configOperador={configControl}
                config={vistaActiva === 'control_interno' ? configControl : configCliente}
                remesa={remesa} 
                idFraccion={idFraccion} 
                tipoTicket={tipoTicket} 
                tipoComprobante={tipoComprobante} 
                modoVista={esFlujoEntrega ? vistaActiva : 'preview'}
              />
            </PDFViewer>
          </div>
        )}
      </CModalBody>
    </CModal>
  );
};

export default ModalImprimirTicket;
