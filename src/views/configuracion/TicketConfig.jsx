import React, { useState, useEffect } from 'react';
import {
  CCardBody, CCardHeader, CCol, CRow, CForm, CFormInput, CFormLabel, CFormTextarea, CButton, CSpinner, CAlert, CFormSwitch
} from '@coreui/react';
import CardGenerico from '../../components/common/CardGenerico';
import SelectGenerico from '../../components/common/SelectGenerico';
import { getTicketConfig, updateTicketConfig, uploadTicketLogo, getTiposComprobante } from '../../services/ticketConfigService';
import { branchService } from '../../services/branchService';
import { useSession } from '../../hooks/useSession';
import { PDFViewer } from '@react-pdf/renderer';
import TicketPDF from '../../components/common/TicketPDF';

const DEFAULT_VISIBILIDAD = {
  mostrar_logo: true,
  mostrar_empresa_nombre: true,
  mostrar_mensaje_empresa: true,
  mostrar_agencia_info: true,
  mostrar_msj_sec_7: true,
  mostrar_msj_sec_8: true,
  mostrar_firma_huella: true,
  mostrar_auditoria: true
};

const TicketConfig = () => {
  const { token, id_empresa } = useSession();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ show: false, color: '', message: '' });
  
  const [sucursales, setSucursales] = useState([]);
  const [tiposComprobante, setTiposComprobante] = useState([]);
  
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState('global');
  const [tipoComprobanteSeleccionado, setTipoComprobanteSeleccionado] = useState('');
  
  const [globalConfig, setGlobalConfig] = useState(null);

  const [config, setConfig] = useState({
    logo_1_url: '',
    empresa_nombre: '',
    empresa_mensaje: '',
    agencia_info: '',
    msj_sec_7: '',
    msj_sec_8: '',
    visibilidad_secciones: { ...DEFAULT_VISIBILIDAD }
  });

  const [previewConfig, setPreviewConfig] = useState(null);
  const [files, setFiles] = useState({ logo1: null });

  useEffect(() => {
    if (token) {
      cargarDatosIniciales();
    }
  }, [token, id_empresa]);

  useEffect(() => {
    if (tipoComprobanteSeleccionado !== '' && id_empresa) {
      cargarConfiguracion(sucursalSeleccionada, tipoComprobanteSeleccionado);
    } else {
      setPreviewConfig(null);
    }
  }, [sucursalSeleccionada, tipoComprobanteSeleccionado, id_empresa]);

  const cargarDatosIniciales = async () => {
    try {
      const [dataSucursales, dataTipos] = await Promise.all([
        branchService.listarSucursales(token),
        getTiposComprobante(id_empresa)
      ]);
      setSucursales(dataSucursales || []);
      setTiposComprobante(dataTipos || []);
    } catch (err) {
      console.error('Error al cargar datos iniciales:', err);
      mostrarAlerta('danger', 'Error al cargar los datos iniciales: ' + (err?.message || err));
    }
  };

  const cargarConfiguracion = async (idSucursalSelect, idTipoSelect) => {
    if (!id_empresa) return;
    setLoading(true);
    try {
      const isGlobal = idSucursalSelect === 'global';
      const idToFetch = isGlobal ? null : idSucursalSelect;

      const { globalData, branchData } = await getTicketConfig(token, id_empresa, idToFetch, idTipoSelect);
      
      setGlobalConfig(globalData || {});

      const targetData = isGlobal ? (globalData || {}) : (branchData || {});
      const visGlobal = globalData?.visibilidad_secciones || {};
      const visBranch = branchData?.visibilidad_secciones || {};

      const visibilidadFinal = isGlobal 
        ? { ...DEFAULT_VISIBILIDAD, ...visGlobal }
        : { ...DEFAULT_VISIBILIDAD, ...visGlobal, ...visBranch };

      const initialConfig = {
        logo_1_url: targetData?.logo_1_url || '',
        empresa_nombre: targetData?.empresa_nombre || '',
        empresa_mensaje: targetData?.empresa_mensaje || '',
        agencia_info: targetData?.agencia_info || '',
        msj_sec_7: targetData?.msj_sec_7 || '',
        msj_sec_8: targetData?.msj_sec_8 || '',
        visibilidad_secciones: visibilidadFinal
      };

      setConfig(initialConfig);
      actualizarVistaPreviaLogica(initialConfig, globalData || {}, isGlobal);
    } catch (error) {
      console.error('Error cargando configuración:', error);
      mostrarAlerta('danger', 'Error al cargar la configuración: ' + (error?.message || error));
    } finally {
      setLoading(false);
    }
  };

  const actualizarVistaPreviaLogica = (currentConfig, currentGlobalConfig, isGlobal) => {
    const preview = isGlobal ? currentConfig : {
      logo_1_url: currentConfig.logo_1_url || currentGlobalConfig?.logo_1_url,
      empresa_nombre: currentConfig.empresa_nombre || currentGlobalConfig?.empresa_nombre,
      empresa_mensaje: currentConfig.empresa_mensaje || currentGlobalConfig?.empresa_mensaje,
      agencia_info: currentConfig.agencia_info || currentGlobalConfig?.agencia_info,
      msj_sec_7: currentConfig.msj_sec_7 || currentGlobalConfig?.msj_sec_7,
      msj_sec_8: currentConfig.msj_sec_8 || currentGlobalConfig?.msj_sec_8,
      visibilidad_secciones: currentConfig.visibilidad_secciones || currentGlobalConfig?.visibilidad_secciones || DEFAULT_VISIBILIDAD
    };
    setPreviewConfig(preview);
  };

  const handleToggleVisibilidad = (seccionKey) => {
    const currentVis = config.visibilidad_secciones || DEFAULT_VISIBILIDAD;
    const newVis = {
      ...currentVis,
      [seccionKey]: currentVis[seccionKey] === false ? true : false
    };
    const newConfig = { ...config, visibilidad_secciones: newVis };
    setConfig(newConfig);
    const isGlobal = sucursalSeleccionada === 'global';
    actualizarVistaPreviaLogica(newConfig, globalConfig, isGlobal);
  };

  const mostrarAlerta = (color, message) => {
    setAlert({ show: true, color, message });
    setTimeout(() => setAlert({ show: false, color: '', message: '' }), 5000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const newConfig = { ...config, [name]: value };
    setConfig(newConfig);
    const isGlobal = sucursalSeleccionada === 'global';
    actualizarVistaPreviaLogica(newConfig, globalConfig, isGlobal);
  };

  const handleActualizarVistaPrevia = () => {
    const isGlobal = sucursalSeleccionada === 'global';
    actualizarVistaPreviaLogica(config, globalConfig, isGlobal);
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
        const newConfig = { ...config, [`${key}_url`]: objectUrl };
        setConfig(newConfig);
        const isGlobal = sucursalSeleccionada === 'global';
        actualizarVistaPreviaLogica(newConfig, globalConfig, isGlobal);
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

      if (files.logo1) {
        const url1 = await uploadTicketLogo(files.logo1, 'logo_1');
        updatedConfig.logo_1_url = url1;
      }

      if (!isGlobal) {
        if (!updatedConfig.empresa_nombre) updatedConfig.empresa_nombre = null;
        if (!updatedConfig.empresa_mensaje) updatedConfig.empresa_mensaje = null;
        if (!updatedConfig.agencia_info) updatedConfig.agencia_info = null;
        if (!updatedConfig.msj_sec_7) updatedConfig.msj_sec_7 = null;
        if (!updatedConfig.msj_sec_8) updatedConfig.msj_sec_8 = null;
      }

      await updateTicketConfig(token, id_empresa, idToSave, tipoComprobanteSeleccionado, updatedConfig);
      
      setConfig(prev => ({ ...prev, ...updatedConfig }));
      actualizarVistaPreviaLogica(updatedConfig, globalConfig, isGlobal);
      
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

  const tipoSeleccionadoObj = tiposComprobante.find(t => t.id_tipo_comprobante == tipoComprobanteSeleccionado);
  const tipoNombre = tipoSeleccionadoObj?.nombre || '';

  const mockRemesa = {
    codigo_remesa: 'MFT9999999',
    serie: tipoNombre.toLowerCase().includes('factura') 
      ? 'F001' 
      : tipoNombre.toLowerCase().includes('boleta') 
      ? 'B001' 
      : (tipoNombre.toLowerCase().includes('debito') || tipoNombre.toLowerCase().includes('débito'))
      ? 'FD01'
      : tipoNombre.toLowerCase().includes('nota') 
      ? 'FC01' 
      : 'T001',
    correlativo: '00000123',
    created_at: new Date().toISOString(),
    remitente: { 
      nombres: 'JUAN', 
      apellidos: 'PEREZ',
      numero_documento: '45678912'
    },
    beneficiario: { 
      nombres: 'MARIA', 
      apellidos: 'GOMEZ',
      numero_documento: '78912345'
    },
    cliente_ruc: '20555666777',
    cliente_razon_social: 'INVERSIONES SANTA ROSA S.A.C.',
    cliente_direccion: 'AV. AREQUIPA 1234 - MIRAFLORES, LIMA',
    sucursal_destino: { nombre: 'SUCURSAL LIMA CENTRO' },
    numero_cuenta: '123456789',
    monto: 150.00,
    comision: 5.00,
    otros: 0.00,
    moneda: 'PEN',
    empresa_ruc: '20601234567',
    hash_cpe: 'vO5K9P/4bL+Qe7H1kRt=',
    comprobante_modifica: 'B001-00000120',
    motivo_anulacion: 'ANULACIÓN DE LA OPERACIÓN',
    motivo_debito: 'AUMENTO EN EL VALOR DE LA OPERACIÓN',
    descripcion_item: 'Cobro complementario por servicio de giro',
    fracciones: [
      { id_fraccion: 1, numero_parte: 1, monto: 75.00, estado: 'PAGADA' },
      { id_fraccion: 2, numero_parte: 2, monto: 75.00, estado: 'PENDIENTE' }
    ],
    usuario: { nombres: 'ADMIN', apellidos: 'SISTEMA' },
    tipo_comprobante_nombre: tipoNombre
  };

  return (
    <CRow>
      <CCol xs={12}>
        <CardGenerico className="mb-4">
          <CCardHeader>
            <strong>Configuración de Plantilla de Ticket (80mm)</strong>
          </CCardHeader>
          <CCardBody>
            {alert.show && (
              <CAlert color={alert.color} dismissible onClose={() => setAlert({ ...alert, show: false })}>
                {alert.message}
              </CAlert>
            )}

            <CardGenerico className="mb-4 bg-light p-3 rounded border-0">
              <CRow>
                <CCol md={6}>
                  <CFormLabel>1. Seleccionar Alcance (Sucursal)</CFormLabel>
                  <SelectGenerico 
                    options={[
                      { value: 'global', label: '🌟 Global (Todas las sucursales)' },
                      ...sucursales.map(s => ({ value: s.id_sucursal, label: `Sucursal: ${s.nombre}` }))
                    ]}
                    value={
                      sucursalSeleccionada === 'global' 
                        ? { value: 'global', label: '🌟 Global (Todas las sucursales)' }
                        : { value: sucursalSeleccionada, label: `Sucursal: ${sucursales.find(s => s.id_sucursal === sucursalSeleccionada)?.nombre}` }
                    }
                    onChange={(option) => setSucursalSeleccionada(option ? option.value : 'global')}
                    isDisabled={loading || saving}
                    placeholder="Selecciona un alcance..."
                  />
                </CCol>
                <CCol md={6}>
                  <CFormLabel>2. Seleccionar Tipo de Comprobante</CFormLabel>
                  <SelectGenerico 
                    options={tiposComprobante.map(t => ({ value: t.id_tipo_comprobante, label: t.nombre }))}
                    value={
                      tipoComprobanteSeleccionado 
                      ? { value: tipoComprobanteSeleccionado, label: tiposComprobante.find(t => t.id_tipo_comprobante == tipoComprobanteSeleccionado)?.nombre }
                      : null
                    }
                    onChange={(option) => setTipoComprobanteSeleccionado(option ? option.value : '')}
                    isDisabled={loading || saving}
                    placeholder="-- Elige un tipo de comprobante --"
                    isClearable
                  />
                </CCol>
              </CRow>
            </CardGenerico>

            {loading && (
              <div className="text-center my-4"><CSpinner color="primary" /></div>
            )}

            {!loading && tipoComprobanteSeleccionado === '' && (
              <div className="text-center my-5 text-muted">
                <h5>Selecciona un Alcance y un Tipo de Comprobante para comenzar a editar.</h5>
              </div>
            )}

            {!loading && tipoComprobanteSeleccionado !== '' && (
              <CRow>
                {/* LADO IZQUIERDO: Formulario */}
                <CCol md={7}>
                  <CForm onSubmit={handleSubmit}>
                           {/* SECCIÓN 1: LOGO */}
                    <div className="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
                      <h5 className="mb-0">Sección 1: Logo {isGlobal ? '(Global)' : '(Sucursal)'}</h5>
                      <CFormSwitch
                        id="switch-mostrar-logo"
                        label={config.visibilidad_secciones?.mostrar_logo !== false ? 'Mostrar Logo' : 'Ocultar Logo'}
                        checked={config.visibilidad_secciones?.mostrar_logo !== false}
                        onChange={() => handleToggleVisibilidad('mostrar_logo')}
                      />
                    </div>
                    <p className="text-muted small">
                      {!isGlobal && 'Sube un logo si deseas sobreescribir el logo global para este tipo de ticket en esta sucursal.'}
                    </p>
                    <CRow className="mb-4">
                      <CCol md={12}>
                        <CFormLabel htmlFor="logo1Input">Logo Principal (Se ajustará a 500x400 px)</CFormLabel>
                        <CFormInput 
                          type="file" 
                          id="logo1Input" 
                          accept="image/*" 
                          onChange={(e) => handleFileChange(e, 'logo1')} 
                          disabled={config.visibilidad_secciones?.mostrar_logo === false}
                        />
                        {config.visibilidad_secciones?.mostrar_logo === false && (
                          <div className="text-warning small mt-1">⚠️ El bloque del logo está suprimido en este tipo de ticket.</div>
                        )}
                      </CCol>
                    </CRow>

                    {/* SECCIÓN 2 Y 3: EMPRESA Y AGENCIA */}
                    <h5 className="mb-3 border-bottom pb-2">Sección 2 y 3: Empresa y Agencia</h5>
                    <p className="text-muted small">
                      {!isGlobal && 'Deja un campo vacío si quieres que se siga utilizando el texto Global por defecto.'}
                    </p>
                    <CRow className="mb-4">
                      <CCol md={12} className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <CFormLabel className="mb-0">Nombre de la Empresa</CFormLabel>
                          <CFormSwitch
                            id="switch-mostrar-empresa-nombre"
                            label={config.visibilidad_secciones?.mostrar_empresa_nombre !== false ? 'Visible' : 'Oculto'}
                            checked={config.visibilidad_secciones?.mostrar_empresa_nombre !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_empresa_nombre')}
                          />
                        </div>
                        <CFormInput 
                          name="empresa_nombre" 
                          value={config.empresa_nombre || ''} 
                          onChange={handleInputChange} 
                          required={isGlobal && config.visibilidad_secciones?.mostrar_empresa_nombre !== false} 
                          placeholder={!isGlobal ? globalConfig?.empresa_nombre : ''}
                          disabled={config.visibilidad_secciones?.mostrar_empresa_nombre === false}
                        />
                      </CCol>
                      <CCol md={12} className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <CFormLabel className="mb-0">Mensaje de la Empresa (Eslogan)</CFormLabel>
                          <CFormSwitch
                            id="switch-mostrar-mensaje-empresa"
                            label={config.visibilidad_secciones?.mostrar_mensaje_empresa !== false ? 'Visible' : 'Oculto'}
                            checked={config.visibilidad_secciones?.mostrar_mensaje_empresa !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_mensaje_empresa')}
                          />
                        </div>
                        <CFormInput 
                          name="empresa_mensaje" 
                          value={config.empresa_mensaje || ''} 
                          onChange={handleInputChange}
                          placeholder={!isGlobal ? globalConfig?.empresa_mensaje : ''}
                          disabled={config.visibilidad_secciones?.mostrar_mensaje_empresa === false}
                        />
                      </CCol>
                      <CCol md={12}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <CFormLabel className="mb-0">Información de Agencia (Telf/Dir y Caja)</CFormLabel>
                          <CFormSwitch
                            id="switch-mostrar-agencia-info"
                            label={config.visibilidad_secciones?.mostrar_agencia_info !== false ? 'Visible' : 'Oculto'}
                            checked={config.visibilidad_secciones?.mostrar_agencia_info !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_agencia_info')}
                          />
                        </div>
                        <CFormTextarea 
                          name="agencia_info" 
                          value={config.agencia_info || ''} 
                          onChange={handleInputChange} 
                          rows={4}
                          placeholder={!isGlobal ? globalConfig?.agencia_info : "AGENCIA MULTIBANCARIA\nTelf: ...\nDir: ..."}
                          disabled={config.visibilidad_secciones?.mostrar_agencia_info === false}
                        />
                      </CCol>
                    </CRow>

                    {/* SECCIÓN 7 Y 8: MENSAJES FINALES */}
                    <h5 className="mb-3 border-bottom pb-2">Sección 7 y 8: Mensajes Finales</h5>
                    <CRow className="mb-4">
                      <CCol md={12} className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <CFormLabel className="mb-0">Mensaje Principal (Pie de Ticket)</CFormLabel>
                          <CFormSwitch
                            id="switch-mostrar-msj-sec-7"
                            label={config.visibilidad_secciones?.mostrar_msj_sec_7 !== false ? 'Visible' : 'Oculto'}
                            checked={config.visibilidad_secciones?.mostrar_msj_sec_7 !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_msj_sec_7')}
                          />
                        </div>
                        <CFormTextarea 
                          name="msj_sec_7" 
                          value={config.msj_sec_7 || ''} 
                          onChange={handleInputChange} 
                          maxLength={500} 
                          rows={3} 
                          placeholder={!isGlobal ? globalConfig?.msj_sec_7 : ''}
                          disabled={config.visibilidad_secciones?.mostrar_msj_sec_7 === false}
                        />
                        <div className="text-end text-muted small">{config.msj_sec_7?.length || 0}/500</div>
                      </CCol>
                      <CCol md={12}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <CFormLabel className="mb-0">Mensaje Secundario / Horarios</CFormLabel>
                          <CFormSwitch
                            id="switch-mostrar-msj-sec-8"
                            label={config.visibilidad_secciones?.mostrar_msj_sec_8 !== false ? 'Visible' : 'Oculto'}
                            checked={config.visibilidad_secciones?.mostrar_msj_sec_8 !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_msj_sec_8')}
                          />
                        </div>
                        <CFormTextarea 
                          name="msj_sec_8" 
                          value={config.msj_sec_8 || ''} 
                          onChange={handleInputChange} 
                          maxLength={300} 
                          rows={2} 
                          placeholder={!isGlobal ? globalConfig?.msj_sec_8 : ''}
                          disabled={config.visibilidad_secciones?.mostrar_msj_sec_8 === false}
                        />
                        <div className="text-end text-muted small">{config.msj_sec_8?.length || 0}/300</div>
                      </CCol>
                    </CRow>

                    {/* SECCIÓN AUDITORÍA Y CONFORMIDAD */}
                    <h5 className="mb-3 border-bottom pb-2">Auditoría y Conformidad</h5>
                    <CRow className="mb-4">
                      <CCol md={6} className="mb-2">
                        <div className="p-3 border rounded bg-body-tertiary d-flex justify-content-between align-items-center">
                          <div>
                            <div className="fw-semibold">Atendido por y Fecha</div>
                            <small className="text-muted">Pie de auditoría del cajero</small>
                          </div>
                          <CFormSwitch
                            id="switch-mostrar-auditoria"
                            checked={config.visibilidad_secciones?.mostrar_auditoria !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_auditoria')}
                          />
                        </div>
                      </CCol>
                      <CCol md={6} className="mb-2">
                        <div className="p-3 border rounded bg-body-tertiary d-flex justify-content-between align-items-center">
                          <div>
                            <div className="fw-semibold">Firma y Huella Digital</div>
                            <small className="text-muted">Recuadro de entrega de dinero</small>
                          </div>
                          <CFormSwitch
                            id="switch-mostrar-firma-huella"
                            checked={config.visibilidad_secciones?.mostrar_firma_huella !== false}
                            onChange={() => handleToggleVisibilidad('mostrar_firma_huella')}
                          />
                        </div>
                      </CCol>
                    </CRow>

                    <div className="d-flex justify-content-between mb-4">
                      <CButton color="secondary" type="button" onClick={handleActualizarVistaPrevia}>
                        👁️ Actualizar Vista Previa
                      </CButton>
                      <CButton color="primary" type="submit" disabled={saving}>
                        {saving ? <CSpinner size="sm" /> : '💾 Guardar Configuración'}
                      </CButton>
                    </div>

                  </CForm>
                </CCol>
                
                {/* LADO DERECHO: Previsualización PDF */}
                <CCol md={5} className="border-start ps-4">
                  <h5 className="mb-3 pb-2 text-center text-muted">Vista Previa del Ticket</h5>
                  <div style={{ width: '100%', height: '600px', backgroundColor: '#f0f0f0', borderRadius: '8px', overflow: 'hidden' }}>
                    {previewConfig && (
                      <PDFViewer width="100%" height="100%" showToolbar={false}>
                        <TicketPDF 
                          config={previewConfig} 
                          remesa={mockRemesa} 
                          tipoComprobante={tipoNombre} 
                          modoVista="preview" 
                        />
                      </PDFViewer>
                    )}
                  </div>
                </CCol>
              </CRow>
            )}
          </CCardBody>
        </CardGenerico>
      </CCol>
    </CRow>
  );
};

export default TicketConfig;
