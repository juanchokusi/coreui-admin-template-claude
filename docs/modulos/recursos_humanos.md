# Módulo: Control de Personal y Recursos Humanos

**Última actualización:** 2026-10-30 17:51:00-05:00  
**Estado:** En desarrollo — Fases 1, 2 y 3 Completadas (Asistencia, Supervisión y Permisos/Vacaciones)  
**Código de Módulo:** `MOD-17`  
**Rutas Frontend:**
- `/rh/marcaciones`: Panel de Marcaciones Personales del Colaborador (Operativo)
- `/rh/asistencia`: Consola de Supervisión y Monitoreo de Asistencia (Operativo)
- `/rh/permisos`: Gestión de Permisos, Vacaciones y Licencias (Operativo)
- `/rh/pagos`: Control de Pagos, Adelantos y Liquidación Mensual (Pendiente)
- `/rh/directorio`: Directorio de Equipo y Alertas de Cumpleaños (Pendiente)
**Vistas y Componentes:**
- [`AttendanceQuickButton.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/AttendanceQuickButton.jsx): Botón rápido en cabecera con estado en tiempo real
- [`MisMarcaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/MisMarcaciones.jsx): Panel personal de jornada
- [`GestionAsistencia.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionAsistencia.jsx): Consola de supervisión y marcación manual
- [`GestionPermisos.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx): Gestión de permisos, evaluación supervisada y feriados
**Servicio Principal:** [`src/services/asistenciaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/asistenciaService.js)  
**Archivo SQL Modular:** [`src/database/crud_recursos_humanos.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_recursos_humanos.sql)

---

## 1. Propósito y Alcance

Proveer una solución integral para la gestión del talento humano de la empresa, abarcando el ciclo completo de asistencia en ventanilla y sucursales (check-in, refrigerio, checkout), el monitoreo en vivo de colaboradores por sede, el trámite y aprobación de permisos y vacaciones con impacto salarial, el control administrativo de adelantos y liquidaciones de sueldo vinculadas a cuentas corporativas de planilla, y el directorio corporativo con alertas de cumpleaños.

---

## 2. Reglas de Negocio Confirmadas (`RN-RH-01` a `RN-RH-12`)

- **RN-RH-01 (Origen por Token):** Marcación autenticada por token de sesión activa sin manipulación de IDs en frontend.
- **RN-RH-02 (Doble Acceso UI):** Acceso rápido de 1-clic en cabecera (`AppHeader.jsx`) y panel detallado en `/rh/marcaciones`.
- **RN-RH-03 (Jornada Continua):** Secuencia `ENTRADA` $\rightarrow$ *(Opcional `INICIO_REFRIGERIO` $\rightarrow$ `FIN_REFRIGERIO`)* $\rightarrow$ `SALIDA`.
- **RN-RH-04 (Refrigerio Opcional):** Posibilidad de marcar `SALIDA` directa tras `ENTRADA` si no se hace uso de refrigerio.
- **RN-RH-05 (Autonomía Calendario):** Cada día inicia en estado limpio `SIN_ENTRADA`. Jornadas previas incompletas quedan auditadas sin bloquear el día actual.
- **RN-RH-06 (Alerta Visible con Caja):** Advertencia visible (toast/alerta) en Caja ante operaciones sin entrada o al marcar salida con caja abierta.
- **RN-RH-07 (Supervisión y Ajustes Manuales):** Monitoreo en vivo en `/rh/asistencia` y registro de marcas manuales por contingencia con motivo auditado.
- **RN-RH-08 (Permisos y Vacaciones):** Solicitudes en `/rh/permisos` con aprobación por `ADMIN` o `SUPERVISOR`.
- **RN-RH-09 (Cómputo Salarial de Ausencias):** Permisos sin goce de haber descuentan de forma proporcional: $\frac{\text{Salario}}{30} \times \text{Días Sin Goce}$. Feriados protegidos.
- **RN-RH-10 (Fondos de Pagos y Adelantos):** Prohibido el uso de gaveta de ventanilla. Financiado administrativamente desde una Cuenta Empresa específica de Planilla/RH.
- **RN-RH-11 (Liquidación Automática):** Sin tope de adelantos; deducción automática en fin de mes: $\text{Neto} = \text{Salario} - \sum \text{Adelantos} - \text{Deducción Ausencias}$.
- **RN-RH-12 (Directorio y Cumpleaños):** Alertas en Header (hoy y 7 días), tarjeta en Dashboard y directorio corporativo.

