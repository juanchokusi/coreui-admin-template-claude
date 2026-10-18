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

const DEFAULT_CONFIG = {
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
    mostrar_firma_huella: true,
    mostrar_auditoria: true
  }
};

const ModalImprimirTicket = ({ visible, onClose, idRemesa, idFraccion, tipoTicket, tipoComprobante }) => {
  const { token, id_empresa: sessionCompanyId, id_sucursal: sessionBranchId } = useSession();
  const [loading, setLoading] = useState(false);
  const [configCliente, setConfigCliente] = useState(null);
  const [configControl, setConfigControl] = useState(null);
  const [remesa, setRemesa] = useState(null);
  const [error, setError] = useState(null);
  const [vistaActiva, setVistaActiva] = useState('cliente'); // 'ambos' | 'cliente' | 'control_interno'

  useEffect(() => {
    if (visible && idRemesa) {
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

      // Evaluar si corresponde a un flujo de entrega, recepción o fiscal
      const tipoLower = (tipoTicket || tipoComprobante || rem.tipo_comprobante_nombre || '').toLowerCase();
      const esFlujoEntrega = Boolean(
        idFraccion ||
        tipoLower.includes('entrega') ||
        tipoLower.includes('pago') ||
        tipoLower.includes('liquidacion') ||
        tipoLower.includes('liquidación') ||
        rem.estado === 'COBRADA'
      );
      const esFiscal = Boolean(
        tipoLower.includes('factura') ||
        tipoLower.includes('boleta') ||
        tipoLower.includes('credito') ||
        tipoLower.includes('crédito') ||
        tipoLower.includes('debito') ||
        tipoLower.includes('débito')
      );
      const esFlujoRecepcion = !esFlujoEntrega && !esFiscal;

      // Función auxiliar segura para cargar configuración de ticket sin arrojar excepciones fatales
      const safeFetchConfig = async (idTipo) => {
        try {
          const res = await getTicketConfig(token, targetEmpresa, targetSucursal, idTipo);
          return res?.result || null;
        } catch (e) {
          console.warn(`[ModalImprimirTicket] Error al cargar configuración para tipo ${idTipo}:`, e);
          return null;
        }
      };

      // Catálogo de comprobantes
      let tipos = [];
      try {
        tipos = await getTiposComprobante(targetEmpresa);
      } catch (e) {
        console.warn('No se pudo obtener catálogo de comprobantes, se usarán fallbacks:', e);
      }

      if (esFlujoEntrega) {
        setVistaActiva('ambos');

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

        const [confCli, confCtrl] = await Promise.all([
          safeFetchConfig(idTipoCliente),
          idTipoControl && idTipoControl !== idTipoCliente
            ? safeFetchConfig(idTipoControl)
            : Promise.resolve(null)
        ]);

        const finalCli = confCli || DEFAULT_CONFIG;
        const finalCtrl = confCtrl || finalCli;

        setConfigCliente(finalCli);
        setConfigControl(finalCtrl);
      } else if (esFlujoRecepcion) {
        // En recepción: dos pestañas (Cliente y Operador), iniciando en Cliente
        setVistaActiva('cliente');

        // 1. Tipo para Cliente: "Ticket Recepción"
        const tipoObjCliente = tipos.find(t => {
          const n = (t.nombre || '').toLowerCase();
          return (n.includes('recepcion') || n.includes('recepción') || n.includes('envio') || n.includes('envío')) && !n.includes('control') && !n.includes('interno');
        });

        // 2. Tipo para Operador: "Ticket Control Interno Recepción"
        const tipoObjControl = tipos.find(t => {
          const n = (t.nombre || '').toLowerCase();
          return (n.includes('control') || n.includes('interno')) && (n.includes('recepcion') || n.includes('recepción') || n.includes('envio') || n.includes('envío'));
        });

        const idTipoCliente = tipoObjCliente?.id_tipo_comprobante || null;
        const idTipoControl = tipoObjControl?.id_tipo_comprobante || null;

        const [confCli, confCtrl] = await Promise.all([
          safeFetchConfig(idTipoCliente),
          idTipoControl && idTipoControl !== idTipoCliente
            ? safeFetchConfig(idTipoControl)
            : Promise.resolve(null)
        ]);

        const finalCli = confCli || DEFAULT_CONFIG;
        const finalCtrl = confCtrl || finalCli;

        setConfigCliente(finalCli);
        setConfigControl(finalCtrl);
      } else {
        setVistaActiva('preview');
        // Comprobante estándar (ej. fiscal: Factura, Boleta, NC, ND)
        const confSingle = await safeFetchConfig(null);
        const finalSingle = confSingle || DEFAULT_CONFIG;
        setConfigCliente(finalSingle);
        setConfigControl(finalSingle);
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
  const esFiscal = Boolean(
    tipoLower.includes('factura') ||
    tipoLower.includes('boleta') ||
    tipoLower.includes('credito') ||
    tipoLower.includes('crédito') ||
    tipoLower.includes('debito') ||
    tipoLower.includes('débito')
  );
  const esFlujoRecepcion = !esFlujoEntrega && !esFiscal;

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
            {esFlujoEntrega
              ? 'Impresión de Tickets de Entrega'
              : esFlujoRecepcion
              ? 'Impresión de Tickets de Recepción'
              : 'Imprimir Comprobante'}
          </span>
          {(esFlujoEntrega || esFlujoRecepcion) && (
            <CBadge color="info" className="ms-2">
              {esFlujoEntrega ? 'Doble Ejemplar' : 'Dos Pestañas (Cliente / Operador)'}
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

        {/* Selector de dos pestañas para recepción (Cliente y Operador) */}
        {esFlujoRecepcion && !loading && !error && (
          <div className="d-flex flex-column align-items-center mb-3">
            <CNav variant="pills" className="bg-light p-1 rounded border shadow-sm">
              <CNavItem>
                <CNavLink
                  active={vistaActiva === 'cliente'}
                  onClick={() => setVistaActiva('cliente')}
                  style={{ cursor: 'pointer', fontWeight: 500 }}
                >
                  👤 Ticket Cliente (Recepción)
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
              {vistaActiva === 'cliente' && '📌 Ejemplar de Recepción emitido para el cliente remitente.'}
              {vistaActiva === 'control_interno' && '📌 Ejemplar de Control Interno para archivo y control de ventanilla del operador.'}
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
          <div style={{ height: '65vh', minHeight: '480px', width: '100%', borderRadius: '4px', overflow: 'hidden', backgroundColor: '#e9ecef' }}>
            <PDFViewer 
              key={`${vistaActiva}-${remesa?.id_remesa || ''}`}
              width="100%" 
              height="100%" 
              showToolbar={true}
              style={{ border: 'none', width: '100%', height: '100%' }}
            >
              <TicketPDF 
                configCliente={configCliente}
                configOperador={configControl}
                config={vistaActiva === 'control_interno' ? configControl : configCliente}
                remesa={remesa} 
                idFraccion={idFraccion} 
                tipoTicket={tipoTicket} 
                tipoComprobante={tipoComprobante} 
                modoVista={(esFlujoEntrega || esFlujoRecepcion) ? vistaActiva : 'preview'}
              />
            </PDFViewer>
          </div>
        )}

        {!loading && !error && (!configCliente || !remesa) && (
          <div className="text-center py-5 text-muted">
            No se encontró información para previsualizar el ticket.
          </div>
        )}
      </CModalBody>
    </CModal>
  );
};

export default ModalImprimirTicket;
