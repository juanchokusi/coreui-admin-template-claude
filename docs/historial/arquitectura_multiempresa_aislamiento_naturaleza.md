# Historial de Análisis y Arquitectura — Aislamiento por Naturaleza (Multi-Empresa)

**Fecha de Sesión:** 2026-10-20  
**Objetivo:** Definir e implementar el modelo de datos, reglas de negocio y flujos operativos para el soporte multi-empresa estricto ("Aislamiento por Naturaleza"), eliminando filtraciones de contexto, garantizando la trazabilidad y definiendo qué catálogos son compartidos y cuáles aislados.  
**Estado:** Fases 1 y 2 Implementadas | Fases 3 y 4 Planificadas  

---

## 1. Reglas de Negocio Aprobadas

### 1.1. Principios de Aislamiento por Naturaleza (`RN-NAT-01` a `RN-NAT-06`)

| Código | Regla | Descripción Funcional |
| :--- | :--- | :--- |
| **RN-NAT-01** | **Catálogos Financieros Maestros Globales** | Las entidades del sistema financiero (`bancos`) y medios de pago (`billeteras`) son catálogos universales a nivel país (SBS/Perú). Son compartidos por todas las empresas y no se duplican. Cada empresa filtra los bancos requeridos en sus `cuentas_empresa` y `agentes_bancarios`. |
| **RN-NAT-02** | **Padrón Maestro Centralizado de Clientes y Admisión por Empresa** | El padrón civil filiatorio (`clientes`) y sus canales de pago (`cuentas_cliente`, `billeteras_digitales`) son globales y colaborativos. Todo cambio en datos de contacto (teléfono, correo, dirección) actualiza directamente la ficha maestra en beneficio de todas las empresas. El control de admisión / lista negra es estrictamente local por empresa vía la tabla `empresa_cliente (id_empresa, id_cliente, estado, observaciones)`. Si la Empresa A bloquea a un cliente, este permanece activo en la Empresa B. |
| **RN-NAT-03** | **Catálogos Internos Híbridos con Copy-on-Write (CoW)** | Los catálogos internos de caja (`conceptos`) y de servicios (`tipos_transaccion`) operan bajo un modelo híbrido: plantilla global base (`id_empresa IS NULL`) con extensión y personalización local vía Copy-on-Write. Al modificar o desactivar un registro global, se clona para la empresa solicitante sin alterar a los demás. |
| **RN-NAT-04** | **Remesas 100% Intra-Empresa** | El circuito de giros y remesas opera estrictamente dentro de la misma razón social: `id_sucursal_origen` y `id_sucursal_destino` deben pertenecer a la misma empresa (`id_empresa`). Quedan prohibidas transferencias inter-empresa y mecanismos de compensación/clearing entre razones sociales distintas. |
| **RN-NAT-05** | **Rol ADMIN Estricto por Empresa** | Todo usuario, incluyendo administradores (`rol = 'ADMIN'`), pertenece y opera únicamente en la empresa donde fue creado (`empleados.id_empresa`). Se prohíbe el acceso cruzado. Si un directivo administra varias razones sociales, debe poseer un registro de empleado en cada una (amparado en claves compuestas únicas). |
| **RN-NAT-06** | **Fondos, Corresponsales e Infraestructura Propios** | Sucursales, cajas físicas, cuentas bancarias corporativas, corresponsales bancarios (`agentes_bancarios`) y turnos pertenecen herméticamente al 100% a una sola empresa. Los saldos no se consolidan ni comparten entre empresas. |

### 1.2. Reglas de Autenticación y Sesiones (`RN-LOG-01` a `RN-LOG-10`)
- **RN-LOG-01:** Preselección obligatoria de empresa en formulario de login antes de ingresar credenciales.
- **RN-LOG-02:** Persistencia local de la última empresa seleccionada para agilizar accesos recurrentes.
- **RN-LOG-03:** Aislamiento total de autenticación: verificación del par `(id_empresa, identificador)`.
- **RN-LOG-04:** Bloqueo temporal inteligente de 15 minutos al acumular 3 fallos consecutivos en la empresa activa.
- **RN-LOG-05:** Reingreso transparente liberando sesiones huérfanas previas con registro en `auditoria_sesiones`.
- **RN-LOG-06:** En la selección de sede (`SelectBranch.jsx`), solo se listan sucursales asignadas que pertenezcan a la empresa logueada.
- **RN-LOG-07:** Inmutabilidad de contexto de empresa con sesión abierta; cambiar de empresa exige `logout`.
- **RN-LOG-08:** Soporte de doble identificador: DNI o Código de Empleado.
- **RN-LOG-09:** Logotipos dinámicos por empresa en login y cabecera.
- **RN-LOG-10:** Verificación automática de caja física post-login con enrutamiento inteligente (`/caja/cajas`, `/caja/apertura` o `/dashboard`).