---

## 3. Plan de Trabajo Modular por Fases

1. **Fase 1: Control de Asistencia y Marcación Operativa (Cajero + Header) — Completado (2026-10-30 17:23:00-05:00):**
   - Adecuación de ENUM `metodo_marcacion` (`WEB`, `MANUAL`) y columnas de auditoría en `marcaciones`.
   - Procedimiento `sp_marcar_asistencia_app` con máquina de estados estricta y refrigerio opcional (`RN-RH-01` a `RN-RH-04`).
   - Función `fn_obtener_estado_asistencia_hoy` para consulta atómica y en tiempo real del estado de jornada.
   - Función `fn_verificar_asistencia_caja` para emisión de alertas visibles preventivas en caja sin bloqueo (`RN-RH-06`).
   - Función `sp_listar_mis_marcaciones_mes` con cómputo neto de horas trabajadas y minutos de refrigerio.
   - Componente [`AttendanceQuickButton.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/AttendanceQuickButton.jsx) integrado en [`AppHeader.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppHeader.jsx) con evento reactivo global `attendance-updated` y modal preventivo de caja abierta.
   - Vista [`MisMarcaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/MisMarcaciones.jsx) en `/rh/marcaciones` con reloj en vivo, desglose de marcas del día y tabla mensual.
   - Alerta visible preventiva en [`AperturaCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) y [`GestionCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx).

2. **Fase 2: Consola de Supervisión de Asistencia en Tiempo Real — Completado (2026-10-30 17:34:00-05:00):**
   - Procedimiento `sp_listar_asistencia_sucursal_dia` con filtros por sucursal (`ADMIN`/`SUPERVISOR` global o sede específica) y fecha histórica/hoy (`RN-RH-07`).
   - Procedimiento `sp_registrar_marcacion_manual` para contingencias justificadas con motivo obligatorio (mínimo 5 caracteres), fecha no futura y auditoría inmutable del supervisor (`created_by`).
   - Consola integral [`GestionAsistencia.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionAsistencia.jsx) en `/rh/asistencia` con restricción por rol, 4 tarjetas KPI en vivo (Total, Trabajando, Refrigerio, Sin Entrada), selector de sucursales con `branchService`, selector de fecha, buscador en tiempo real, tabla con avatars y horas efectivas, y modal para registro manual de contingencias.

3. **Fase 3: Permisos, Vacaciones y Calendario de Feriados — Completado (2026-10-30 17:51:00-05:00):**
   - Adecuación de tabla `permisos` con columnas `con_goce_haber`, `dias`, `fecha_resolucion` y `observacion_resolucion` (`RN-RH-08`, `RN-RH-09`).
   - Procedimiento `sp_solicitar_permiso` con cálculo de días y prevención de solapamientos con solicitudes activas.
   - Procedimiento `sp_listar_mis_permisos` para la bandeja personal del colaborador.
   - Procedimiento `sp_listar_permisos_empresa` con filtros de supervisión por estado (`PENDIENTE`, `APROBADO`, `RECHAZADO`), sucursal y año.
   - Procedimiento `sp_evaluar_permiso` con validación estricta de rol (`ADMIN`/`SUPERVISOR`), distinción de goce de haber y nota de resolución.
   - Procedimientos `sp_listar_dias_no_laborados` y `sp_guardar_dia_no_laborado` para el calendario de feriados oficiales y corporativos.
   - Consola integral [`GestionPermisos.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/rh/GestionPermisos.jsx) en `/rh/permisos` con 3 pestañas: *Mis Solicitudes y Vacaciones*, *Bandeja de Aprobaciones (Supervisión)* con badge de pendientes, y *Calendario de Feriados*.

4. **Fase 4: Control de Pagos, Adelantos y Liquidación Mensual — Pendiente**
5. **Fase 5: Directorio del Personal y Alertas de Cumpleaños — Pendiente**

