# Registro de Tareas Pendientes

### 1. Incluir advertencia de cajas pendientes de cierre en el dashboard del admin
- **Fecha de adición:** 2026-10-27 06:15:00-05:00
- Algún tipo de animación visual que llame la atención del administrador ante cajas huérfanas o pendientes en las sedes.

### 2. Bloqueo integral en ventanilla ante caja pendiente
- **Fecha de adición:** 2026-10-27 06:15:00-05:00
- Evaluar con el usuario la pertinencia y viabilidad de bloquear no solo caja sino también remesas y agente ante caja huérfana de día previo.

### 3. Ejecutar y verificar procedimientos de caja en Supabase
- **Fecha de adición:** 2026-10-27 06:26:00-05:00
- Ejecutar en Supabase SQL Editor los 4 procedimientos almacenados modificados (`sp_aperturar_caja`, `sp_registrar_movimiento_caja`, `sp_registrar_traslado_efectivo_sucursales` y `sp_registrar_traslado_efectivo_agente`) y verificar pruebas con caja de fecha anterior.

### 4. Fortalecer concurrencia con FOR UPDATE en turno de agente bancario
- **Fecha de adición:** 2026-10-27 07:22:00-05:00
- En `sp_registrar_movimiento_agente`, aplicar bloqueo pesimista `SELECT ... FOR UPDATE` sobre `turnos_agente` para prevenir inconsistencias de saldo ante clics simultáneos o múltiple concurrencia de ventanilla.

### 5. Delimitar validación anti-duplicados de vouchers bancarios por rango temporal
- **Fecha de adición:** 2026-10-27 07:22:00-05:00
- En `sp_registrar_movimiento_agente`, acotar la verificación de `nro_operacion` al año o turno en curso para prevenir falsos positivos si los bancos reinician la numeración secuencial de operaciones.

### 6. Ejecutar en Supabase los procedimientos actualizados de Remesas Recibidas en Caja
- **Fecha de adición:** 2026-10-28 17:06:00-05:00
- Ejecutar en Supabase SQL Editor el nuevo procedimiento `sp_obtener_remesas_recibidas_caja` y la actualización de `sp_obtener_resumen_caja_activa`, `sp_cerrar_caja` y `sp_listar_cajas_activas_sucursal` para consolidar en base de datos la suma de remesas recibidas en el día dentro del saldo de caja.

### 7. Ejecutar procedimientos de Recursos Humanos (Fases 1, 2 y 3) en Supabase
- **Fecha de adición:** 2026-10-30 17:55:00-05:00
- Ejecutar en Supabase SQL Editor los procedimientos de [`crud_recursos_humanos.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_recursos_humanos.sql): adecuación de tabla `marcaciones` y `permisos`, `fn_obtener_estado_asistencia_hoy`, `sp_marcar_asistencia_app`, `fn_verificar_asistencia_caja`, `sp_listar_mis_marcaciones_mes`, `sp_listar_asistencia_sucursal_dia`, `sp_registrar_marcacion_manual`, `sp_solicitar_permiso`, `sp_listar_mis_permisos`, `sp_listar_permisos_empresa`, `sp_evaluar_permiso`, `sp_listar_dias_no_laborados` y `sp_guardar_dia_no_laborado`.

### 8. Continuar con Fase 4 (Pagos y Adelantos) y Fase 5 (Directorio y Cumpleaños) de MOD-17
- **Fecha de adición:** 2026-10-30 17:55:00-05:00
- Retomar implementación de `sp_registrar_adelanto`, `sp_liquidar_pago_mes` (`/rh/pagos`), y `fn_directorio_empleados`, widget de cumpleaños en Header/Dashboard (`/rh/directorio`).


### 9. Implementar vinculación estricta de remesa a la caja abierta de la sucursal (`id_caja`) (MOD-03 / MOD-05)
- **Fecha de adición:** 2026-11-01 23:35:00-05:00
- **Contexto y Regla Acordada:** En cada sucursal opera **una sola caja abierta por jornada**. Toda remesa registrada en ventanilla (sea por el cajero titular o por un administrador/supervisor por emergencia o apoyo) ingresa directamente a dicha caja abierta y se refleja en su arqueo y saldo en efectivo.
- **Plan de Acción para la siguiente sesión:**
  1. **Migración BD:**
     ```sql
     ALTER TABLE remesas ADD COLUMN IF NOT EXISTS id_caja BIGINT REFERENCES cajas(id_caja);
     CREATE INDEX IF NOT EXISTS idx_remesas_id_caja ON remesas(id_caja);
     ```
  2. **Actualizar Procedimientos de Registro en [`src/database/crud_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_remesas.sql):**
     - En `sp_guardar_remesa` y `sp_registrar_remesa_fraccionada`: obtener `v_id_caja` de la caja `ABIERTA` hoy en `p_id_sucursal_origen` e insertarlo en la columna `id_caja`.
  3. **Actualizar Consultas de Caja en [`src/database/crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql):**
     - En `sp_obtener_remesas_recibidas_caja` y `sp_obtener_resumen_caja_activa`, enlazar por `r.id_caja = v_caja.id_caja` (con fallback `(r.id_caja = v_caja.id_caja OR (r.id_caja IS NULL AND r.id_sucursal_origen = v_caja.id_sucursal AND r.fecha_creacion::date = v_caja.fecha_apertura::date))` para retrocompatibilidad histórica).
  4. **Ejecutar script en Supabase SQL Editor y verificar en la interfaz.**


### 10. Ejecutar Fase 2 (Procedimientos SQL) de Consola Maestra de Remesas (MOD-05)
- **Fecha de actualización:** 2026-11-03 06:15:00-05:00
- **Documento:** [`PLAN_CONTROL_ADMINISTRADOR.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/PLAN_CONTROL_ADMINISTRADOR.md) y [`remesas_historial.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/modulos/remesas_historial.md)
- **Alcance Inmediato:** Fase 1 completada (reglas RN-REM-06 a RN-REM-09 documentadas). Continuar con Fase 2 en `src/database/crud_remesas.sql`: adición de estado 'VENCIDA' al enum `estado_remesa`, y procedimientos almacenados `sp_marcar_remesas_vencidas_30dias`, `sp_reactivar_remesa_vencida`, `sp_obtener_remesas_hoy_por_sucursal`, `sp_obtener_remesas_pendientes_cobertura`, `sp_obtener_matriz_rutas_remesas` y `sp_buscar_remesas_avanzado`.
