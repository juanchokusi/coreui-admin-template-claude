const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envContent = fs.readFileSync(path.resolve(__dirname, '../.env'), 'utf-8');
let supabaseUrl = '', supabaseAnonKey = '';
envContent.split('\n').forEach(line => {
  if (line.startsWith('VITE_SUPABASE_URL=')) supabaseUrl = line.replace('VITE_SUPABASE_URL=', '').trim();
  if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) supabaseAnonKey = line.replace('VITE_SUPABASE_ANON_KEY=', '').trim();
});

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testFase4() {
  console.log('=====================================================');
  console.log('VERIFICACIÓN FASE 4: BLINDAJE TRANSACCIONAL MULTI-EMPRESA');
  console.log('=====================================================');

  try {
    // 1. Iniciar sesión en Empresa 1 y Empresa 4
    const { data: log1 } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: 1,
      p_identificador: '12345678',
      p_metodo: 'DNI',
      p_ip: '127.0.0.1',
      p_pc: 'Test',
      p_password: '123456'
    });
    const token1 = log1[0].token;

    const { data: log4 } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: 4,
      p_identificador: '12345678',
      p_metodo: 'DNI',
      p_ip: '127.0.0.1',
      p_pc: 'Test',
      p_password: '123456'
    });
    const token4 = log4[0].token;

    console.log('[SESIONES] Token Empresa 1:', token1);
    console.log('[SESIONES] Token Empresa 4:', token4);

    // 2. Test RN-NAT-04: Intentar registrar remesa en Empresa 4 usando sucursales de Empresa 1 (ej: id_sucursal=1)
    console.log('\n[TEST 1] Registrar remesa en Empresa 4 con sucursal origen de Empresa 1 (id_sucursal=1):');
    const resRemesaCruzada = await supabase.rpc('sp_guardar_remesa', {
      p_token: token4,
      p_id_remitente: 1,
      p_id_beneficiario: 2,
      p_id_sucursal_origen: 1, // Sucursal de Empresa 1
      p_id_sucursal_destino: 48, // Sucursal de Empresa 4
      p_monto: 100.00,
      p_comision: 5.00,
      p_otros_gastos: 0.00,
      p_modo_entrega: 'EFECTIVO',
      p_id_cuenta_cliente: null,
      p_id_billetera_digital: null,
      p_observacion: 'Prueba cruzada',
      p_moneda: 'PEN',
      p_moneda_pago: 'PEN',
      p_tipo_cambio: 1.00
    });
    if (resRemesaCruzada.error) {
      console.log('  -> Mensaje:', resRemesaCruzada.error.message);
      if (resRemesaCruzada.error.message.includes('no pertenece a la empresa de su sesión')) {
        console.log('  -> [PASÓ ✓] Rechazado categóricamente por violación de RN-NAT-04 (sucursales intra-empresa).');
      } else {
        console.log('  -> [ALERTA ⚠️] Error inesperado:', resRemesaCruzada.error.message);
      }
    } else {
      console.log('  -> [FALLÓ ❌] El sistema PERMITIÓ una remesa inter-empresa:', resRemesaCruzada.data);
    }

    // 3. Registrar remesa legítima en Empresa 4 con sus propias sucursales (48 y 25)
    console.log('\n[TEST 2] Registrar remesa legítima en Empresa 4 con sus propias sucursales (48 y 25):');
    const resRemesaValida = await supabase.rpc('sp_guardar_remesa', {
      p_token: token4,
      p_id_remitente: 1,
      p_id_beneficiario: 2,
      p_id_sucursal_origen: 48,
      p_id_sucursal_destino: 25,
      p_monto: 150.00,
      p_comision: 7.50,
      p_otros_gastos: 0.00,
      p_modo_entrega: 'EFECTIVO',
      p_id_cuenta_cliente: null,
      p_id_billetera_digital: null,
      p_observacion: 'Remesa intra-empresa PANTERA',
      p_moneda: 'PEN',
      p_moneda_pago: 'PEN',
      p_tipo_cambio: 1.00
    });

    let idRemesaEmpresa4 = null;
    if (resRemesaValida.data && resRemesaValida.data.id_remesa) {
      idRemesaEmpresa4 = resRemesaValida.data.id_remesa;
      console.log(`  -> [PASÓ ✓] Remesa creada en Empresa 4: ID=${idRemesaEmpresa4}, Código=${resRemesaValida.data.codigo_remesa}`);
    } else {
      console.log('  -> Error al crear remesa legítima:', resRemesaValida.error?.message);
    }

    // 4. Intentar anular la remesa de Empresa 4 usando el token de Empresa 1
    if (idRemesaEmpresa4) {
      console.log(`\n[TEST 3] Intentar anular remesa de Empresa 4 (ID: ${idRemesaEmpresa4}) usando token de Empresa 1:`);
      const resAnularCruzado = await supabase.rpc('sp_anular_remesa', {
        p_token: token1,
        p_id_remesa: idRemesaEmpresa4,
        p_motivo: 'Intento de anulación indebida inter-empresa'
      });
      if (resAnularCruzado.data && resAnularCruzado.data.exito === false) {
        console.log('  -> Mensaje:', resAnularCruzado.data.mensaje);
        console.log('  -> [PASÓ ✓] Correctamente BLOQUEADO: No se permite anular remesas de otras empresas.');
      } else if (resAnularCruzado.error) {
        console.log('  -> Error recibido:', resAnularCruzado.error.message);
      } else {
        console.log('  -> [FALLÓ ❌] Se permitió anulación cruzada:', resAnularCruzado.data);
      }
    }

    // 5. Listar remesas pendientes con token de Empresa 4
    console.log('\n[TEST 4] Listar remesas pendientes con token de Empresa 4:');
    const { data: remPend4, error: errPend4 } = await supabase.rpc('sp_listar_remesas_pendientes', { p_token: token4 });
    if (errPend4) {
      console.log('  -> Error al listar pendientes:', errPend4.message);
    } else {
      console.log(`  -> [PASÓ ✓] Recuperadas ${remPend4?.length || 0} remesas pendientes para Empresa 4.`);
      if (remPend4 && remPend4.length > 0) {
        remPend4.slice(0, 3).forEach(r => console.log(`     * ID: ${r.id_remesa} | Código: ${r.codigo_remesa} | Monto: S/ ${r.monto} | Origen: ${r.origen}`));
      }
    }

    // 6. Listar remesas con filtros con token de Empresa 4
    console.log('\n[TEST 5] Listar remesas filtros con token de Empresa 4 (aislamiento):');
    const { data: remFilt4, error: errFilt4 } = await supabase.rpc('sp_listar_remesas_filtros', { p_token: token4 });
    if (errFilt4) {
      console.log('  -> Error al listar con filtros:', errFilt4.message);
    } else {
      console.log(`  -> [PASÓ ✓] Recuperadas ${remFilt4?.length || 0} remesas con filtros para Empresa 4.`);
    }

  } catch (err) {
    console.error('Error durante la ejecución del test:', err);
  }
}

testFase4();
