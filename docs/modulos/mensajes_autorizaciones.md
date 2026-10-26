# Módulo: Mensajería Interna y Códigos / PIN de Autorización

**ID Módulo:** `MOD-19`  
**Estado:** En desarrollo  
**Rutas Frontend:** Dropdown en Header ([`AppHeader.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppHeader.jsx)), `/administracion/autorizaciones` (panel supervisor)  
**Vistas y Componentes:** [`MessagesDropdown.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/MessagesDropdown.jsx), [`GestionAutorizaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/administracion/GestionAutorizaciones.jsx), [`ModalAutorizacionPin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/ModalAutorizacionPin.jsx)  
**Servicio Principal:** [`src/services/mensajeriaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/mensajeriaService.js)  
**Tablas BD:** `mensajes`, `codigos_autorizacion`

---

## 1. Propósito y Alcance

Proveer un canal de comunicación interna y control de seguridad operativo en tiempo real:
1. **Mensajería Interna:** Envío de avisos, comunicados e instrucciones desde Administradores/Supervisores hacia cajeros y personal de sucursales.
2. **Generación y Distribución de Códigos PIN de Autorización:** Emisión de PINs alfanuméricos seguros y de un solo uso requeridos para autorizar eventos críticos en ventanilla (como apertura de caja con descuadre, anulación de remesas, reversión de movimientos de caja y cancelaciones operativas).

---

## 2. Reglas de Negocio Específicas del Módulo

### RN-PIN-01: Generación y Unicidad Absoluta
- **Formato:** Código alfanumérico aleatorio de exactamente 6 caracteres.
- **Alfabeto Seguro (Exclusión de ambigüedad):** Se excluyen los caracteres `0` (cero), `O` (o mayúscula), `1` (uno), `I` (i mayúscula) y `L` (ele). Se utiliza el conjunto de 31 caracteres:  
  `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`.
- **Garantía de Unicidad:** La columna `codigo` en `codigos_autorizacion` posee una restricción `UNIQUE` estricta. El procedimiento de generación ejecuta verificación en bucle garantizando que ningún código se repita históricamente en la base de datos.

### RN-PIN-02: Catálogo de Acciones y Ámbito
Todo código generado debe asociarse a una acción autorizada:
- `GENERICO`: Comodín válido para cualquier operación dentro de la sucursal designada.
- `APERTURA_CAJA`: Exclusivo para autorizar descuadres en apertura de turno (`sp_aperturar_caja`).
- `ANULACION_REMESA`: Exclusivo para cancelaciones de remesas/giros.
- `ANULACION_MOVIMIENTO_CAJA`: Exclusivo para anulación de egresos/ingresos manuales en ventanilla.
- `ANULACION_AGENTE`: Exclusivo para reversiones de transacciones de corresponsal bancario.
- `OTRO`: Autorización general con motivo detallado obligatorio.

### RN-PIN-03: Asignación Estricta y Validación de Identidad
- El código se emite para una **Sucursal** y un **Empleado Destino** específicos.
- Al momento de ser consumido en ventanilla, el procedimiento de base de datos valida que el usuario en sesión coincida obligatoriamente con el empleado destino asignado, previniendo el intercambio indebido de códigos entre cajeros.

### RN-PIN-04: Ciclo de Vida y Expiración
El PIN posee 4 estados: `ACTIVO`, `CONSUMIDO`, `REVOCADO` y `EXPIRADO`.
- **Un Solo Uso (Atómico):** Una vez validado con éxito, pasa a `CONSUMIDO` con timestamp, id de caja y referencia de la transacción afectada.
- **Expiración por Cierre de Turno:** Al cerrarse la caja (`sp_cerrar_caja`), todos los códigos activos de dicho turno pasan automáticamente a `EXPIRADO`.
- **Expiración de Seguridad (Fin de Día):** A las 23:59:59 del día de emisión, cualquier código que permanezca activo expira sin excepción.
- **Revocación Manual:** El Supervisor puede cancelar/revocar un código emitido que no haya sido utilizado aún.

### RN-PIN-05: Recepción en Tiempo Real y Dropdown (Día Calendario Actual)
- El centro de notificaciones se ubica en el ícono de sobre del encabezado ([`AppHeader.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppHeader.jsx)).
- **Límite de Día Calendario:** El dropdown muestra y totaliza en el badge rojo únicamente los mensajes y códigos de autorización generados en el día calendario actual (`(m.created_at AT TIME ZONE 'America/Lima')::DATE = CURRENT_DATE`). Los mensajes o autorizaciones del día anterior no se muestran al día siguiente.
- **Auto-marcado de PINs Consumidos:** Al ser consumido un PIN en ventanilla, el mensaje asociado se auto-marca como leído en la base de datos (`leido = true`). Permanece visible durante el día con badge `CONSUMIDO` a modo de constancia, pero sin sumar al badge rojo de nuevos ni mostrar el indicador azul de no leído.
- **Alcance del Límite:** El límite de día calendario aplica exclusivamente al Dropdown del usuario. El Panel de Emisión y Auditoría de PINs del Supervisor (`/autorizaciones`) mantiene todo el historial histórico para auditorías y consultas operativas.
- Posee un contador (badge rojo) de mensajes no leídos y PINs activos.
- Los nuevos códigos y actualizaciones de estado se reciben en tiempo real mediante suscripción de Supabase Realtime (`INSERT` y `UPDATE`).
- La tarjeta del PIN en el dropdown incluye un botón de copiado rápido al portapapeles.

