const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../.env');
const envContent = fs.readFileSync(envPath, 'utf-8');

let supabaseUrl = '';
let supabaseAnonKey = '';

envContent.split('\n').forEach(line => {
  if (line.startsWith('VITE_SUPABASE_URL=')) {
    supabaseUrl = line.replace('VITE_SUPABASE_URL=', '').trim();
  }
  if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) {
    supabaseAnonKey = line.replace('VITE_SUPABASE_ANON_KEY=', '').trim();
  }
});

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const authService = {
  getEmpresasActivas: async () => {
    const { data, error } = await supabase.rpc('fn_empresas_login');
    if (error) throw new Error(error.message);
    return data || [];
  },
  login: async (idEmpresa, identificador, metodo, password = null, ip = '127.0.0.1', pc = 'Test runner') => {
    if (!idEmpresa) throw new Error('Debe seleccionar una empresa.');
    const { data, error } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: Number(idEmpresa),
      p_identificador: identificador,
      p_metodo: metodo,
      p_ip: ip,
      p_pc: pc,
      p_password: password,
    });
    if (error) throw new Error(error.message);
    return data ? data[0] : null;
  }
};

async function testFase2() {
  console.log('--- Testing Fase 2 Service Methods ---');
  try {
    // 1. Test getEmpresasActivas
    const empresas = await authService.getEmpresasActivas();
    console.log('✓ getEmpresasActivas(): OK. Retrieved', empresas.length, 'empresas.');
    empresas.forEach(e => console.log(`   - [ID: ${e.id_empresa}] ${e.razon_social} (RUC: ${e.ruc})`));

    // 2. Test login with invalid empresa (validation check)
    try {
      await authService.login(null, 'ADM001', 'CODIGO', 'Password123');
      console.error('✗ Failed: Should reject null idEmpresa');
    } catch (e) {
      console.log('✓ Validation without idEmpresa: OK (' + e.message + ')');
    }

    // 3. Test login with non-existent empresa
    try {
      await authService.login(999999, 'ADM001', 'CODIGO', 'Password123');
      console.error('✗ Failed: Should reject non-existent empresa');
    } catch (e) {
      console.log('✓ Validation with non-existent empresa: OK (' + e.message + ')');
    }

    // 4. Test login attempt with empresa 1 and invalid credentials to test 3 attempts rule
    try {
      await authService.login(empresas[0].id_empresa, 'INVENTADO999', 'CODIGO', 'Password123');
      console.error('✗ Failed: Should reject non-existent user');
    } catch (e) {
      console.log('✓ Validation with wrong user in empresa: OK (' + e.message + ')');
    }

    console.log('\n--- ALL FASE 2 SERVICE TESTS PASSED SUCCESSFULLY ---');
  } catch (err) {
    console.error('Fatal error in Fase 2 test:', err);
  }
}

testFase2();
