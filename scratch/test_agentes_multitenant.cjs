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

async function testAgentesMultiTenant() {
  console.log('================================================================');
  console.log('VERIFICACIÓN MULTI-TENANT: AGENTES BANCARIOS (ADMIN & OPERACIONES)');
  console.log('================================================================');

  try {
    // 1. Iniciar sesión en Empresa 1 y Empresa 4
    const { data: log1, error: errLog1 } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: 1,
      p_identificador: '12345678',
      p_metodo: 'DNI',
      p_ip: '127.0.0.1',
      p_pc: 'Test-Agentes',
      p_password: '123456'
    });
    if (errLog1 || !log1 || log1.length === 0) throw new Error('Error login Empresa 1: ' + (errLog1?.message || 'No token'));
    const token1 = log1[0].token;

    const { data: log4, error: errLog4 } = await supabase.rpc('sp_login_empleado', {
      p_id_empresa: 4,
      p_identificador: '12345678',
      p_metodo: 'DNI',
      p_ip: '127.0.0.1',
      p_pc: 'Test-Agentes',
      p_password: '123456'
    });
    if (errLog4 || !log4 || log4.length === 0) throw new Error('Error login Empresa 4: ' + (errLog4?.message || 'No token'));
    const token4 = log4[0].token;

    console.log('[SESIONES] Token Empresa 1:', token1);
    console.log('[SESIONES] Token Empresa 4:', token4);

    // TEST 1: sp_listar_agentes_bancarios con Token de Empresa 4
    console.log('\n[TEST 1] Listar agentes con token de Empresa 4 (debe retornar SOLO agentes de PANTERA):');
    const { data: agentes4, error: errAg4 } = await supabase.rpc('sp_listar_agentes_bancarios', { p_token: token4 });
    if (errAg4) {
      console.log('  -> Error:', errAg4.message);
    } else {
      const otros = agentes4.filter(a => a.id_empresa !== 4);
      console.log(`  -> Cantidad de agentes recuperados: ${agentes4.length}`);
      if (otros.length === 0 && agentes4.length > 0) {
        console.log('  -> [PASÓ ✓] Aislamiento 100% puro: Todos los agentes pertenecen a Empresa 4.');
        agentes4.forEach(a => console.log(`     * ID: ${a.id_agente} | ${a.nombre_agente} | Banco: ${a.banco_abreviatura} | Cta: ${a.numero_cuenta} | Sucursal: ${a.sucursal_nombre || 'Sin sucursal'}`));
      } else {
        console.log(`  -> [FALLÓ ❌] Fuga de agentes: Se encontraron ${otros.length} agentes de otras empresas!`);
      }
    }

    // TEST 2: sp_listar_agentes_bancarios con Token de Empresa 1
    console.log('\n[TEST 2] Listar agentes con token de Empresa 1 (debe retornar SOLO agentes de Money Flash):');
    const { data: agentes1, error: errAg1 } = await supabase.rpc('sp_listar_agentes_bancarios', { p_token: token1 });
    if (errAg1) {
      console.log('  -> Error:', errAg1.message);
    } else {
      const otros1 = agentes1.filter(a => a.id_empresa !== 1);
      console.log(`  -> Cantidad de agentes recuperados: ${agentes1.length}`);
      if (otros1.length === 0 && agentes1.length > 0) {
        console.log('  -> [PASÓ ✓] Aislamiento 100% puro: Todos los agentes pertenecen a Empresa 1.');
      } else {
        console.log(`  -> [FALLÓ ❌] Fuga de agentes: Se encontraron ${otros1.length} agentes de otras empresas!`);
      }
    }

    // TEST 3: Intentar registrar agente en Empresa 4 vinculando sucursal de Empresa 1 (id_sucursal = 1)
    console.log('\n[TEST 3] Registrar agente en Empresa 4 asignando sucursal de Empresa 1 (id_sucursal = 1):');
    const cuentaRandom = 'CTA-TEST-' + Math.floor(100000 + Math.random() * 900000);
    const { data: resCruzado, error: errCruzado } = await supabase.rpc('sp_guardar_agente_bancario', {
      p_token: token4,
      p_id_agente: null,
      p_nombre_agente: 'AGENTE CRUZADO ILEGITIMO',
      p_id_empresa: 1, // Intentando forzar empresa ajena
      p_id_banco: 1,
      p_numero_cuenta: cuentaRandom,
      p_activo: true,
      p_id_sucursal: 1 // Sucursal de Empresa 1
    });

    if (errCruzado) {
      console.log('  -> Mensaje:', errCruzado.message);
      if (errCruzado.message.includes('no pertenece a la empresa de su sesión')) {
        console.log('  -> [PASÓ ✓] Bloqueado exitosamente: La sucursal foránea fue rechazada.');
      } else {
        console.log('  -> [ALERTA ⚠️] Excepción inesperada:', errCruzado.message);
      }
    } else {
      console.log('  -> [FALLÓ ❌] Se permitió asociar una sucursal de otra empresa:', resCruzado);
    }

    // TEST 4: Crear agente legítimo en Empresa 4 "Sin Sucursal" (Opción A)
    console.log('\n[TEST 4] Crear agente legítimo en Empresa 4 "Sin Sucursal" (Opción A - Inventario):');
    const cuentaTest = 'CTA-PANTERA-99';
    const { data: resNuevo, error: errNuevo } = await supabase.rpc('sp_guardar_agente_bancario', {
      p_token: token4,
      p_id_agente: null,
      p_nombre_agente: 'AGENTE KASNET PILOTO PANTERA',
      p_id_empresa: 4,
      p_id_banco: 1,
      p_numero_cuenta: cuentaTest,
      p_activo: true,
      p_id_sucursal: null // Sin sucursal
    });

    let idAgenteCreado = null;
    if (errNuevo) {
      console.log('  -> Error:', errNuevo.message);
    } else {
      idAgenteCreado = resNuevo.id_agente;
      console.log(`  -> [PASÓ ✓] Agente creado con éxito en Empresa 4: ID=${idAgenteCreado}`);
    }

    // TEST 5: Intentar registrar agente duplicado con la misma cuenta en Empresa 4
    if (idAgenteCreado) {
      console.log('\n[TEST 5] Intentar duplicar agente con el mismo banco y número de cuenta en Empresa 4:');
      const { data: resDup, error: errDup } = await supabase.rpc('sp_guardar_agente_bancario', {
        p_token: token4,
        p_id_agente: null,
        p_nombre_agente: 'INTENTO DUPLICADO',
        p_id_empresa: 4,
        p_id_banco: 1,
        p_numero_cuenta: cuentaTest,
        p_activo: true,
        p_id_sucursal: null
      });

      if (errDup) {
        console.log('  -> Mensaje:', errDup.message);
        if (errDup.message.includes('Ya existe un agente bancario registrado con la cuenta')) {
          console.log('  -> [PASÓ ✓] Rechazado categóricamente por unicidad compuesta (id_empresa, id_banco, numero_cuenta).');
        } else {
          console.log('  -> [ALERTA ⚠️] Error distinto:', errDup.message);
        }
      } else {
        console.log('  -> [FALLÓ ❌] El sistema PERMITIÓ duplicar la cuenta bancaria:', resDup);
      }
    }

    // TEST 6: Asignar sucursal legítima de Empresa 4 (ej. 48 - PANTERA ALTO MOLINO) mediante edición
    if (idAgenteCreado) {
      console.log(`\n[TEST 6] Asignar sucursal legítima 48 (PANTERA ALTO MOLINO) al agente ID=${idAgenteCreado}:`);
      const { data: resEdit, error: errEdit } = await supabase.rpc('sp_guardar_agente_bancario', {
        p_token: token4,
        p_id_agente: idAgenteCreado,
        p_nombre_agente: 'AGENTE KASNET PILOTO PANTERA (ASIGNADO)',
        p_id_empresa: 4,
        p_id_banco: 1,
        p_numero_cuenta: cuentaTest,
        p_activo: true,
        p_id_sucursal: 48 // Sucursal legítima de Empresa 4
      });

      if (errEdit) {
        console.log('  -> Error:', errEdit.message);
      } else {
        console.log('  -> [PASÓ ✓] Asignación actualizada correctamente.');
      }
    }

    // TEST 7: Desasignar sucursal (regresar a "Sin Sucursal")
    if (idAgenteCreado) {
      console.log(`\n[TEST 7] Regresar agente ID=${idAgenteCreado} a "Sin Sucursal":`);
      const { data: resDes, error: errDes } = await supabase.rpc('sp_guardar_agente_bancario', {
        p_token: token4,
        p_id_agente: idAgenteCreado,
        p_nombre_agente: 'AGENTE KASNET PILOTO PANTERA (LIBRE)',
        p_id_empresa: 4,
        p_id_banco: 1,
        p_numero_cuenta: cuentaTest,
        p_activo: true,
        p_id_sucursal: null
      });

      if (errDes) {
        console.log('  -> Error:', errDes.message);
      } else {
        console.log('  -> [PASÓ ✓] Desasignado exitosamente a inventario de empresa.');
      }
    }

    // TEST 8: sp_listar_agentes_sucursal_turno (Verificar que no falle por column f.rol)
    console.log('\n[TEST 8] Verificar sp_listar_agentes_sucursal_turno en ventanilla:');
    // Para probar sucursal en token4, seleccionamos sucursal 48
    await supabase.rpc('sp_seleccionar_sucursal', { p_token: token4, p_id_sucursal: 48 });
    const { data: agTurno, error: errTurno } = await supabase.rpc('sp_listar_agentes_sucursal_turno', { p_token: token4 });
    if (errTurno) {
      console.log('  -> Error en sp_listar_agentes_sucursal_turno:', errTurno.message);
      if (errTurno.message.includes('column f.rol does not exist')) {
        console.log('  -> [FALLÓ ❌] Persiste el error de f.rol');
      }
    } else {
      console.log(`  -> [PASÓ ✓] Consulta ejecutada limpiamente sin error de f.rol. Agentes asignados en turno para sucursal 48: ${agTurno?.length || 0}`);
    }

  } catch (err) {
    console.error('Error durante la ejecución del test:', err);
  }
}

testAgentesMultiTenant();
