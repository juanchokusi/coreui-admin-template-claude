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