---

## 2. Flujo de Trabajo y Plan de Implementación en 4 Fases

```mermaid
graph TD
    A[Fase 1: Autenticación Multi-Tenant y Contexto de Empresa] --> B[Fase 2: Padrón de Clientes Maestro y Admisión Local]
    B --> C[Fase 3: Catálogos Híbridos CoW - Conceptos y Transacciones]
    C --> D[Fase 4: Aislamiento Hermético de Remesas e Infraestructura]

    style A fill:#d4edda,stroke:#28a745,color:#155724
    style B fill:#d4edda,stroke:#28a745,color:#155724
    style C fill:#fff3cd,stroke:#ffc107,color:#856404
    style D fill:#e2e3e5,stroke:#6c757d,color:#383d41
```

- **Fase 1 (Completada):** Migración DDL de unicidad compuesta en `empleados`, DDL de `auditoria_sesiones`, trigger de reingreso transparente, `fn_empresas_login` y `sp_login_empleado` con aislamiento total.
- **Fase 2 (Completada):** Creación de tabla `empresa_cliente`, SP `sp_cambiar_estado_cliente_empresa`, actualización de `sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo`, `sp_listar_clientes` y protección de rechazo en `sp_guardar_remesa`. Integración en frontend (`clientesService.js`, `AdminClientes.jsx` y `BuscadorCliente.jsx`).
- **Fase 3 (Siguiente paso):** Soporte Copy-on-Write en `conceptos` y `tipos_transaccion` para permitir personalización y desactivación local sin alterar la plantilla global compartida.
- **Fase 4 (Posterior):** Validación estricta de sucursal origen/destino en `remesas` asegurando pertenencia a la misma empresa, y verificación de aislamiento en agentes bancarios y cajas.

---

## 3. Decisiones Técnicas y Funcionales Tomadas

1. **Padrón Único Colaborativo vs Fragmentado:**
   - *Decisión:* Mantener `clientes`, `cuentas_cliente` y `billeteras_digitales` globales y centralizados.
   - *Justificación:* En ventanilla, una persona es una entidad civil única; si actualiza su número de teléfono o cuenta bancaria al enviar un giro por una empresa, todas las empresas del grupo se benefician de contar con el canal de contacto y pago más reciente.
2. **Control de Admisión Desacoplado (`empresa_cliente`):**
   - *Decisión:* Separar la filiación civil de la admisión operativa mediante la tabla `empresa_cliente`.
   - *Justificación:* Evita que un conflicto comercial, un bloqueo por fraude interno o una observación de cumplimiento de una empresa perjudique injustamente la operación del cliente en otra empresa no relacionada.
3. **Implicit Activo vía `COALESCE`:**
   - *Decisión:* En las consultas de búsqueda y listado, si un cliente no posee registro en `empresa_cliente`, se asume `ACTIVO` mediante `COALESCE(ec.estado, 'ACTIVO')`.
   - *Justificación:* Ahorra almacenar millones de registros redundantes `(empresa_A, cliente_X, 'ACTIVO')` para cada cliente nuevo que se cree en la plataforma.
4. **Protección Defensiva de 2 Niveles para Clientes Bloqueados:**
   - *Nivel 1 (Frontend UX):* En `BuscadorCliente.jsx`, el cliente bloqueado se resalta en rojo con advertencia y se bloquea el doble clic o asignación automática.
   - *Nivel 2 (Backend DB):* En `sp_guardar_remesa`, la base de datos consulta activamente si el remitente o beneficiario está en `empresa_cliente` con estado `'BLOQUEADO'` para la empresa del empleado y arroja una excepción terminante si es así.

---

## 4. Cambios Implementados en el Código

