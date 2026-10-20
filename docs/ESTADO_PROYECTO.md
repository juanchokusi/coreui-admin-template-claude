# Estado del Proyecto — Panel Administrativo (Remesas & Agente Bancario)

**Última actualización:** 2026-10-20  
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
| **Remesas — Entrega / Pago** | **Operativo** | 95% | Bandeja de remesas pendientes, liquidación en efectivo y modalidad *"Pago Desde Asociado"* con validación de saldo y anti-duplicados. |
| **Remesas — Historial** | **Pendiente** | 10% | La vista `/remesas/historial` apunta a marcador de posición (`Blank`). |
| **Control de Caja Diaria** | **En desarrollo** | 75% | Layout de arqueo listo; integración post-login implementada para derivar automáticamente al cajero según el estado de su caja física. |
| **Cuentas Empresa (Asociados)** | **Operativo** | 100% | Catálogo y asignaciones operativos. Submódulo de Operaciones/Movimientos diarios 24/7 (`/cuentas/operaciones`) implementado con visor, offcanvas, ticket térmico y reversión de saldo. |
| **Agentes Bancarios** | **En desarrollo** | 90% | Catálogo maestro y asignaciones operativos. Fases 1, 2 y 3 completadas: scripts DDL, SPs en `sp_operaciones_cuentas_agente.sql`, servicios en `agenteBancarioService.js` y vistas/componentes en `src/views/agentes/` (`OperacionesAgentes.jsx`). Listo para pruebas E2E. |
| **Administración & Catálogos** | **Operativo** | 95% | Empresas, sucursales, empleados, bancos, billeteras, tipos de transacción, conceptos de caja y plantilla de tickets. |
| **Comprobantes y Facturación** | **Parcial** | 40% | Catálogo y correlativos configurados en BD y frontend. Emisión manual y reportes de facturación pendientes. |
| **Recursos Humanos (RH)** | **Pendiente UI**| 25% | Tablas y lógica de marcaciones y pagos existen en `schema_RH.sql`. Las vistas de usuario (`/rh/*`) son marcadores (`Blank`). |
| **Reportes y Auditoría** | **Pendiente** | 15% | Rutas registradas hacia `Blank`. La auditoría opera a nivel de base de datos vía triggers y tabla `auditoria_sesiones`. |

---

## 3. Últimas Tareas Completadas

1. **Arquitectura Multi-Empresa — Fase 2: Padrón Centralizado y Admisión Local por Empresa (RN-NAT-02):**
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

