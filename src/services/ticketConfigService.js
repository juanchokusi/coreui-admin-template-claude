import { supabase } from './supabase';

// Obtener los tipos de comprobantes activos
export const getTiposComprobante = async (idEmpresa = null) => {
  try {
    const params = idEmpresa ? { p_id_empresa: Number(idEmpresa) } : {};
    let { data, error } = await supabase.rpc('sp_obtener_tipos_comprobante', params);

    // Fallback si la función no acepta p_id_empresa
    if (error && (error.code === 'PGRST202' || error.message?.includes('schema cache'))) {
      const fallback = await supabase.rpc('sp_obtener_tipos_comprobante');
      if (!fallback.error) {
        data = fallback.data;
        error = null;
      }
    }

    if (error) throw error;
    return data?.datos || [];
  } catch (error) {
    console.error('Error fetching tipos comprobante:', error);
    throw error;
  }
};

// Obtener la configuración actual del ticket mediante procedimiento almacenado
export const getTicketConfig = async (token, idEmpresa, idSucursal = null, idTipoComprobante = null) => {
  try {
    let { data, error } = await supabase.rpc('sp_obtener_configuracion_ticket', {
      p_token: token,
      p_id_empresa: idEmpresa ? Number(idEmpresa) : null,
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      p_id_tipo_comprobante: idTipoComprobante ? Number(idTipoComprobante) : null
    });

    // Fallback de compatibilidad si la firma en base de datos no tiene p_token
    if (error && (error.code === 'PGRST202' || error.message?.includes('schema cache'))) {
      const fallback = await supabase.rpc('sp_obtener_configuracion_ticket', {
        p_id_empresa: idEmpresa ? Number(idEmpresa) : null,
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
        p_id_tipo_comprobante: idTipoComprobante ? Number(idTipoComprobante) : null
      });
      if (!fallback.error) {
        data = fallback.data;
        error = null;
      }
    }

    if (error) throw error;
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'Error al obtener la configuración del ticket.');
    }

    const globalData = data?.globalData || (data?.datos ? data.datos : {}) || {};
    const branchData = data?.branchData || {};

    const defaultVisibilidad = {
      mostrar_logo: true,
      mostrar_empresa_nombre: true,
      mostrar_mensaje_empresa: true,
      mostrar_agencia_info: true,
      mostrar_msj_sec_7: true,
      mostrar_msj_sec_8: true,
      mostrar_firma_huella: true,
      mostrar_auditoria: true
    };

    const visibilidadGlobal = globalData?.visibilidad_secciones || {};
    const visibilidadBranch = branchData?.visibilidad_secciones || {};

    const visibilidadFinal = {
      ...defaultVisibilidad,
      ...visibilidadGlobal,
      ...visibilidadBranch
    };

    const result = {
      logo_1_url: branchData?.logo_1_url || globalData?.logo_1_url || '',
      empresa_nombre: branchData?.empresa_nombre || globalData?.empresa_nombre || '',
      empresa_mensaje: branchData?.empresa_mensaje || globalData?.empresa_mensaje || '',
      agencia_info: branchData?.agencia_info || globalData?.agencia_info || '',
      msj_sec_7: branchData?.msj_sec_7 || globalData?.msj_sec_7 || '',
      msj_sec_8: branchData?.msj_sec_8 || globalData?.msj_sec_8 || '',
      visibilidad_secciones: visibilidadFinal
    };

    return {
      globalData,
      branchData,
      result
    };
  } catch (error) {
    console.error('Error fetching ticket config:', error);
    throw error;
  }
};

// Actualizar la configuración del ticket usando RPC
export const updateTicketConfig = async (token, idEmpresa, idSucursal = null, idTipoComprobante, configData) => {
  try {
    let { data, error } = await supabase.rpc('sp_guardar_configuracion_ticket', {
      p_token: token,
      p_id_empresa: Number(idEmpresa),
      p_id_sucursal: idSucursal ? Number(idSucursal) : null,
      p_id_tipo_comprobante: Number(idTipoComprobante),
      p_logo_1_url: configData.logo_1_url || null,
      p_empresa_nombre: configData.empresa_nombre,
      p_empresa_mensaje: configData.empresa_mensaje,
      p_agencia_info: configData.agencia_info,
      p_msj_sec_7: configData.msj_sec_7,
      p_msj_sec_8: configData.msj_sec_8,
      p_visibilidad_secciones: configData.visibilidad_secciones || null
    });

    // Fallback de compatibilidad si la firma remota aún no acepta p_visibilidad_secciones
    if (error && (error.code === 'PGRST202' || error.message?.includes('p_visibilidad_secciones') || error.message?.includes('schema cache'))) {
      const fallback = await supabase.rpc('sp_guardar_configuracion_ticket', {
        p_token: token,
        p_id_empresa: Number(idEmpresa),
        p_id_sucursal: idSucursal ? Number(idSucursal) : null,
        p_id_tipo_comprobante: Number(idTipoComprobante),
        p_logo_1_url: configData.logo_1_url || null,
        p_empresa_nombre: configData.empresa_nombre,
        p_empresa_mensaje: configData.empresa_mensaje,
        p_agencia_info: configData.agencia_info,
        p_msj_sec_7: configData.msj_sec_7,
        p_msj_sec_8: configData.msj_sec_8
      });
      if (!fallback.error) {
        data = fallback.data;
        error = null;
      }
    }

    if (error) throw error;
    if (data && data.exito === false) {
      throw new Error(data.mensaje || 'Error al guardar configuración');
    }
    return true;
  } catch (error) {
    console.error('Error updating ticket config:', error);
    throw error;
  }
};

// Subir logo al bucket Storage
export const uploadTicketLogo = async (file, fileName) => {
  try {
    const fileExt = file.name.split('.').pop();
    const filePath = `${fileName}_${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('logos_ticket')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    // Obtener la URL pública
    const { data } = supabase.storage
      .from('logos_ticket')
      .getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error('Error uploading logo:', error);
    throw error;
  }
};