### 4.1. Base de Datos & Procedimientos Almacenados
- **[`src/database/fase1_login_multitenant_empresa.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase1_login_multitenant_empresa.sql):**
  - Unicidad compuesta: `uq_empleado_empresa_documento`, `uq_empleado_empresa_codigo`.
  - Columnas: `empleados.intentos_fallidos`, `empleados.bloqueado_hasta`, `sesiones.id_empresa`.
  - Tabla: `auditoria_sesiones`.
  - RPC: `fn_empresas_login()`, `sp_login_empleado(...)`.
- **[`src/database/fase2_clientes_maestros_admision.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase2_clientes_maestros_admision.sql):**
  - Tabla: `empresa_cliente (id_empresa, id_cliente, estado, observaciones, updated_by, timestamps)`.
  - RPC: `sp_cambiar_estado_cliente_empresa(p_token, p_id_cliente, p_estado, p_observaciones)`.
  - RPC Recreados con resolución local: `sp_buscar_cliente`, `sp_buscar_clientes_por_nombre`, `sp_buscar_cliente_completo`, `sp_listar_clientes`.
  - Validación en remesas: `sp_guardar_remesa`.
- **[`src/database/funciones_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/funciones_remesas.sql):**
  - Sincronización de funciones de clientes y nuevo SP de cambio de estado.
- **[`src/database/crud_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_remesas.sql):**
  - Inclusión de validación de clientes bloqueados en `sp_guardar_remesa`.

### 4.2. Frontend
- **[`src/services/clientesService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/clientesService.js):**
  - Incorporada función `cambiarEstadoClienteEmpresa`.
- **[`src/views/clientes/AdminClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/AdminClientes.jsx):**
  - Columna de estado de admisión en la empresa con badges contextuales (`ACTIVO`, `OBSERVADO`, `BLOQUEADO`).
  - Acción `cilBan` configurada para abrir el modal de control de admisión.
  - Modal interactivo para actualizar estado con observaciones y auditoría.
- **[`src/views/remesas/componentes/BuscadorCliente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/BuscadorCliente.jsx):**
  - Detección de `estado_empresa` en búsqueda directa y listas de coincidencia.
  - Bloqueo de selección para clientes con estado `BLOQUEADO`.
  - Alerta de prevención informativa para clientes con estado `OBSERVADO`.

### 4.3. Documentación
- **[`docs/REGLAS_NEGOCIO.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/REGLAS_NEGOCIO.md):** Sección 7 actualizada con `RN-NAT-01` a `RN-NAT-06`.
- **[`docs/modulos/clientes.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/modulos/clientes.md):** Documentada la solución integral de Padrón Maestro y Admisión Local.
- **[`docs/MODULOS.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/MODULOS.md):** Actualizado `MOD-02` con tablas y funciones añadidas.
- **[`docs/ESTADO_PROYECTO.md`](file:///d:/Proys/coreui-admin-template-antigravity/docs/ESTADO_PROYECTO.md):** Actualizado termómetro y tareas completadas al 2026-10-20.

---

## 5. Pruebas Realizadas y Resultados

1. **Prueba de Servicio e Integración de Fase 1 ([`scratch/test_db_fase1.cjs`](file:///d:/Proys/coreui-admin-template-antigravity/scratch/test_db_fase1.cjs)):**
   - Ejecución: `node scratch/test_db_fase1.cjs`.
   - Resultado: Verificación de empresas activas y comprobación de rechazo de intentos fallidos.
2. **Prueba de Verificación de Fase 2 ([`scratch/test_fase2_clientes_admision.cjs`](file:///d:/Proys/coreui-admin-template-antigravity/scratch/test_fase2_clientes_admision.cjs)):**
   - Ejecución: `node scratch/test_fase2_clientes_admision.cjs`.
   - Resultado: Detección correcta de empresas y validación de firma y seguridad en `sp_cambiar_estado_cliente_empresa`.
3. **Compilación Frontend Global:**
   - Ejecución: `npm run build`.
   - Resultado: Compilación limpia exitosa (código de salida 0, 8.14s).

---

## 6. Estado Actual y Tareas Pendientes

| Tarea | Estado | Acción Requerida |
| :--- | :---: | :--- |
| **Ejecución DDL Fase 2 en Supabase** | **Pendiente Ejecución** | Correr [`fase2_clientes_maestros_admision.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase2_clientes_maestros_admision.sql) en el SQL Editor de Supabase. |
| **Inicio de Fase 3: Catálogos Híbridos CoW** | **Listo para iniciar** | Diseñar esquema de clonación de `conceptos` y `tipos_transaccion` con `id_concepto_origen` / `id_tipo_origen`. |
| **Fase 4: Aislamiento Estricto de Remesas** | **Planificado** | Restricción de sucursales destino intra-empresa en `sp_guardar_remesa` y `FormularioNuevaRemesa.jsx`. |
