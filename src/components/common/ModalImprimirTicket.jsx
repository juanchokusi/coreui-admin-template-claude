import React, { useState, useEffect } from 'react';
import { CModal, CModalBody, CModalHeader, CModalTitle, CSpinner } from '@coreui/react';
import { PDFViewer } from '@react-pdf/renderer';
import TicketPDF from './TicketPDF';
import { getTicketConfig } from '../../services/ticketConfigService';
import { remesasService } from '../../services/remesasService';
import { useSession } from '../../hooks/useSession';

const ModalImprimirTicket = ({ visible, onClose, idRemesa, idFraccion, tipoTicket, tipoComprobante }) => {
  const { token } = useSession();
  const [loading, setLoading] = useState(false);
  const [config, setConfig] = useState(null);
  const [remesa, setRemesa] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible && idRemesa) {
      cargarDatos();
    }
  }, [visible, idRemesa]);

  const cargarDatos = async () => {
    setLoading(true);
    setError(null);

    try {
      const rem = await remesasService.obtenerDatosTicketRemesa(token, idRemesa);
      if (!rem) throw new Error('No se encontró la remesa solicitada.');

      const { result: conf } = await getTicketConfig(token, rem.id_sucursal_origen);
      if (!conf) throw new Error('No se encontró configuración para el ticket.');

      setConfig(conf);
      setRemesa(rem);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Error al preparar el ticket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CModal
      visible={visible}
      onClose={onClose}
      size="lg"
      alignment="center"
    >
      <CModalHeader>
        <CModalTitle>Imprimir Comprobante</CModalTitle>
      </CModalHeader>
      <CModalBody className="text-center" style={{ height: '70vh' }}>
        {loading && (
          <div className="d-flex justify-content-center align-items-center h-100">
            <CSpinner color="primary" />
            <span className="ms-2">Preparando ticket...</span>
          </div>
        )}
        
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && config && remesa && (
          <PDFViewer width="100%" height="100%" showToolbar={true}>
            <TicketPDF 
              config={config} 
              remesa={remesa} 
              idFraccion={idFraccion} 
              tipoTicket={tipoTicket} 
              tipoComprobante={tipoComprobante} 
            />
          </PDFViewer>
        )}
      </CModalBody>
    </CModal>
  );
};

export default ModalImprimirTicket;
