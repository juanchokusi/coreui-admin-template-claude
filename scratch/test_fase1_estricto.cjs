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

async function testFase1() {
  console.log('=====================================================');
  console.log('VERIFICACIÓN FASE 1: AISLAMIENTO ESTRICTO DE LOGIN');
  console.log('=====================================================');

  // Test 1: Intento de ingreso con ADMIN (12345678) a Empresa 3 (donde NO debe existir)
  console.log('\n[TEST 1] Admin 12345678 intentando acceder a Empresa 3 (Multi Envios SRL):');
  const resEmp3 = await supabase.rpc('sp_login_empleado', {
    p_id_empresa: 3,
    p_identificador: '12345678',
    p_metodo: 'DNI',
    p_ip: '127.0.0.1',
    p_pc: 'Test Runner',
    p_password: '123456'
  });
  if (resEmp3.error) {
    console.log('  -> Mensaje recibido:', resEmp3.error.message);
    if (resEmp3.error.message.includes('Credenciales inválidas o el usuario no está autorizado')) {
      console.log('  -> [PASÓ ✓] Correctamente RECHAZADO: no hay bypass para ADMIN en empresas ajenas.');
    } else {
      console.log('  -> [ALERTA ⚠️] El error no es de autorización:', resEmp3.error.message);
    }
  } else {
    console.log('  -> [FALLÓ ❌] El sistema PERMITIÓ el acceso cruzado a Empresa 3 para un ADMIN de Empresa 1 (Sesión ID: ' + resEmp3.data[0].id_sesion + ').');
  }

  // Test 2: Intento de ingreso de Cajero/Operador (23235689) a Empresa 4
  console.log('\n[TEST 2] Operador 23235689 intentando acceder a Empresa 4 (PANTERA):');
  const resOpEmp4 = await supabase.rpc('sp_login_empleado', {
    p_id_empresa: 4,
    p_identificador: '23235689',
    p_metodo: 'DNI',
    p_ip: '127.0.0.1',
    p_pc: 'Test Runner',
    p_password: '123456'
  });
  if (resOpEmp4.error && resOpEmp4.error.message.includes('Credenciales inválidas o el usuario no está autorizado')) {
    console.log('  -> [PASÓ ✓] Correctamente RECHAZADO: Operador bloqueado de empresas ajenas.');
  } else {
    console.log('  -> Resultado:', resOpEmp4.error ? resOpEmp4.error.message : 'Permitido');
  }

  // Test 3: Ingreso legítimo en Empresa 1 con DNI 12345678
  console.log('\n[TEST 3] Admin 12345678 accediendo legítimamente a Empresa 1 (Money Flash SRL):');
  const resEmp1 = await supabase.rpc('sp_login_empleado', {
    p_id_empresa: 1,
    p_identificador: '12345678',
    p_metodo: 'DNI',
    p_ip: '127.0.0.1',
    p_pc: 'Test Runner',
    p_password: '123456'
  });
  if (resEmp1.data && resEmp1.data.length > 0) {
    const ses = resEmp1.data[0];
    console.log(`  -> [PASÓ ✓] Sesión iniciada: id_empleado=${ses.id_empleado}, empresa=${ses.nombre_empresa} (ID: ${ses.id_empresa})`);
  } else {
    console.log('  -> Error:', resEmp1.error?.message);
  }

  // Test 4: Ingreso legítimo en Empresa 4 con DNI 12345678 (tras correr la semilla)
  console.log('\n[TEST 4] Admin 12345678 accediendo a Empresa 4 (PANTERA):');
  const resEmp4 = await supabase.rpc('sp_login_empleado', {
    p_id_empresa: 4,
    p_identificador: '12345678',
    p_metodo: 'DNI',
    p_ip: '127.0.0.1',
    p_pc: 'Test Runner',
    p_password: '123456'
  });
  if (resEmp4.data && resEmp4.data.length > 0) {
    const ses = resEmp4.data[0];
    console.log(`  -> Sesión: id_empleado=${ses.id_empleado}, empresa=${ses.nombre_empresa} (ID: ${ses.id_empresa})`);
    if (ses.id_empleado !== 6) {
      console.log('  -> [PASÓ ✓] Tiene un id_empleado PROPIO e independiente para Empresa 4.');
    } else {
      console.log('  -> [ALERTA ⚠️] Sigue usando id_empleado=6 (requiere ejecutar el script SQL de Fase 1 en Supabase).');
    }
  } else {
    console.log('  -> Error:', resEmp4.error?.message);
  }
}

testFase1();