---

## 3. Modelo de Datos y Funciones RPC

### Tabla `mensajes`
| Campo | Tipo | Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_mensaje` | UUID | PK, DEFAULT gen_random_uuid() | Identificador único del mensaje |
| `id_empresa` | INT / UUID | FK empresas | Multiempresa |
| `id_sucursal` | INT / UUID | FK sucursales | Sucursal vinculada |
| `tipo` | VARCHAR(20) | CHECK IN ('INFORMATIVO', 'AUTORIZACION') | Tipo de mensaje |
| `id_empleado_emisor` | UUID | FK empleados | Emisor (Admin/Supervisor) |
| `id_empleado_receptor` | UUID | FK empleados | Receptor (Cajero) |
| `titulo` | VARCHAR(100) | NOT NULL | Asunto del mensaje |
| `contenido` | TEXT | NOT NULL | Detalle o cuerpo del mensaje |
| `leido` | BOOLEAN | DEFAULT FALSE | Estado de lectura |
| `fecha_leido` | TIMESTAMPTZ | NULL | Timestamp de apertura/lectura |
| `created_at` | TIMESTAMPTZ | DEFAULT now() | Fecha de envío |

### Tabla `codigos_autorizacion`
| Campo | Tipo | Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id_codigo` | UUID | PK, DEFAULT gen_random_uuid() | Identificador único |
| `id_mensaje` | UUID | FK mensajes | Mensaje asociado |
| `id_empresa` | INT / UUID | FK empresas | Multiempresa |
| `id_sucursal` | INT / UUID | FK sucursales | Sucursal autorizada |
| `codigo` | VARCHAR(6) | UNIQUE NOT NULL | Código alfanumérico de 6 dígitos seguros |
| `accion` | VARCHAR(50) | NOT NULL | Catálogo de acción autorizada |
| `id_empleado_emisor` | UUID | FK empleados | Quien emitió el PIN |
| `id_empleado_destino` | UUID | FK empleados | Cajero que debe usarlo |
| `motivo` | TEXT | NOT NULL | Justificación del PIN |
| `estado` | VARCHAR(20) | DEFAULT 'ACTIVO' | 'ACTIVO', 'CONSUMIDO', 'REVOCADO', 'EXPIRADO' |
| `consumido_en` | TIMESTAMPTZ | NULL | Timestamp de validación exitosa |
| `consumido_por` | UUID | FK empleados | Cajero que ejecutó la acción |
| `id_caja_consumo` | INT / UUID | NULL | Caja física donde se aplicó |
| `referencia_operacion` | VARCHAR(100) | NULL | N° o ID de operación afectada |
| `expira_en` | TIMESTAMPTZ | NOT NULL | Límite temporal de vigencia |
| `created_at` | TIMESTAMPTZ | DEFAULT now() | Fecha de generación |
| `updated_at` | TIMESTAMPTZ | DEFAULT now() | Última modificación |

---

## 4. Estado de Implementación y Tareas
- [x] Script de base de datos con tablas, triggers y funciones RPC ([`src/database/modulo_mensajes_autorizaciones.sql`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/database/modulo_mensajes_autorizaciones.sql)).
- [x] Capa de servicios frontend ([`src/services/mensajeriaService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/mensajeriaService.js)).
- [x] Componente Dropdown con badge y Realtime ([`src/components/header/MessagesDropdown.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/MessagesDropdown.jsx)).
- [x] Integración en [AppHeader.jsx](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/AppHeader.jsx).
- [x] Vista administrativa del Supervisor ([`src/views/administracion/GestionAutorizaciones.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/administracion/GestionAutorizaciones.jsx)) integrada con [`SelectGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx) y [`DataTableGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx).
- [x] Modal común de validación de PIN ([`src/components/common/ModalAutorizacionPin.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/ModalAutorizacionPin.jsx)).
- [x] Corrección de reglas de hooks en [`DataTableGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/DataTableGenerico.jsx) (reubicación de `useRef` al nivel superior y delegación del spinner a `progressPending`) para evitar caídas en React 19.
- [x] Normalización de valores en [`SelectGenerico.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx) y adición de `ErrorBoundary` local para blindaje de vista.
- [x] Regla de día calendario actual (mensajes del día anterior no se muestran al día siguiente) y auto-marcado como leído al consumir PIN en `fn_listar_mensajes_usuario`, `fn_validar_y_consumir_pin` y [`MessagesDropdown.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/components/header/MessagesDropdown.jsx).
- [x] Verificación de compilación Vite y compatibilidad con modo oscuro y temas.
