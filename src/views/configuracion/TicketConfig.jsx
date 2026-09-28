import React, { useState, useEffect } from 'react';
import {
  CCard, CCardBody, CCardHeader, CCol, CRow, CForm, CFormInput, CFormLabel, CFormTextarea, CButton, CSpinner, CAlert, CFormSelect
} from '@coreui/react';
import { getTicketConfig, updateTicketConfig, uploadTicketLogo } from '../../services/ticketConfigService';
import { branchService } from '../../services/branchService';
import { useSession } from '../../hooks/useSession';
import { supabase } from '../../services/supabase';
import { PDFViewer } from '@react-pdf/renderer';
import TicketPDF from '../../components/common/TicketPDF';

const TicketConfig = () => {
  const { token } = useSession();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false, color: '', message: '' });
  
  const [sucursales, setSucursales] = useState([]);
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState('global');
  const [globalConfig, setGlobalConfig] = useState(null);

  const [config, setConfig] = useState({
    logo_1_url: '',
    empresa_nombre: '',
    empresa_mensaje: '',
    agencia_info: '',
    msj_sec_7: '',
    msj_sec_8: ''
  });

  const [files, setFiles] = useState({ logo1: null });

  useEffect(() => {
    cargarSucursales();
  }, []);

  useEffect(() => {
    cargarConfiguracion(sucursalSeleccionada);
  }, [sucursalSeleccionada]);

  const cargarSucursales = async () => {
    try {
      const data = await branchService.listarSucursales(token);
      setSucursales(data || []);
    } catch (err) {
      console.error('Error al cargar sucursales:', err);
    }
  };

  const cargarConfiguracion = async (idSucursalSelect) => {
    setLoading(true);
    try {
      const isGlobal = idSucursalSelect === 'global';
      const idToFetch = isGlobal ? null : idSucursalSelect;

      const { globalData, branchData } = await getTicketConfig(token, idToFetch);
      
      setGlobalConfig(globalData || {});

      if (isGlobal) {
        setConfig({
          logo_1_url: globalData?.logo_1_url || '',
          empresa_nombre: globalData?.empresa_nombre || '',
          empresa_mensaje: globalData?.empresa_mensaje || '',
          agencia_info: globalData?.agencia_info || '',
          msj_sec_7: globalData?.msj_sec_7 || '',
          msj_sec_8: globalData?.msj_sec_8 || ''
        });
      } else {
        setConfig({
          empresa_nombre: branchData?.empresa_nombre || '',
          empresa_mensaje: branchData?.empresa_mensaje || '',
          agencia_info: branchData?.agencia_info || '',
          msj_sec_7: branchData?.msj_sec_7 || '',
          msj_sec_8: branchData?.msj_sec_8 || ''
        });
      }
    } catch (error) {
      mostrarAlerta('danger', 'Error al cargar la configuración.');
    } finally {
      setLoading(false);
    }
  };

  const mostrarAlerta = (color, message) => {
    setAlert({ show: true, color, message });
    setTimeout(() => setAlert({ show: false, color: '', message: '' }), 5000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };

  const resizeLogoImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const TARGET_WIDTH = 500;
          const TARGET_HEIGHT = 400;
          canvas.width = TARGET_WIDTH;
          canvas.height = TARGET_HEIGHT;
          const ctx = canvas.getContext('2d');
          
          if (!ctx) {
            reject(new Error('No se pudo obtener el contexto del canvas.'));
            return;
          }

          const scale = Math.min(TARGET_WIDTH / img.width, TARGET_HEIGHT / img.height);
          const drawWidth = img.width * scale;
          const drawHeight = img.height * scale;
          const offsetX = (TARGET_WIDTH - drawWidth) / 2;
          const offsetY = (TARGET_HEIGHT - drawHeight) / 2;

          ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

          canvas.toBlob((blob) => {
              if (blob) {
                // Attach the original filename to the blob for the upload service
                blob.name = file.name || 'logo.png';
                const objectUrl = URL.createObjectURL(blob);
                resolve({ blob, objectUrl });
              } else reject(new Error('Error al procesar la imagen.'));
            },
            'image/png'
          );
        };
        img.onerror = () => reject(new Error('Error al cargar la imagen.'));
        img.src = event.target.result;
      };
      reader.onerror = () => reject(new Error('Error al leer el archivo.'));
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (e, key) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        mostrarAlerta('danger', 'Selecciona un archivo de imagen válido.');
        return;
      }
      try {
        const { blob, objectUrl } = await resizeLogoImage(file);
        setFiles(prev => ({ ...prev, [key]: blob }));
        setConfig(prev => ({ ...prev, [`${key}_url`]: objectUrl }));
      } catch (err) {
        mostrarAlerta('danger', err.message);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    
    try {
      let updatedConfig = { ...config };
      const isGlobal = sucursalSeleccionada === 'global';
      const idToSave = isGlobal ? null : sucursalSeleccionada;

      if (isGlobal) {
        if (files.logo1) {
          const url1 = await uploadTicketLogo(files.logo1, 'logo_1');
          updatedConfig.logo_1_url = url1;
        }
      }

      if (!isGlobal) {
        if (!updatedConfig.empresa_nombre) updatedConfig.empresa_nombre = null;
        if (!updatedConfig.empresa_mensaje) updatedConfig.empresa_mensaje = null;
        if (!updatedConfig.agencia_info) updatedConfig.agencia_info = null;
        if (!updatedConfig.msj_sec_7) updatedConfig.msj_sec_7 = null;
        if (!updatedConfig.msj_sec_8) updatedConfig.msj_sec_8 = null;
      }

      await updateTicketConfig(token, updatedConfig, idToSave);
      
      setConfig(prev => ({ ...prev, ...updatedConfig }));
      if (isGlobal) {
        setFiles({ logo1: null });
        if (document.getElementById('logo1Input')) document.getElementById('logo1Input').value = '';
      }

      mostrarAlerta('success', 'Configuración guardada correctamente.');
    } catch (error) {
      mostrarAlerta('danger', 'Error al guardar la configuración: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const isGlobal = sucursalSeleccionada === 'global';

  // Combinar configuración actual con global para la previsualización
  const previewConfig = isGlobal ? config : {
    logo_1_url: globalConfig?.logo_1_url,
    empresa_nombre: config.empresa_nombre || globalConfig?.empresa_nombre,
    empresa_mensaje: config.empresa_mensaje || globalConfig?.empresa_mensaje,
    agencia_info: config.agencia_info || globalConfig?.agencia_info,
    msj_sec_7: config.msj_sec_7 || globalConfig?.msj_sec_7,
    msj_sec_8: config.msj_sec_8 || globalConfig?.msj_sec_8
  };

  const mockRemesa = {
    codigo_remesa: 'MFT9999999',
    created_at: new Date().toISOString(),
    remitente: { nombres: 'JUAN', apellidos: 'PEREZ' },
    beneficiario: { nombres: 'MARIA', apellidos: 'GOMEZ' },
    sucursal_destino: { nombre: 'SUCURSAL LIMA CENTRO' },
    numero_cuenta: '123456789',
    monto: 150.00,
    comision: 5.00,
    moneda: 'PEN',
    usuario: { nombres: 'ADMIN', apellidos: 'SISTEMA' }
  };

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader>
            <strong>Configuración de Plantilla de Ticket (80mm)</strong>
          </CCardHeader>
          <CCardBody>
            {alert.show && (
              <CAlert color={alert.color} dismissible onClose={() => setAlert({ ...alert, show: false })}>
                {alert.message}
              </CAlert>
            )}

            <CRow className="mb-4">
              <CCol md={6}>
                <CFormLabel>Seleccionar Alcance</CFormLabel>
                <CFormSelect 
                  value={sucursalSeleccionada}
                  onChange={(e) => setSucursalSeleccionada(e.target.value)}
                  disabled={loading || saving}
                >
                  <option value="global">🌟 Global (Todas las sucursales)</option>
                  {sucursales.map(s => (
                    <option key={s.id_sucursal} value={s.id_sucursal}>
                      Sucursal: {s.nombre}
                    </option>
                  ))}
                </CFormSelect>
              </CCol>
            </CRow>

            {loading ? (
              <div className="text-center my-4"><CSpinner color="primary" /></div>
            ) : (
              <CRow>
                {/* LADO IZQUIERDO: Formulario */}
                <CCol md={7}>
                  <CForm onSubmit={handleSubmit}>
                    
                    {isGlobal && (
                      <>
                        <h5 className="mb-3 border-bottom pb-2">Sección 1: Logo (Solo Global)</h5>
                        <CRow className="mb-4">
                          <CCol md={12}>
                            <CFormLabel htmlFor="logo1Input">Logo Principal (Se ajustará a 500x400 px)</CFormLabel>
                            <CFormInput type="file" id="logo1Input" accept="image/*" onChange={(e) => handleFileChange(e, 'logo1')} />
                          </CCol>
                        </CRow>
                      </>
                    )}

                    <h5 className="mb-3 border-bottom pb-2">Sección 2 y 3: Empresa y Agencia</h5>
                    <p className="text-muted small">
                      {!isGlobal && 'Deja un campo vacío si quieres que se siga utilizando el texto Global por defecto.'}
                    </p>
                    <CRow className="mb-4">
                      <CCol md={12} className="mb-3">
                        <CFormLabel>Nombre de la Empresa</CFormLabel>
                        <CFormInput 
                          name="empresa_nombre" 
                          value={config.empresa_nombre || ''} 
                          onChange={handleInputChange} 
                          required={isGlobal} 
                          placeholder={!isGlobal ? globalConfig?.empresa_nombre : ''}
                        />
                      </CCol>
                      <CCol md={12} className="mb-3">
                        <CFormLabel>Mensaje de la Empresa</CFormLabel>
                        <CFormInput 
                          name="empresa_mensaje" 
                          value={config.empresa_mensaje || ''} 
                          onChange={handleInputChange}
                          placeholder={!isGlobal ? globalConfig?.empresa_mensaje : ''}
                        />
                      </CCol>
                      <CCol md={12}>
                        <CFormLabel>Información de Agencia (Telf/Dir)</CFormLabel>
                        <CFormTextarea 
                          name="agencia_info" 
                          value={config.agencia_info || ''} 
                          onChange={handleInputChange} 
                          rows={4}
                          placeholder={!isGlobal ? globalConfig?.agencia_info : "AGENCIA MULTIBANCARIA\nTelf: ...\nDir: ..."}
                        />
                      </CCol>
                    </CRow>

                    <h5 className="mb-3 border-bottom pb-2">Sección 7 y 8: Mensajes Finales</h5>
                    <CRow className="mb-4">
                      <CCol md={12} className="mb-3">
                        <CFormLabel>Mensaje Principal (Max 500 caracteres)</CFormLabel>
                        <CFormTextarea 
                          name="msj_sec_7" 
                          value={config.msj_sec_7 || ''} 
                          onChange={handleInputChange} 
                          maxLength={500} 
                          rows={3}
                          placeholder={!isGlobal ? globalConfig?.msj_sec_7 : ''}
                        />
                        <div className="text-end text-muted small">{config.msj_sec_7?.length || 0}/500</div>
                      </CCol>
                      <CCol md={12}>
                        <CFormLabel>Mensaje Secundario / Horarios (Max 300 caracteres)</CFormLabel>
                        <CFormTextarea 
                          name="msj_sec_8" 
                          value={config.msj_sec_8 || ''} 
                          onChange={handleInputChange} 
                          maxLength={300} 
                          rows={2} 
                          placeholder={!isGlobal ? globalConfig?.msj_sec_8 : ''}
                        />
                        <div className="text-end text-muted small">{config.msj_sec_8?.length || 0}/300</div>
                      </CCol>
                    </CRow>

                    <div className="d-flex justify-content-end mb-4">
                      <CButton color="primary" type="submit" disabled={saving}>
                        {saving ? <CSpinner size="sm" /> : 'Guardar Configuración'}
                      </CButton>
                    </div>

                  </CForm>
                </CCol>
                
                {/* LADO DERECHO: Previsualización PDF */}
                <CCol md={5} className="border-start ps-4">
                  <h5 className="mb-3 pb-2 text-center text-muted">Vista Previa del Ticket</h5>
                  <div style={{ width: '100%', height: '600px', backgroundColor: '#f0f0f0', borderRadius: '8px', overflow: 'hidden' }}>
                    <PDFViewer width="100%" height="100%" showToolbar={false}>
                      <TicketPDF config={previewConfig} remesa={mockRemesa} />
                    </PDFViewer>
                  </div>
                </CCol>
              </CRow>
            )}
          </CCardBody>
        </CCard>
      </CCol>
    </CRow>
  );
};

export default TicketConfig;
