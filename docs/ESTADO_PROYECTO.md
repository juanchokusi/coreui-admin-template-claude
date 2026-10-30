# Estado del Proyecto — Panel Administrativo (Remesas & Agente Bancario)

**Última actualización:** 2026-10-30 07:07:47-05:00  
**Entorno:** React 19 + CoreUI 5 + Vite 8 | PostgreSQL (Supabase)

---

## 1. Resumen Ejecutivo

El proyecto es un Panel Administrativo SPA diseñado para operar dos líneas de negocio convergentes sobre una misma infraestructura física y operativa:
1. **Remesas y Giros Nacionales:** Captación de envíos en sucursales y liquidación en ventanilla al beneficiario (efectivo, cuenta bancaria o billetera digital).
2. **Agencia Multibancaria:** Operación de corresponsales bancarios (BCP, BBVA, Cajas Municipales, etc.) integrados con las cajas diarias y cuentas corporativas de la empresa.

---

## 2. Termómetro de Avance por Módulo

| Módulo / Dominio | Estado Real | % Est. | Foco Actual / Observaciones |
| :--- | :---: | :---: | :--- |
| **Autenticación y Sesiones** | **Operativo (Multi-Tenant)** | 100% | Selección obligatoria de empresa en login, aislamiento puro por `id_empresa`, unicidad compuesta, bloqueo temporal (15 min), sesiones huérfanas liberadas y control de caja post-login (`/caja/cajas`, `/caja/apertura` o `/dashboard`). |
| **Gestión de Clientes** | **Operativo (RN-NAT-02)** | 100% | Padrón maestro universal colaborativo, control de admisión/bloqueo local por empresa (`empresa_cliente`), prevención en Buscador de Remesas y SP `sp_guardar_remesa`. |
| **Remesas — Recepción** | **Operativo** | 95% | Formulario de registro con comisiones, soporte multimoneda (PEN/USD), fracciones, asignación de canal de entrega e impresión de tickets. |
| **Remesas — Entrega / Pago** | **Operativo** | 100% | Bandeja de remesas pendientes, liquidación en efectivo, modalidad *"Pago Desde Asociado"* y nueva modalidad *"Pago Desde Agente"* (débito de cuenta de agente corresponsal, tipo 42, selección por doble clic, validación de turno activo y anti-duplicados). |
| **Remesas — Historial** | **Pendiente** | 10% | La vista `/remesas/historial` apunta a marcador de posición (`Blank`). |
| **Control de Caja Diaria** | **Operativo** | 100% | Apertura con denominaciones, blindaje estricto de fecha actual (`CURRENT_DATE`), bloqueo dedicado por caja pendiente anterior con pantalla única, Arqueo Ciego al Cierre directo, redirección post-cierre a apertura de hoy, y traslados sincronizados entre sucursales y agentes. |
| **Cuentas Empresa (Asociados)** | **Operativo** | 100% | Catálogo y asignaciones operativos. Submódulo de Operaciones/Movimientos diarios 24/7 (`/cuentas/operaciones`) implementado con visor, offcanvas, ticket térmico y reversión de saldo. |
| **Agentes Bancarios** | **Operativo (Multi-Tenant)** | 100% | Catálogo administrativo ([`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx)) 100% aislado por empresa de la sesión, unicidad compuesta por `(id_empresa, id_banco, numero_cuenta)`, soporte de agentes sin sucursal asignada (inventario), y consola de ventanilla ([`OperacionesAgentes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx)) corregida y blindada. |
| **Administración & Catálogos** | **Operativo** | 95% | Empresas, sucursales, empleados, bancos, billeteras, tipos de transacción, conceptos de caja y plantilla de tickets. |
| **Comprobantes y Facturación** | **Parcial — F0 Completada** | 45% | Catálogo y correlativos configurados en BD y frontend. (2026-10-29 15:38) Fase F0 completada con 26 reglas de negocio acordadas (`RN-FAC-01` a `RN-FAC-26`). Propuesta de Fase F1 (blindaje de catálogo y series) lista para aprobación. Ver [`facturacion.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/modulos/facturacion.md). |
| **Recursos Humanos (RH)** | **Pendiente UI**| 25% | Tablas y lógica de marcaciones y pagos existen en `schema_RH.sql`. Las vistas de usuario (`/rh/*`) son marcadores (`Blank`). |
| **Reportes y Auditoría** | **Pendiente** | 15% | Rutas registradas hacia `Blank`. La auditoría opera a nivel de base de datos vía triggers y tabla `auditoria_sesiones`. |
| **Mensajería y Códigos de Autorización** | **En desarrollo** | 20% | Especificación y reglas acordadas (RN-PIN-01 a RN-PIN-05); en desarrollo script SQL de base de datos, servicio y componentes de UI (Dropdown en Header y panel de supervisor). |
| **Dashboard Operativo y Analítico (`MOD-20`)** | **En Análisis Funcional** | 25% | Definidas reglas `RN-DSH-01` (alcance por rol y filtro de sucursal), `RN-DSH-02` (monitor en vivo de Cajas y Agentes) y `RN-DSH-03` (4 tarjetas KPI superiores con multi-divisa `PEN`/`USD` y privacidad por rol). |

---

## 3. Últimas Tareas Completadas

1. **Análisis Funcional y Cierre de Reglas de Negocio de Facturación — Fase F0 Completada (MOD-16) (2026-10-29 15:38:00-05:00):**
   - **Diagnóstico:** Se revisaron `tipo_comprobante`, `numeracion_comprobantes`, `comprobantes`, `comprobantes_detalle`, [`crud_tickets_comprobantes.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_tickets_comprobantes.sql), [`comprobantesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/comprobantesService.js) y [`ComprobantesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ComprobantesAdmin.jsx), identificando 9 brechas técnicas (multi-empresa, correlativos, snapshot de cliente, `ON DELETE CASCADE`, enums y vestigios de `SUPERADMIN`).
   - **26 Reglas de Negocio Definidas (`RN-FAC-01` a `RN-FAC-26`):** Registradas incrementalmente en [`docs/modulos/facturacion.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/modulos/facturacion.md) y [`docs/REGLAS_NEGOCIO.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/REGLAS_NEGOCIO.md).
   - **Siguiente paso:** Aprobación de la propuesta de **Fase F1** (blindaje del catálogo existente de tipos y series) antes de programar.

1. **Bloqueo Operativo de Remesas por Caja Cerrada / Sin Apertura y Turno Único por Día (MOD-03 / MOD-04 / MOD-06 / MOD-07) (2026-10-28 21:41:00-05:00):**
   - **Regla de 1 Sola Apertura/Cierre por Día (`sp_aperturar_caja` y `fn_verificar_estado_caja`):** Prohibición de reapertura de caja en la misma sucursal cuando ya existe una caja `CERRADA` del día actual (`estado_caja = 'CERRADA_HOY'`), con pantalla informativa en [`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) y permanencia en modo lectura en [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx) tras cerrar el turno de hoy.
   - **Blindaje en Base de Datos (`crud_remesas.sql`):** Validación obligatoria de caja `ABIERTA` hoy en la sucursal para todos los roles en registro (`sp_guardar_remesa`, `sp_registrar_remesa_fraccionada`), edición (`sp_actualizar_remesa`), anulación (`sp_anular_remesa`) y liquidación/pago en todas las modalidades (`sp_pagar_remesa_efectivo`, `sp_pagar_fraccion_remesa_efectivo`, `sp_pagar_remesa_asociado`, `sp_pagar_remesa_asociado_fraccion`, `sp_pagar_remesa_agente`, `sp_pagar_remesa_agente_fraccion`).
   - **Modo Solo Lectura en Recepción y Entrega de Remesas ([`ReceptorRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/ReceptorRemesas.jsx), [`TablaRemesasDia.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaRemesasDia.jsx), [`EntregaRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/EntregaRemesas.jsx), [`TablaEntregaRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaEntregaRemesas.jsx)):** Banner superior informativo y deshabilitación de `Nuevo Giro`, `Editar`, `Anular` y `Entregar / Pagar` cuando la caja está cerrada o sin abrir, manteniendo activos `Imprimir Ticket` y `Subir/Ver Voucher`.

2. **Sidebar `COffcanvas` de Resumen Mensual de Cajas, Selector de Fechas y Sustento de Cierre (MOD-07 / MOD-08) (2026-10-28 20:22:00-05:00):**
   - **Nuevo `COffcanvas` Mensual ([`PanelHistorialCajasMes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelHistorialCajasMes.jsx)):** Lista todos los días calendario del mes seleccionado (`01` al `28/29/30/31`) mediante `sp_listar_resumen_cajas_mes`, mostrando `fecha`, `saldo_inicial`, `saldo_final`, `estado` (`CERRADA`, `ABIERTA` con saldo en curso, o `SIN APERTURA` con `S/ 0.00`) y miniatura del voucher (`RenderCeldaMedia` con visor modal).
   - **Carga de Voucher al Cerrar Caja ([`ModalCierreCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/ModalCierreCaja.jsx)):** Adición de columna `id_caja` en tabla `vouchers`, procedimiento `sp_registrar_voucher_caja` e integración de [`VoucherUpload.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/VoucherUpload.jsx) en el paso final del modal de cierre.
   - **Selector de Fechas, Modo Solo Lectura y 4ta Tarjeta Dual ([`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx)):** Selector de fecha y botón **`Cajas del Mes`** junto a `+ Nuevo Ingreso` y `- Nuevo Egreso` habilitados para todos los roles. Al consultar una caja cerrada (incluida la cerrada hoy por defecto) o una fecha anterior, se actualizan las 4 tarjetas (mostrando en la 4ta tanto el Físico Contado como el Saldo Sistema y el badge de Cuadrado/Sobrante/Faltante), el Libro Diario y las Remesas Recibidas en modo solo lectura.

2. **Vista Dual de Caja con Tabla de Remesas Recibidas en el Día e Impacto en Saldos (MOD-07 / MOD-08) (2026-10-28 17:06:00-05:00):**
   - **Layout en Paralelo (2 Columnas):** En [`GestionCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx) se reorganizó la vista colocando los botones de acción (`Nuevo Ingreso`, `Nuevo Egreso`, `Cerrar Caja`) en una barra superior general y disponiendo dos tablas verticales una al lado de la otra (`CCol lg={6}`): **Libro Diario de Movimientos** (izquierda) y **Remesas Recibidas en el Día** (derecha).
   - **Listado de Remesas Recibidas (`sp_obtener_remesas_recibidas_caja`):** Muestra `codigo`, `destino`, `fecha_registro`, `beneficiario`, `remitente` y `monto_total` (`monto + comision + otros_gastos`) de las remesas registradas en la fecha de la caja por el cajero titular en la sucursal activa/auditada, con badge de **Total Recibido** calculado en centavos enteros.
   - **Impacto Financiero en Saldos y Cierre:** Actualización de `sp_obtener_resumen_caja_activa`, `sp_cerrar_caja` y `sp_listar_cajas_activas_sucursal` en [`crud_caja.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_caja.sql) para sumar las remesas recibidas no anuladas del día a `Total Ingresos`, `Saldo Físico Estimado` y al cálculo de arqueo de cierre.

2. **Optimización de Traslado de Efectivo a Agentes Bancarios y Refactorización de `transacciones_agente` (MOD-07) (2026-10-28 06:48:00-05:00):**
   - **Selección Directa de Agente:** En [`PanelMovimientosCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelMovimientosCaja.jsx) se eliminó la selección manual de sucursal previa, cargando directamente todos los agentes activos de la empresa (`sp_listar_agentes_activos_empresa`) con saldo de efectivo, saldo de cuenta y estado de turno. La sucursal destino se auto-asigna a partir de la asignación del agente corresponsal.
   - **Flexibilidad Operativa Sin Bloqueo de Turno:** Se permite realizar el traslado a cualquier agente activo incluso sin turno abierto (`id_turno_agente = NULL`), sumando a su saldo general de efectivo y desplegando una alerta visual destacada en vivo si se encuentra en estado `SIN TURNO`.
   - **Refactorización de Tabla `transacciones_agente`:** Eliminación de columnas detalladas `monto_cuenta_ing`, `monto_cuenta_sal`, `monto_efectivo_ing`, `monto_efectivo_sal`, creación del campo normalizado `impacto_saldo` con enum `tipo_impacto_saldo` (`'EFECTIVO'`, `'CUENTA'`), y `id_turno_agente` nullable para permitir operaciones directas de caja.
   - **Procedimientos Almacenados en PostgreSQL:** Implementación de `sp_listar_agentes_activos_empresa` y actualización de `sp_registrar_traslado_efectivo_agente` (`id_tipo_transaccion = 32`, `id_concepto = 21`) y `sp_anular_traslado_efectivo_agente` en [`crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql).

2. **Estandarización UI y Modo Oscuro en Offcanvas de Movimientos de Caja (MOD-07) (2026-10-27 16:55:00-05:00):**
   - **CardGenerico en Secciones Condicionales:** Integración de [`CardGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx) en [`PanelMovimientosCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/PanelMovimientosCaja.jsx) reemplazando los contenedores `<div>` con clases fijas `bg-light rounded border border-warning` y `text-dark` en los traslados a sucursal y a agentes bancarios. Esto garantiza fondos y textos adaptables dinámicamente tanto en modo claro como en tema oscuro.
   - **SelectGenerico Estandarizado:** Mantenimiento y alineación de [`SelectGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx) en los selectores de Concepto, Sucursal Destino, Sucursal de Agente y Agente Destino con menús portales fijos y temas sincronizados.

2. **Estandarización UI y Modo Oscuro en Operaciones Agentes (MOD-11) (2026-10-27 07:22:00-05:00):**
   - **CardGenerico:** Reemplazo de contenedores principales y bloques de métricas de saldos (Cuenta POS, Efectivo Gaveta, Liquidez Total) en [`OperacionesAgentes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx) y [`FormularioMovimientoAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/FormularioMovimientoAgente.jsx). Eliminación de clases `bg-white`, `bg-light` y `text-dark` que causaban contrastes erróneos en tema oscuro.
   - **DataTableGenerico:** Migración completa de [`TablaMovimientosAgente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/agentes/componentes/TablaMovimientosAgente.jsx) para heredar estilos dinámicos de dark mode (`theme={isDark ? 'dark' : 'default'}`), agregando buscador en vivo (`buscador={true}`), paginación y exportación a CSV.
   - **SelectGenerico:** Integración en la cabecera del visor principal para selección y conmutación ágil de agente bancario, con opciones detalladas `[BANCO] Nombre - Cuenta [Saldo]` y compatibilidad multi-divisa (`PEN`/`USD`).

2. **Blindaje Estricto de Fecha y Bloqueo Dedicado por Caja de Fecha Anterior (RN-CAJ-05, RN-CAJ-06):**
   - **Prohibición de Movimientos Extemporáneos:** Blindaje en PostgreSQL ([`crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql)) en `sp_registrar_movimiento_caja`, `sp_registrar_traslado_efectivo_sucursales` y `sp_registrar_traslado_efectivo_agente` validando que `fecha_apertura::date = CURRENT_DATE`. Se rechaza todo registro en cajas con fecha anterior o posterior.
   - **Bloqueo Dedicado en Pantalla de Gestión de Caja ([`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx)):** Si se detecta una caja abierta del día anterior (`es_caja_hoy === false`), la interfaz oculta los controles operativos (ingresos, egresos, traslados y libro diario) y muestra una tarjeta de bloqueo dedicada con resumen de saldos y acción única: *"Realizar Arqueo y Cerrar Caja Anterior"*.
   - **Bloqueo en Formulario de Apertura ([`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx)):** Se valida `verificarEstadoCaja` para que ante `PENDIENTE_CIERRE` impida completar una nueva apertura y muestre el acceso directo al cierre del turno previo. Además, `sp_aperturar_caja` en BD rechaza aperturas si existe una caja previa de días anteriores sin cerrar.
   - **Flujo Post-Cierre en [`ModalCierreCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/ModalCierreCaja.jsx):** Cierre directo mediante Arqueo Ciego sin exigir PIN de supervisor. Al finalizar la visualización del resumen de cierre, el modal redirige de forma automática a `/caja/apertura` para iniciar el turno de la jornada actual.

1. **Aislamiento Estricto de Cajas por Sucursal y Modo Auditoría (RN-CAJA-07, RN-CAJA-08):**
   - **Corrección de Cruce Multisede:** Se corrigieron los procedimientos `sp_obtener_resumen_caja_activa`, `sp_aperturar_caja`, `sp_registrar_movimiento_caja`, `sp_cerrar_caja` y `fn_verificar_caja_abierta` en [`crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql) para filtrar estrictamente por `id_sucursal = v_sucursal`, eliminando la herencia errónea de movimientos entre sedes.
   - **Cajas Independientes por Sucursal:** Un usuario asignado a múltiples sucursales puede tener cajas abiertas independientes en cada una de ellas, manteniendo saldos y libros diarios 100% aislados.
   - **Vista Limpia sin Caja Abierta:** Si el operador entra a una sucursal sin caja abierta hoy, el frontend ([`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx)) despliega la tarjeta de apertura local para esa sede específica sin mostrar movimientos de otras agencias.
   - **Selector de Auditoría para Administrador y Supervisor:** Implementación de `sp_listar_cajas_activas_sucursal` y barra de auditoría superior para auditar en tiempo real cualquier caja abierta en la sucursal activa con modo protegido contra registros accidentales.

2. **Traslado de Efectivo entre Sucursales (MOD-07 / Caja Diaria):**
   - **Procedimiento `sp_registrar_traslado_efectivo_sucursales`:** Generación simultánea y atómica del movimiento de EGRESO en la caja de la sucursal origen (`id_concepto = 7`) y del movimiento de INGRESO en la caja abierta de la sucursal destino (`id_concepto = 22`).
   - **Enlace Bidireccional y Anulación en Cadena:** Se incorporó el campo `id_movimiento_vinculado` en `movimientos_caja`. Si cualquiera de los dos movimientos es anulado mediante `sp_anular_movimiento_caja`, el sistema anula automáticamente su movimiento hermano, restableciendo los saldos en ambas cajas de forma inmediata y manteniendo la trazabilidad e inmutabilidad (`RN-AUD-02`).
   - **Formulario Interactivo ([`PanelMovimientosCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/PanelMovimientosCaja.jsx)):** Detección automática del concepto de traslado, despliegue del selector de sucursales destino activas (excluyendo la propia sucursal), campo de responsable obligatorio, y campo opcional de descripción con concatenación automática del detalle de traslado.
   - **Permiso de Sobregiro Operativo:** Se permite que el monto a trasladar supere el saldo físico en caja de origen para no frenar la logística de ventanilla entre agencias.

2. **Implementación de Cierre de Caja, Arqueo Ciego y Blindaje Numérico (MOD-06, MOD-07, MOD-08):**
   - **Arqueo Ciego y Cierre de Turno (`ModalCierreCaja.jsx` y `sp_cerrar_caja`):** Interfaz modal interactiva en ventanilla que permite al cajero ingresar el conteo físico de billetes y monedas sin revelar el saldo del sistema. Permite el cierre con diferencias (faltante o sobrante) registrando la justificación para auditoría, sellando `saldo_final_efectivo`, cambiando el estado a `'CERRADA'` y caducando automáticamente cualquier PIN temporal activo vía `sp_expirar_pins_turno`.
   - **Control de Cajas Huérfanas de Fecha Anterior:** Detección en [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx) mediante `es_caja_hoy` devuelto por `sp_obtener_resumen_caja_activa`, desplegando un banner de advertencia para forzar el arqueo y cierre del turno anterior antes de operar la jornada actual.
   - **Cálculo Exacto en Centavos Enteros:** Se blindó tanto la apertura ([`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx)) como el cierre para calcular subtotales y totales en centavos enteros (`RN-FIN-01`), evitando imprecisiones de punto flotante en JavaScript.
   - **Desacoplamiento Arquitectónico en [`cajaService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/cajaService.js):** Centralización de `aperturarCaja`, `cerrarCaja`, `obtenerUltimoSaldoCaja`, `verificarCajaAbierta` y `anularMovimiento` con captura de motivo de auditoría (`RN-AUD-02`).

---


## 3. Últimas Tareas Completadas

1. **Corrección de IDs de Billeteras/Cuentas y Blindaje en `sp_guardar_remesa`:**
   - **Causa Raíz:** Se eliminaron las cadenas temporales (`'temp-bill-'` y `'temp-cta-'`) en [`ModalCreacionRapidaClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx) que provocaban `invalid input syntax for type bigint` al registrar remesas hacia billeteras digitales recién creadas.
   - **Refresco Automático con BD:** Al guardar el cliente, el modal consulta inmediatamente a PostgreSQL con `buscarCliente()` para obtener los `id_billetera_digital` e `id_cuenta_cliente` reales autogenerados por el motor de base de datos.
   - **Remoción de Modal Duplicado:** Se eliminó la instancia duplicada de `ModalCreacionRapidaClientes` en el JSX de [`FormularioNuevaRemesa.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/FormularioNuevaRemesa.jsx).
   - **Blindaje Defensivo:** Se agregó la función `parseBigIntOrNull` en [`remesasService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/remesasService.js) para forzar coerción estricta a enteros positivos o `null` antes de invocar `sp_guardar_remesa`, `sp_registrar_remesa_fraccionada` o `sp_actualizar_remesa`.
   - **SelectGenerico con Logotipos:** Se migraron los selects de Billeteras y Bancos en el modal a [`SelectGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx) con renderizado dinámico de logotipos (`LogoEntidad`), mostrando `logo + nombre_billetera` y `logo + abreviatura_banco`.

2. **Modularización y Desacoplamiento de Procedimientos Almacenados (Base de Datos):**
   - **Desacoplamiento Monolítico:** Se reemplazó el archivo monolítico histórico [`funciones_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/old/funciones_remesas.sql) por 11 archivos temáticos `crud_[modulo].sql` en [`src/database/`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/).
   - **Resolución Estricta de Duplicados (135 Procedimientos):** Se analizaron todas las versiones de funciones repetidas en el proyecto, descartando versiones antiguas y preservando siempre las implementaciones más recientes (parches de logotipos de bancos/billeteras, blindaje multi-empresa RN-NAT-04/RN-NAT-05 y pago desde agente bancario).
   - **Respaldo Histórico:** Los archivos anteriores (`funciones_remesas.sql` y `modulo_mensajes_autorizaciones.sql`) se preservaron en [`src/database/old/`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/old/) como histórico inmutable.
   - **Esquemas DDL Preservados:** Los archivos [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql) y [`schema_RH.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql) mantienen intactas las definiciones de tablas, tipos ENUM, índices y triggers.

2. **Actualización de `sp_listar_remesas_pendientes` (Cobradas Hoy + Visibilidad y Orden):**
   - **Inclusión de Remesas Cobradas Hoy:** Se amplió la consulta para retornar tanto las remesas pendientes (`REGISTRADA`, `COBRADA_PARCIALMENTE`) como las cobradas en la fecha actual (`COBRADA` con `fecha_entrega` evaluada en zona horaria `America/Lima`).
   - **Visibilidad Dual por Sucursal:** El filtro por sucursal ahora contempla si la sucursal fue la de destino original o la sucursal donde se liquidó el pago (`r.id_sucursal_destino = p_id_sucursal OR r.id_sucursal_entrega = p_id_sucursal`).
   - **Ordenamiento por Última Actividad:** Se configuró `ORDER BY COALESCE(r.fecha_entrega, r.fecha_creacion) DESC` para que las remesas recién entregadas asciendan automáticamente al tope de la bandeja.
   - **Sincronización de Archivos SQL:** Actualizado en [`fase4_blindaje_transaccional_multiempresa.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/old/fase4_blindaje_transaccional_multiempresa.sql), [`crud_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_remesas.sql) y [`sp_listar_remesas_pendientes.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/old/sp_listar_remesas_pendientes.sql).
   - **Frontend:** Robustecido el selector de usuario en [`TablaEntregaRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaEntregaRemesas.jsx) para leer `registrado_por` con fallback a `usuario_creacion`.

2. **Nueva Funcionalidad: Pago de Remesas "Desde Agente" (MOD-03):**
   - **Flujo en Ventanilla ([`PanelPagarRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/PanelPagarRemesa.jsx)):** Integración de opción *"Desde Agente"*, visualización de tabla con agentes asignados a la sucursal activa, logotipos bancarios vectoriales vía `LogoEntidad`, saldos en tiempo real (Cuenta y Efectivo), y selección de fila mediante doble clic.
   - **Validación de Turno Obligatorio:** Agentes sin turno abierto (`estado != 'ABIERTA'`) se muestran deshabilitados y con advertencia visual explícita de bloqueo preventivo.
   - **Impacto Financiero y Sobregiro:** Débito directo sobre el Saldo en Cuenta del agente y turno (`monto_cuenta_sal`), permitiendo sobregiro comercial con alerta visual en el resumen.
   - **Control Anti-Duplicados y Multi-Divisa:** Validación obligatoria de `nro_operacion` único frente a la tabla de remesas no anuladas, con conversión exacta a 2 decimales para operaciones multimoneda.
   - **Base de Datos & Capa de Servicios:** Script [`sp_pagar_remesa_agente.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/sp_pagar_remesa_agente.sql) con funciones atómicas `sp_pagar_remesa_agente` y `sp_pagar_remesa_agente_fraccion` (inserta en `transacciones_agente` con `id_tipo_transaccion = 42`), y métodos correspondientes en [`remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js).
   - **Comprobante Térmico:** Emisión automática del ticket térmico dual (cliente y control interno con firma/huella).

2. **Gestión Completa de Logotipos en Administración de Bancos (MOD-14):**
   - **Compresión en Cliente a 128x128 px:** Redimensionamiento y optimización automática mediante Canvas HTML5 a 128x128 px (92% calidad) antes de subir a Storage.
   - **Presets Oficiales Vectoriales:** Accesos rápidos a logotipos estándar de la banca peruana (BCP, BBVA, INTERBANK, SCOTIABANK, BANCO DE LA NACIÓN, BANBIF, PICHINCHA, MIBANCO).
   - **Modal de 2 Columnas y Previsualización en Vivo:** Formulario en columna izquierda y visor interactivo grande (96px) en columna derecha con estados y acción para remover logotipo.
   - **Capa de Servicios y Base de Datos:** Nuevo método `bancoService.uploadBancoLogo` con bucket `logos_bancos` (fallback a `logos_ticket`), script de migración [`migracion_bancos_logo.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/migracion_bancos_logo.sql), sincronización de [`funciones_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/funciones_remesas.sql) y procedimientos `sp_listar_bancos`, `sp_listar_bancos_activos` y `sp_guardar_banco` con `p_logo_url`.
   - **Documentación:** Creación de [`docs/modulos/bancos.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/modulos/bancos.md) y actualización de índices maestros.

2. **Componente Universal `LogoEntidad` y Corrección de Modo Oscuro (MOD-10, MOD-11, MOD-14):**
   - **Corrección de Modo Oscuro:** Eliminación de clases forzadas `bg-white` y padding `p-1` que causaban aros blancos alrededor de logos circulares en tema oscuro.
   - **Componente Reutilizable Universal (`LogoEntidad.jsx`):** Soporta tanto **Billeteras** (Yape, Plin, BIM, Tunki, Agora, SIP) como **Bancos** (BCP, BBVA, Interbank, Scotiabank, Banco de la Nación, BanBif, Pichincha, MiBanco) con presets vectoriales SVG instantáneos (0ms de latencia, 0 dependencias externas).
   - **Variantes y Formas Flexibles:** Soporte para `variant="clean" | "badge" | "auto"` y `shape="circle" | "rounded" | "square"`.
   - **Fallback Resiliente:** Generación de color determinista por nombre comercial con iniciales tipográficas de alto contraste e iconos temáticos (`cilWallet` / `cilBank`) ante fallos de red o URLs inválidas.
   - **Retrocompatibilidad 100%:** `LogoBilletera.jsx` actualizado como wrapper directo sin romper ninguna de las 6 vistas que ya lo consumen.
   - **Propagación en Tablas:** Integrado en [`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx) (columna Banco), [`BancosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/BancosAdmin.jsx) (columna Nombre) y [`TablaSeleccionAgente.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/componentes/TablaSeleccionAgente.jsx) en ventanilla de operaciones.

2. **Logotipos y Modernización del Módulo Billeteras Digitales (Fases 1 y 2 - MOD-14, MOD-02, MOD-03):**
   - **Base de Datos & Procedimientos:** Script [`migracion_billeteras_logo.sql`](file:///c:/Users/PC/Desktop/proyecto/src/database/migracion_billeteras_logo.sql), adición de `logo_url text` a `billeteras` y actualización con retrocompatibilidad de `sp_listar_billeteras`, `sp_listar_billeteras_activas`, `sp_guardar_billetera`, `sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo` y `sp_listar_clientes` en [`schema_remesas.sql`](file:///c:/Users/PC/Desktop/proyecto/src/database/schema_remesas.sql) y [`funciones_remesas.sql`](file:///c:/Users/PC/Desktop/proyecto/src/database/funciones_remesas.sql).
   - **Componente Reutilizable Universal:** Implementación de [`LogoBilletera.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/components/common/LogoBilletera.jsx) con soporte multitema (Modo Claro / Modo Oscuro mediante contenedor `bg-white shadow-sm`), presets SVG instantáneos (Yape, Plin, BIM, Agora, Tunki) y fallback reactivo ante errores de red/404.
   - **Propagación en Remesas y Clientes:** Logotipo integrado en el catálogo [`BilleterasAdmin.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/admin/BilleterasAdmin.jsx), en la selección y confirmación de método de cobro en [`FormularioNuevaRemesa.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/FormularioNuevaRemesa.jsx), en la previsualización al editar en [`ModalEditarRemesa.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/ModalEditarRemesa.jsx), en la columna Canal Cobro de [`TablaRemesasDia.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/remesas/componentes/TablaRemesasDia.jsx), y en los formularios de clientes ([`SidebarCliente.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/clientes/componentes/SidebarCliente.jsx) y [`ModalCreacionRapidaClientes.jsx`](file:///c:/Users/PC/Desktop/proyecto/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx)).
   - **Documentación:** Creación de [`docs/modulos/billeteras.md`](file:///c:/Users/PC/Desktop/proyecto/docs/modulos/billeteras.md) y actualización de índices maestros.

2. **Logo Dinámico Corporativo en Sidebar (Multi-Empresa):**
   - **Base de Datos:** Actualización de funciones `sp_login_empleado` y `fn_sesion_actual` en [`schema_RH.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/schema_RH.sql) para proyectar y retornar la columna `logo_url text` desde `empresas`.
   - **Frontend & Sesión:** Sincronización de `logo_url` en [`Login.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/pages/login/Login.jsx) y [`useSession.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/hooks/useSession.js).
   - **Sidebar Adaptativo:** En [`AppSidebar.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppSidebar.jsx), renderizado dinámico del isotipo/logo corporativo (`32px` de alto, `object-fit: contain`) en modo colapsado/estrecho (`sidebar-brand-narrow`), con fallback automático al isotipo CoreUI (`sygnet`) si la URL remota no existe o genera error de red.

3. **Blindaje Multi-Tenant y Asignación Flexible de Agentes Bancarios (MOD-10 y MOD-11):**
   - **Aislamiento Estricto por Empresa:** Despliegue de [`fase_agentes_bancarios_multitenant.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/fase_agentes_bancarios_multitenant.sql). `sp_listar_agentes_bancarios` obtiene la empresa exclusivamente de `fn_validar_token(p_token)` (`WHERE a.id_empresa = v_empresa`), garantizando que Empresa 4 visualice únicamente sus 6 agentes y Empresa 1 sus 54 agentes.
   - **Control de Inserción y Unicidad Compuesta:** Procedimiento `sp_guardar_agente_bancario` blindado para ignorar parámetros de empresa foráneos, validar pertenencia de sucursales a la misma razón social y rechazar terminales duplicados bajo `UNIQUE(id_empresa, id_banco, numero_cuenta)`.
   - **Soporte Opción A ("Sin Sucursal"):** Posibilidad de crear agentes en inventario sin sucursal asignada (`id_sucursal = null`) o reasignarlos dinámicamente mediante `asignacion_agentes_sucursales`.
   - **Corrección de Bug en Ventanilla:** En `sp_listar_agentes_sucursal_turno`, corrección del fallo `column f.rol does not exist` y acoplamiento estricto a la empresa y sucursal de la sesión.
   - **Frontend:** Actualización de [`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx) para mostrar la empresa activa en el encabezado y procesar limpiamente asignaciones nulas.
   - **Verificación Automatizada:** Suite de pruebas en [`scratch/test_agentes_multitenant.cjs`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/scratch/test_agentes_multitenant.cjs) superada con 8/8 tests exitosos.

2. **Aislamiento Estricto Multi-Tenant y Corrección de Login (Zero-Bypass — Fases 1, 2 y 4):**
   - **Fase 1 (Completada y verificada en BD):** Eliminación formal del bypass para rol `ADMIN` en `sp_login_empleado` ([`fase1_login_estricto_multitenant.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/fase1_login_estricto_multitenant.sql)). Comprobado: rechazo de accesos cruzados ilegítimos y login con `id_empleado: 111` independiente en Empresa 4 (`PANTERA`).
   - **Fase 2 (Completada y verificada en BD):** Despliegue de [`fase2_unificacion_token_sesion.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/fase2_unificacion_token_sesion.sql). `fn_validar_token` retorna cuarteto `(id_empleado, id_sucursal, id_sesion, id_empresa)`, `sesiones.id_empresa NOT NULL` y función `fn_empresa_sesion`.
   - **Fase 4 (Completada y verificada en BD):** Despliegue de [`fase4_blindaje_transaccional_multiempresa.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/fase4_blindaje_transaccional_multiempresa.sql). Blindaje transaccional integral: validación intra-empresa en remesas (RN-NAT-04: sucursales de origen y destino forzosamente de la empresa activa), protección en pagos en ventanilla y cuentas corporativas, y consultas `sp_listar_remesas_pendientes` y `sp_listar_remesas_filtros` ancladas al token. Verificado con éxito mediante [`scratch/test_fase4_blindaje.cjs`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/scratch/test_fase4_blindaje.cjs) (5/5 tests superados).

2. **Arquitectura Multi-Empresa — Fase 2: Padrón Centralizado y Admisión Local por Empresa (RN-NAT-02):**
   - Creación de tabla `empresa_cliente` con unicidad `(id_empresa, id_cliente)`, estados `ACTIVO`, `OBSERVADO`, `BLOQUEADO` y auditoría ([`fase2_clientes_maestros_admision.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase2_clientes_maestros_admision.sql)).
   - Procedimiento `sp_cambiar_estado_cliente_empresa` para actualización local de admisión ligada a la empresa de la sesión.
   - Actualización de `sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo`, `sp_listar_clientes` para retornar `estado_empresa` y `observaciones_empresa`.
   - Protección en `sp_guardar_remesa` que aborta si remitente o beneficiario está `BLOQUEADO` en la empresa activa.
   - Frontend: [`clientesService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/clientesService.js) (`cambiarEstadoClienteEmpresa`), [`AdminClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/AdminClientes.jsx) (columna de admisión y modal de cambio de estado con auditoría), [`BuscadorCliente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/BuscadorCliente.jsx) (alerta y bloqueo de selección de clientes inhabilitados).
   - Documentación actualizada en [`docs/modulos/clientes.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/modulos/clientes.md) y [`docs/MODULOS.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/MODULOS.md).

2. **Módulo de Autenticación Multi-Tenant y Control de Caja Post-Login (Fases 1 a 5):**
   - Selector interactivo de empresa en login con preselección persistente en `localStorage` ([`Login.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/pages/login/Login.jsx)).
   - Aislamiento estricto multi-tenant por `id_empresa` con unicidad compuesta en `empleados` e integración de logos corporativos ([`schema_RH.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql), [`fase1_login_multitenant_empresa.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase1_login_multitenant_empresa.sql)).
   - Bloqueo de seguridad temporal de 15 minutos ante 3 fallos consecutivos y liberación auditada de sesiones huérfanas (`auditoria_sesiones`).
   - Control de caja física inteligente en [`SelectBranch.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/pages/login/SelectBranch.jsx) mediante [`cajaService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/cajaService.js) (`fn_verificar_estado_caja` con fallback resiliente).
   - Documentación exhaustiva en [`docs/modulos/autenticacion.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/modulos/autenticacion.md) y registro de reglas `RN-LOG-01` a `RN-LOG-10` en [`docs/REGLAS_NEGOCIO.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/REGLAS_NEGOCIO.md).

3. **Módulo de Pago de Remesas "Desde Asociado":**
   - Implementación de la liquidación desde cuentas bancarias corporativas ([`PanelPagarRemesa.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/PanelPagarRemesa.jsx)).
   - Aplicación de reglas de sobregiro permitido, conversión multimoneda y aislamiento estricto de la caja física diaria.
   - Integración de SPs `sp_pagar_remesa_asociado` y `sp_pagar_remesa_asociado_fraccion` con validación anti-duplicados de número de operación.
   - Emisión de doble ticket: Ticket de Entrega (Cliente) y Ticket Control Interno (Firma y huella).

3. **Módulo de Control de Caja Diaria y Traslados (Operativo al 100%):**
   - **Apertura de Caja y Arqueo Físico:** Formulario de arqueo físico ([`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx)) con desglose por billetes y monedas, cálculo en centavos enteros y validación de PIN de supervisor ante descuadre inicial.
   - **Arqueo Ciego y Cierre de Turno:** [`ModalCierreCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/ModalCierreCaja.jsx) implementando conteo a ciegas sin mostrar el saldo teórico del sistema, cierre con diferencias permitido para auditoría, sellado de saldos y caducidad automática de autorizaciones temporales.
   - **Aislamiento Estricto por Sucursal y Auditoría Supervisor:** Aislamiento total de saldos y movimientos por `(id_empleado, id_sucursal, id_empresa)`. Barra selectora para Administradores y Supervisores en [`GestionCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/GestionCaja.jsx) (`sp_listar_cajas_activas_sucursal`) para auditar en tiempo real a otros cajeros de la sede sin vulnerar la custodia de la caja personal.
   - **Traslado de Efectivo entre Sucursales:** Procedimiento `sp_registrar_traslado_efectivo_sucursales` para salida en sucursal origen e ingreso inmediato en sucursal destino de forma atómica y anulación en cadena bidireccional.
   - **Traslado de Efectivo a Agente Bancario:** Procedimiento `sp_registrar_traslado_efectivo_agente` y `sp_listar_agentes_por_sucursal`. Select de sucursales activas (incluyendo origen), select de agente destino dependiente con validación obligatoria de turno abierto, campo Responsable deshabilitado y asignado automáticamente al cajero emisor, observaciones concatenadas y anulación en cadena con descuento directo en el agente.

---

## 4. Tarea Prioritaria Inmediata — Handoff y Planes Activos

### 4.1. Módulo Dashboard Operativo y Analítico (`MOD-20`) — Listo para retomar en PC de Trabajo (2026-10-30 07:07:47-05:00)

> **📌 Nota de Reanudación (Handoff entre equipos — Dashboard):**
> - Toda la especificación funcional, reglas acordadas y plan de trabajo están guardados en el repositorio en [`docs/modulos/dashboard.md`](./modulos/dashboard.md) y [`docs/REGLAS_NEGOCIO.md`](./REGLAS_NEGOCIO.md) (Sección 9).
> - **Reglas ya aprobadas:** `RN-DSH-01` (Alcance por rol y filtro de sucursal), `RN-DSH-02` (Retiro de `PanelAperturaDiferida.jsx` y reemplazo por monitor en vivo de Cajas y Agentes) y `RN-DSH-03` (4 Tarjetas KPI superiores con multi-divisa `PEN`/`USD` y privacidad por rol).
> - **Al retomar en la PC del trabajo:** Indicar *"Continuemos con el plan del Dashboard desde `docs/modulos/dashboard.md` (confirmar Pasos 3 y 4 e iniciar Fase D1)"*.

- [x] **Fase D0 (Parcial) — Análisis Funcional:** Diagnóstico de [`Dashboard.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/Dashboard.jsx), [`MainChart.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/MainChart.jsx) y [`PanelAperturaDiferida.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/dashboard/PanelAperturaDiferida.jsx); aprobación de `RN-DSH-01` a `RN-DSH-03`; dejadas propuestas listas para `RN-DSH-04` (Gráfico Principal) y `RN-DSH-05` (Monitor Operativo y Alertas).
- [ ] **Fase D1 — Base de Datos (`src/database/crud_dashboard.sql`):** Crear `sp_obtener_kpis_dashboard`, `sp_obtener_grafico_dashboard` y `sp_obtener_monitor_operativo_dashboard` con aislamiento multi-tenant y precisión `numeric(12,2)`.
- [ ] **Fase D2 — Servicio Frontend (`src/services/dashboardService.js`):** Centralizar llamadas RPC del Dashboard.
- [ ] **Fase D3 — Interfaz de Usuario (`src/views/dashboard/`):** Retirar `PanelAperturaDiferida.jsx`, implementar `TarjetasKpiDashboard.jsx`, conectar `MainChart.jsx` a datos reales (`7D`/`Mes`/`Año` y `PEN`/`USD`) y construir `MonitorOperativoDashboard.jsx` con soporte Dark Mode.
- [ ] **Fase D4 — Pruebas por Rol y Cierre Documental.**

---

### 4.2. Checklist del Módulo de Facturación (MOD-16) (2026-10-29 15:51:00-05:00)

> **Nota de Reanudación (Handoff entre equipos):**
> - Toda la especificación funcional y el plan de trabajo están guardados dentro del repositorio en [`docs/modulos/facturacion.md`](./modulos/facturacion.md), [`docs/analisis_facturacion.md`](./analisis_facturacion.md) y [`docs/REGLAS_NEGOCIO.md`](./REGLAS_NEGOCIO.md) (Sección 9).
> - No se ha modificado ningún archivo de código ni `.sql` todavía.
> - **Al retomar en el otro computador:** indicar *"Continuemos con la Fase F1 de Facturación"* para revisar/aprobar y ejecutar la Fase F1.

### Fase F0 — Análisis Funcional y Reglas de Negocio
- [x] Diagnóstico técnico del estado actual (`tipo_comprobante`, `numeracion_comprobantes`, `comprobantes`, `comprobantes_detalle`, [`crud_tickets_comprobantes.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_tickets_comprobantes.sql), [`comprobantesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/comprobantesService.js) y [`ComprobantesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ComprobantesAdmin.jsx)).
- [x] Identificación de 9 brechas técnicas (multi-empresa, correlativos, snapshot de cliente, `ON DELETE CASCADE`, enums y vestigios de `SUPERADMIN`).
- [x] Definición y aprobación de las 26 reglas de negocio (`RN-FAC-01` a `RN-FAC-26`) agrupadas en 8 bloques (Alcance, Disparadores, Cliente, Impuestos, Numeración, Anulación, Caja/Roles e Impresión/Reportes).
- [x] Registro documental en [`docs/modulos/facturacion.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/modulos/facturacion.md) y [`docs/REGLAS_NEGOCIO.md`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/docs/REGLAS_NEGOCIO.md).

### Fase F1 — Blindaje del Catálogo Existente de Tipos y Series (Pendiente de aprobación para implementar)
- [ ] **BD (`schema_remesas.sql`):** Agregar `codigo_sunat varchar(2)` en `tipo_comprobante`, `es_contingencia boolean` y `activo boolean` en `numeracion_comprobantes`, y cambiar FK de `comprobantes_detalle` a `ON DELETE RESTRICT` (`RN-AUD-01`).
- [ ] **SPs (`crud_tickets_comprobantes.sql`):** Blindar `sp_listar_tipos_comprobante`, `sp_guardar_tipo_comprobante`, `sp_cambiar_estado_tipo_comprobante`, `sp_listar_numeracion_comprobantes`, `sp_guardar_numeracion_comprobante` y `sp_eliminar_numeracion_comprobante` por empresa del token (`RN-LOG-02`), restringir mutaciones a `rol = 'ADMIN'` (`RN-FAC-17`) e impedir retroceder `correlativo_actual` o alterar serie/sucursal cuando existan comprobantes emitidos.
- [ ] **Servicio ([`comprobantesService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/comprobantesService.js)):** Eliminar consultas directas sin `token` y agregar soporte para `codigo_sunat`, `es_contingencia` y `activo`.
- [ ] **UI ([`ComprobantesAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/ComprobantesAdmin.jsx)):** Eliminar lógica obsoleta de `SUPERADMIN`, restringir edición a `ADMIN`, incorporar selector de código SUNAT (`01`, `03`, `07`, `08`, `00`) y switch de serie de contingencia (`RN-FAC-18`), bloquear campos si `total_emitidos > 0` y estandarizar Modo Oscuro.

### Fase F2 — Modelo de Datos Transaccional y SPs de Emisión/Anulación
- [ ] **BD (`empresas` y `comprobantes`):** Agregar configuración tributaria por empresa (`tipo_afectacion_igv` por defecto `'10'`, `porcentaje_igv` por defecto `18.00`), documentar enums `forma_pago_comprobante` y `estado_cpe_sunat`, y añadir en `comprobantes` los campos `id_sucursal`, `id_caja`, snapshot del cliente (`cliente_tipo_documento`, `cliente_numero_documento`, `cliente_denominacion`, `cliente_direccion`), `porcentaje_igv` y auditoría de anulación (`motivo_anulacion`, `anulado_por`, `fecha_anulacion`).
- [ ] **Catálogo de PIN (`codigos_autorizacion`):** Incorporar la acción `'ANULACION_COMPROBANTE'` (`RN-FAC-21`, `RN-PIN-02`).
- [ ] **Procedimientos Almacenados (`crud_tickets_comprobantes.sql`):**
  - [ ] `sp_listar_remesas_facturables`: remesas de la empresa/sucursal con `comision > 0`, estado no `ANULADA` y sin comprobante vigente (`RN-FAC-02`, `RN-FAC-06`, `RN-FAC-15`, `RN-FAC-16`).
  - [ ] `sp_emitir_comprobante`: validaciones de rol/caja (`RN-FAC-23`), cliente no `BLOQUEADO` (`RN-FAC-08`), RUC módulo 11 para Factura (`RN-FAC-09`), desglose exacto de IGV (`RN-FAC-12` a `RN-FAC-14`), asignación atómica de correlativo con `SELECT ... FOR UPDATE` o validación de correlativo manual en contingencia (`RN-FAC-17`, `RN-FAC-18`), e inserción en `comprobantes` + `comprobantes_detalle`.
  - [ ] `sp_emitir_nota_credito_debito`: emisión de NC/ND referenciada (`id_comprobante_referencia`), validación de PIN para `CAJERO` (`RN-FAC-21`), y paso automático del comprobante original a `ANULADO` cuando es NC por anulación (`RN-FAC-19`, `RN-FAC-20`).
  - [ ] `sp_anular_comprobante_interno`: anulación directa en el mismo día para Ticket interno no fiscal con motivo y validación de PIN para `CAJERO` (`RN-FAC-19` a `RN-FAC-21`).
  - [ ] `sp_listar_comprobantes` y `sp_obtener_comprobante_detalle`: consultas para Historial, impresión y Registro de Ventas filtradas por empresa y alcance de rol (`RN-FAC-24`).

### Fase F3 — Capa de Servicios y Validadores Frontend
- [ ] Implementar validador de RUC con algoritmo módulo 11 y helpers de cálculo tributario en centavos enteros en `src/utils/validaciones.js`.
- [ ] Crear `src/services/facturacionService.js` desacoplado de las vistas.

### Fase F4 — Vista de Emisión (`/facturacion/emitir`) y Formatos de Impresión
- [ ] Construir `src/views/facturacion/EmitirComprobante.jsx` con `react-hook-form`, buscador/selector de remesa pendiente de facturar, selector/buscador de cliente adquirente (con bloqueo de `BLOQUEADO` y alerta de `OBSERVADO`), previsualización del desglose tributario, soporte de serie automática o contingencia y modal de confirmación.
- [ ] Implementar generador/visor de **Ticket térmico 80 mm** (integrado con `configuracion_ticket` y código QR fiscal), **PDF A4** y botón de envío rápido por **WhatsApp** (`RN-FAC-25`).
- [ ] Conectar la ruta `/facturacion/emitir` en [`src/routes.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js) con `React.lazy()`.

### Fase F5 — Integración con el Módulo de Remesas
- [ ] Actualizar `sp_anular_remesa` en [`crud_remesas.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/crud_remesas.sql) para bloquear la anulación si la remesa tiene Factura o Boleta vigente, y anular automáticamente el Ticket interno si fue emitido el mismo día (`RN-FAC-22`).
- [ ] Mostrar badge/indicador de comprobante emitido y acceso directo a facturar/reimprimir en las bandejas de Remesas.

### Fase F6 — Historial de Facturación, Anulación y Notas de Crédito/Débito (`/facturacion/historial`)
- [ ] Construir `src/views/facturacion/HistorialFacturacion.jsx` con filtros por fecha, sucursal (según rol), tipo, serie y estado (`DataTableGenerico` compatible con modo oscuro).
- [ ] Implementar modales de emisión de **Nota de Crédito / Nota de Débito** y de **Anulación de Ticket Interno** con captura obligatoria de motivo y consumo de **PIN de supervisor** para `CAJERO` (`RN-FAC-19` a `RN-FAC-21`).
- [ ] Conectar la ruta `/facturacion/historial` en [`src/routes.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js).

### Fase F7 — Integración con Proveedor OSE/PSE (SUNAT)
- [ ] *(Postergada según `RN-FAC-01`)* Integración con API de proveedor OSE/PSE para envío de CPE, recepción de XML/CDR/Hash y actualización de `estado_sunat`.

### Fase F8 — Reporte de Registro de Ventas (`/reportes/facturacion`)
- [ ] Construir `src/views/reportes/ReporteFacturacion.jsx` con filtros por rango de fechas, sucursal, tipo de comprobante, serie, moneda (`PEN`/`USD`) y estado, tarjetas de totales (gravado, exonerado, inafecto, IGV, total) y exportación a CSV/Excel (`RN-FAC-26`).
- [ ] Conectar la ruta `/reportes/facturacion` en [`src/routes.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/routes.js).

---

## 5. Decisiones Técnicas y de Negocio Registradas

- **Aislamiento Multi-Tenant Puro:** Selección previa obligatoria de empresa en el login; claves compuestas `(id_empresa, documento)` y filtrado estricto de sucursales y sesiones por empresa.
- **Control de Caja Post-Login:** Enrutamiento automático post-sucursal para obligar al arqueo (`/caja/apertura`) o regularización de caja previa abierta (`/caja/cajas`).
- **Precisión Monetaria:** Prohibido el cálculo con punto flotante desprotegido en JavaScript; uso de coerción y dos decimales (`numeric(12,2)`).
- **Inmutabilidad Absoluta:** No se realizan borrados físicos (`DELETE`). Toda corrección se efectúa mediante cambio de estado o contra-asiento con auditoría obligatoria.
- **Aislamiento Cuentas Empresa:** Las transacciones de cuentas corporativas no impactan `movimientos_caja` ni requieren apertura manual diaria; operan 24/7 con detección automática de saldo inicial diario.
- **Menú Dinámico:** El sidebar de opciones se construye dinámicamente según los permisos del empleado asignados en la base de datos.
- **Límite de Día Calendario en Mensajería y Autorizaciones:** El Dropdown de notificaciones del Header solo muestra y contabiliza mensajes y PINs creados en el día calendario actual (`(created_at AT TIME ZONE 'America/Lima')::DATE = CURRENT_DATE`). Mensajes del día anterior no se muestran al día siguiente. Al consumirse un PIN, se auto-marca como leído para no engrosar el badge rojo, manteniéndose el historial completo en el panel del supervisor para auditoría.

