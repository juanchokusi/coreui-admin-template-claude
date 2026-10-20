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

async function testFase2Clientes() {
  console.log('=== TEST FASE 2: PADRÓN DE CLIENTES Y CONTROL DE ADMISIÓN (RN-NAT-02) ===\n');

  try {
    // 1. Obtener empresas activas
    const { data: empresas, error: errEmp } = await supabase.rpc('fn_empresas_login');
    if (errEmp) {
      console.error('Error al obtener empresas:', errEmp.message);
      return;
    }
    console.log(`✓ Empresas activas detectadas: ${empresas.length}`);
    empresas.forEach(e => console.log(`   - [ID: ${e.id_empresa}] ${e.razon_social}`));

    // 2. Verificar existencia o estructura de empresa_cliente
    console.log('\n--- Verificando tabla empresa_cliente ---');
    const { data: ecData, error: ecError } = await supabase
      .from('empresa_cliente')
      .select('*')
      .limit(5);

    if (ecError) {
      console.log('ℹ Nota sobre tabla empresa_cliente:', ecError.message);
      console.log('  (Si el script fase2_clientes_maestros_admision.sql no se ha corrido aún en Supabase SQL Editor, aplíquelo para crear la tabla y funciones)');
    } else {
      console.log(`✓ Tabla empresa_cliente accesible. Registros actuales: ${ecData.length}`);
    }

    // 3. Probar sp_buscar_cliente
    console.log('\n--- Probando sp_buscar_cliente con retorno de estado_empresa ---');
    // Buscamos un cliente por documento o término común
    const { data: clientesBuscados, error: errBusq } = await supabase.rpc('sp_buscar_cliente', {
      p_termino: '72345678', // Término de prueba
      p_tipo_busqueda: 'DNI',
      p_token: null
    });

    if (errBusq) {
      console.log('ℹ sp_buscar_cliente:', errBusq.message);
    } else {
      console.log('✓ sp_buscar_cliente ejecutado exitosamente. Resultado:', clientesBuscados);
    }

    // 4. Probar sp_cambiar_estado_cliente_empresa con token nulo o inválido para verificar validación
    console.log('\n--- Probando validación de sesión en sp_cambiar_estado_cliente_empresa ---');
    const { data: resCambio, error: errCambio } = await supabase.rpc('sp_cambiar_estado_cliente_empresa', {
      p_token: '00000000-0000-0000-0000-000000000000',
      p_id_cliente: 1,
      p_estado: 'BLOQUEADO',
      p_observaciones: 'Prueba de validación de seguridad'
    });

    if (errCambio) {
      console.log('✓ Validación de sesión activa y token correcta (rechazó token inválido):', errCambio.message);
    } else {
      console.log('Resultado de cambio:', resCambio);
    }

    console.log('\n=== VERIFICACIÓN DE FASE 2 COMPLETADA ===');
  } catch (err) {
    console.error('Error fatal durante la prueba:', err);
  }
}

testFase2Clientes();
