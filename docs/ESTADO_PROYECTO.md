# Estado del Proyecto — Panel Administrativo (Remesas & Agente Bancario)

**Última actualización:** 2026-10-24  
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
| **Control de Caja Diaria** | **En desarrollo** | 75% | Layout de arqueo listo; integración post-login implementada para derivar automáticamente al cajero según el estado de su caja física. |
| **Cuentas Empresa (Asociados)** | **Operativo** | 100% | Catálogo y asignaciones operativos. Submódulo de Operaciones/Movimientos diarios 24/7 (`/cuentas/operaciones`) implementado con visor, offcanvas, ticket térmico y reversión de saldo. |
| **Agentes Bancarios** | **Operativo (Multi-Tenant)** | 100% | Catálogo administrativo ([`AgentesBancariosAdmin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/admin/AgentesBancariosAdmin.jsx)) 100% aislado por empresa de la sesión, unicidad compuesta por `(id_empresa, id_banco, numero_cuenta)`, soporte de agentes sin sucursal asignada (inventario), y consola de ventanilla ([`OperacionesAgentes.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/agentes/OperacionesAgentes.jsx)) corregida y blindada. |
| **Administración & Catálogos** | **Operativo** | 95% | Empresas, sucursales, empleados, bancos, billeteras, tipos de transacción, conceptos de caja y plantilla de tickets. |
| **Comprobantes y Facturación** | **Parcial** | 40% | Catálogo y correlativos configurados en BD y frontend. Emisión manual y reportes de facturación pendientes. |
| **Recursos Humanos (RH)** | **Pendiente UI**| 25% | Tablas y lógica de marcaciones y pagos existen en `schema_RH.sql`. Las vistas de usuario (`/rh/*`) son marcadores (`Blank`). |
| **Reportes y Auditoría** | **Pendiente** | 15% | Rutas registradas hacia `Blank`. La auditoría opera a nivel de base de datos vía triggers y tabla `auditoria_sesiones`. |
| **Mensajería y Códigos de Autorización** | **En desarrollo** | 20% | Especificación y reglas acordadas (RN-PIN-01 a RN-PIN-05); en desarrollo script SQL de base de datos, servicio y componentes de UI (Dropdown en Header y panel de supervisor). |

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

3. **Módulo de Inicio de Turno (Apertura de Caja):**
   - Diseño del formulario de arqueo de caja física ([`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx)) con desglose por denominaciones (billetes de 200, 100, 50, 20, 10 y monedas de 5, 2, 1, 0.50, 0.20, 0.10).
   - Manejo de estado local dinámico y cálculo del saldo total en tiempo real sin desfases.
   - Funciones SQL de arrastre de saldos del turno anterior (`fn_obtener_ultimo_saldo_cuenta`, `fn_obtener_ultimo_saldo_agente`).

---

## 4. Tarea Prioritaria Inmediata

- **Fase 4 del Módulo de Apertura de Caja:**
  - Conectar el formulario de [`AperturaCaja.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) con la base de datos Supabase mediante [`cajaService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/cajaService.js) llamando a `sp_aperturar_caja`.
  - Integrar la solicitud y validación de PIN/Código de supervisor si el arqueo presenta descuadre (`p_diferencia != 0.00`).
  - Mostrar feedback visual (Toast/Alerta) y redireccionar al Dashboard o panel de caja tras la apertura exitosa.

---

## 5. Decisiones Técnicas y de Negocio Registradas

- **Aislamiento Multi-Tenant Puro:** Selección previa obligatoria de empresa en el login; claves compuestas `(id_empresa, documento)` y filtrado estricto de sucursales y sesiones por empresa.
- **Control de Caja Post-Login:** Enrutamiento automático post-sucursal para obligar al arqueo (`/caja/apertura`) o regularización de caja previa abierta (`/caja/cajas`).
- **Precisión Monetaria:** Prohibido el cálculo con punto flotante desprotegido en JavaScript; uso de coerción y dos decimales (`numeric(12,2)`).
- **Inmutabilidad Absoluta:** No se realizan borrados físicos (`DELETE`). Toda corrección se efectúa mediante cambio de estado o contra-asiento con auditoría obligatoria.
- **Aislamiento Cuentas Empresa:** Las transacciones de cuentas corporativas no impactan `movimientos_caja` ni requieren apertura manual diaria; operan 24/7 con detección automática de saldo inicial diario.
- **Menú Dinámico:** El sidebar de opciones se construye dinámicamente según los permisos del empleado asignados en la base de datos.
- **Límite de Día Calendario en Mensajería y Autorizaciones:** El Dropdown de notificaciones del Header solo muestra y contabiliza mensajes y PINs creados en el día calendario actual (`(created_at AT TIME ZONE 'America/Lima')::DATE = CURRENT_DATE`). Mensajes del día anterior no se muestran al día siguiente. Al consumirse un PIN, se auto-marca como leído para no engrosar el badge rojo, manteniéndose el historial completo en el panel del supervisor para auditoría.

