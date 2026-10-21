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

async function testFase2() {
  console.log('=====================================================');
  console.log('VERIFICACIÓN FASE 2: TOKEN CONTEXT (ID_EMPRESA)');
  console.log('=====================================================');

  try {
    // 1. Login en Empresa 1 (Money Flash SRL)
    const { data: log1, error: errLog1 } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: 1,
      p_identificador: '12345678',
      p_metodo: 'DNI',
      p_ip: '127.0.0.1',
      p_pc: 'Test Runner',
      p_password: '123456'
    });
    if (errLog1 || !log1 || log1.length === 0) {
      throw new Error('Error al loguear en Empresa 1: ' + errLog1?.message);
    }
    const token1 = log1[0].token;
    console.log('\n[LOGIN 1] Sesión iniciada en Empresa 1 (Token:', token1, ')');

    // 2. Verificar fn_validar_token para Empresa 1
    const { data: val1, error: errVal1 } = await supabase.rpc('fn_validar_token', { p_token: token1 });
    if (errVal1) {
      console.log('  -> [ALERTA ⚠️] fn_validar_token falló:', errVal1.message);
    } else {
      console.log('  -> fn_validar_token retorno:', val1[0]);
      if (val1[0].id_empresa === 1) {
        console.log('  -> [PASÓ ✓] fn_validar_token devolvió id_empresa = 1 correctamente.');
      } else if (val1[0].id_empresa === undefined) {
        console.log('  -> [ALERTA ⚠️] fn_validar_token NO tiene la columna id_empresa (falta correr el script SQL de Fase 2).');
      } else {
        console.log('  -> [FALLÓ ❌] id_empresa incorrecto:', val1[0].id_empresa);
      }
    }

    // 3. Login en Empresa 4 (PANTERA)
    const { data: log4, error: errLog4 } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: 4,
      p_identificador: '12345678',
      p_metodo: 'DNI',
      p_ip: '127.0.0.1',
      p_pc: 'Test Runner',
      p_password: '123456'
    });
    if (errLog4 || !log4 || log4.length === 0) {
      throw new Error('Error al loguear en Empresa 4: ' + errLog4?.message);
    }
    const token4 = log4[0].token;
    console.log('\n[LOGIN 4] Sesión iniciada en Empresa 4 (Token:', token4, ')');

    // 4. Verificar fn_validar_token para Empresa 4
    const { data: val4, error: errVal4 } = await supabase.rpc('fn_validar_token', { p_token: token4 });
    if (errVal4) {
      console.log('  -> [ALERTA ⚠️] fn_validar_token falló:', errVal4.message);
    } else {
      console.log('  -> fn_validar_token retorno:', val4[0]);
      if (val4[0].id_empresa === 4) {
        console.log('  -> [PASÓ ✓] fn_validar_token devolvió id_empresa = 4 correctamente.');
      } else if (val4[0].id_empresa === undefined) {
        console.log('  -> [ALERTA ⚠️] fn_validar_token NO tiene la columna id_empresa (falta correr el script SQL de Fase 2).');
      } else {
        console.log('  -> [FALLÓ ❌] id_empresa incorrecto:', val4[0].id_empresa);
      }
    }

    // 5. Probar función utilitaria fn_empresa_sesion
    const { data: empSes, error: errEmpSes } = await supabase.rpc('fn_empresa_sesion', { p_token: token4 });
    if (errEmpSes) {
      console.log('  -> fn_empresa_sesion aún no existe o falló:', errEmpSes.message);
    } else {
      console.log('  -> [PASÓ ✓] fn_empresa_sesion(token4) retorno directo:', empSes);
    }

  } catch (err) {
    console.error('Error durante la prueba:', err.message);
  }
}

testFase2();
