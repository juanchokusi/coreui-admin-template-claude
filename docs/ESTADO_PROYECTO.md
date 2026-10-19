# Estado del Proyecto — Panel Administrativo (Remesas & Agente Bancario)

**Última actualización:** 2026-10-16  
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
| **Autenticación y Sesiones** | **Operativo** | 100% | Login en 2 pasos, tokens de sesión en BD, timeout por inactividad y menú dinámico por rol. |
| **Gestión de Clientes** | **Operativo** | 100% | Búsqueda por documento/nombres, alta rápida con validaciones en tiempo real, administración integral en Drawer lateral. |
| **Remesas — Recepción** | **Operativo** | 95% | Formulario de registro con comisiones, soporte multimoneda (PEN/USD), fracciones, asignación de canal de entrega e impresión de tickets. |
| **Remesas — Entrega / Pago** | **Operativo** | 95% | Bandeja de remesas pendientes, liquidación en efectivo y modalidad *"Pago Desde Asociado"* con validación de saldo y anti-duplicados. |
| **Remesas — Historial** | **Pendiente** | 10% | La vista `/remesas/historial` apunta a marcador de posición (`Blank`). |
| **Control de Caja Diaria** | **En desarrollo** | 65% | Layout de apertura con arqueo detallado por denominaciones (monedas/billetes) y totalizador dinámico listo. Falta conexión final con el backend y cierre de caja. |
| **Cuentas Empresa (Asociados)** | **Operativo** | 100% | Catálogo y asignaciones operativos. Submódulo de Operaciones/Movimientos diarios 24/7 (`/cuentas/operaciones`) implementado con visor, offcanvas, ticket térmico y reversión de saldo. |
| **Agentes Bancarios** | **En desarrollo** | 90% | Catálogo maestro y asignaciones operativos. Fases 1, 2 y 3 completadas: scripts DDL, SPs en `sp_operaciones_cuentas_agente.sql`, servicios en `agenteBancarioService.js` y vistas/componentes en `src/views/agentes/` (`OperacionesAgentes.jsx`). Listo para pruebas E2E. |
| **Administración & Catálogos** | **Operativo** | 95% | Empresas, sucursales, empleados, bancos, billeteras, tipos de transacción, conceptos de caja y plantilla de tickets. |
| **Comprobantes y Facturación** | **Parcial** | 40% | Catálogo y correlativos configurados en BD y frontend. Emisión manual y reportes de facturación pendientes. |
| **Recursos Humanos (RH)** | **Pendiente UI**| 25% | Tablas y lógica de marcaciones y pagos existen en `schema_RH.sql`. Las vistas de usuario (`/rh/*`) son marcadores (`Blank`). |
| **Reportes y Auditoría** | **Pendiente** | 15% | Rutas registradas hacia `Blank`. La auditoría opera a nivel de base de datos vía triggers. |

---

## 3. Últimas Tareas Completadas

1. **Módulo de Pago de Remesas "Desde Asociado":**
   - Implementación de la liquidación desde cuentas bancarias corporativas ([`PanelPagarRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/PanelPagarRemesa.jsx)).
   - Aplicación de reglas de sobregiro permitido, conversión multimoneda y aislamiento estricto de la caja física diaria.
   - Integración de SPs `sp_pagar_remesa_asociado` y `sp_pagar_remesa_asociado_fraccion` con validación anti-duplicados de número de operación.
   - Emisión de doble ticket: Ticket de Entrega (Cliente) y Ticket Control Interno (Firma y huella).

2. **Módulo de Inicio de Turno (Apertura de Caja):**
   - Diseño del formulario de arqueo de caja física ([`AperturaCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx)) con desglose por denominaciones (billetes de 200, 100, 50, 20, 10 y monedas de 5, 2, 1, 0.50, 0.20, 0.10).
   - Manejo de estado local dinámico y cálculo del saldo total en tiempo real sin desfases.
   - Funciones SQL de arrastre de saldos del turno anterior (`fn_obtener_ultimo_saldo_cuenta`, `fn_obtener_ultimo_saldo_agente`).

---

## 4. Tarea Prioritaria Inmediata

- **Fase 4 del Módulo de Apertura de Caja:**
  - Conectar el formulario de [`AperturaCaja.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/caja/AperturaCaja.jsx) con la base de datos Supabase mediante [`cajaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/cajaService.js) llamando a `sp_aperturar_caja`.
  - Integrar la solicitud y validación de PIN/Código de supervisor si el arqueo presenta descuadre (`p_diferencia != 0.00`).
  - Mostrar feedback visual (Toast/Alerta) y redireccionar al Dashboard o panel de caja tras la apertura exitosa.

---

## 5. Decisiones Técnicas y de Negocio Registradas

- **Precisión Monetaria:** Prohibido el cálculo con punto flotante desprotegido en JavaScript; uso de coerción y dos decimales (`numeric(12,2)`).
- **Inmutabilidad Absoluta:** No se realizan borrados físicos (`DELETE`). Toda corrección se efectúa mediante cambio de estado o contra-asiento con auditoría obligatoria.
- **Aislamiento Cuentas Empresa:** Las transacciones de cuentas corporativas no impactan `movimientos_caja` ni requieren apertura manual diaria; operan 24/7 con detección automática de saldo inicial diario.
- **Menú Dinámico:** El sidebar de opciones se construye dinámicamente según los permisos del empleado asignados en la base de datos.
