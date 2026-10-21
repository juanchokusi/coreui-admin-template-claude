# Módulo: Autenticación Multi-Tenant y Control de Sesión

**Estado:** Operativo (Fases 1 a 5 completadas)  
**Ruta Frontend:** `/login`, `/select-branch`  
**Servicios Principales:**  
- [`src/services/authService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/authService.js)  
- [`src/services/cajaService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/cajaService.js)  
**Hooks y Contexto:**  
- [`src/hooks/useSession.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/hooks/useSession.js)  
**Scripts SQL de Base de Datos:**  
- [`src/database/schema_RH.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_RH.sql) (Esquema canónico sincronizado)  
- [`src/database/fase1_login_multitenant_empresa.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase1_login_multitenant_empresa.sql) (Despliegue Fase 1)  
- [`src/database/fase4_control_caja_postlogin.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase4_control_caja_postlogin.sql) (Despliegue Fase 4)  

---

## 1. Objetivo y Alcance del Módulo

Proveer una solución integral de acceso y seguridad basada en una arquitectura **Multi-Tenant Puro con Aislamiento Total Extremo**. El sistema garantiza que:
1. Ninguna credencial de empleado pueda evaluarse sin haber seleccionado previamente la empresa a la que pertenece.
2. Cada operación, empleado, sucursal, cuenta bancaria y caja física esté herméticamente segregada por empresa (`id_empresa`).
3. Tras la selección de sucursal, se audite y controle proactivamente el estado de la caja física del operador, dirigiéndolo de manera inteligente a la regularización de jornadas anteriores, apertura de turno del día o al dashboard principal.

---

## 2. Reglas de Negocio Acordadas

| Código | Regla | Descripción Sintética |
| :--- | :--- | :--- |
| **RN-LOG-01** | **Selección Previa Obligatoria** | El operador debe seleccionar la empresa antes de ingresar identificador y contraseña. |
| **RN-LOG-02** | **Aislamiento Multi-Tenant Puro (Zero-Bypass)** | Empleados, roles y operaciones segregados por `id_empresa`. Unicidad compuesta: `(id_empresa, numero_documento)` y `(id_empresa, codigo_empleado)`. **Inexistencia de SuperAdmin:** todo empleado (incluido `rol = 'ADMIN'`) pertenece exclusivamente a la empresa donde fue dado de alta, sin excepciones de acceso cruzado en `sp_login_empleado`. |
| **RN-LOG-03** | **Persistencia en Estación** | Última empresa recordada en `localStorage` (`last_selected_empresa`) para precargarla en la estación física. |
| **RN-LOG-04** | **Bloqueo Inteligente (3 intentos)** | 3 intentos fallidos consecutivos bloquean la cuenta por 15 minutos (`bloqueado_hasta`). Login exitoso reinicia a cero. |
| **RN-LOG-05** | **Reingreso Transparente & Auditoría** | Sesiones huérfanas se liberan automáticamente (`'LIBERADA_POR_NUEVO_LOGIN'`). Todo evento se registra en `auditoria_sesiones`. |
| **RN-LOG-06** | **Aislamiento de Sucursales** | Solo se listan sucursales asignadas al empleado que pertenezcan a la empresa autenticada. |
| **RN-LOG-07** | **Inmutabilidad de Contexto** | No se permite conmutar de empresa en caliente; requiere `logout` formal y destrucción del token. |
| **RN-LOG-08** | **Doble Identificador** | Admite DNI o Código de Empleado como identificador de acceso. |
| **RN-LOG-09** | **Identidad Visual Corporativa** | Muestra logotipo (`logo_url`) y datos fiscales de la empresa en el login, en `/select-branch` y dinámicamente en el Sidebar de la aplicación (modo colapsado/estrecho con fallback a `sygnet`). |
| **RN-LOG-10** | **Control de Caja Post-Login** | Enrutamiento condicional post-sucursal: si hay caja previa abierta &rarr; `/caja/cajas`; si no hay caja hoy &rarr; `/caja/apertura`; si ya abrió hoy &rarr; `/dashboard`. |

---

## 3. Flujo de Trabajo (Workflow en 3 Pasos)

```mermaid
sequenceDiagram
    autonumber
    actor Operador
    participant UI_Login as Login.jsx
    participant UI_Branch as SelectBranch.jsx
    participant Auth as authService.js
    participant Caja as cajaService.js
    participant BD as Supabase PostgreSQL

    Note over Operador, UI_Login: PASO 1: Pre-Login & Selección de Empresa
    UI_Login->>Auth: getEmpresasActivas()
    Auth->>BD: RPC fn_empresas_login()
    BD-->>Auth: Lista de empresas activas (id, razon_social, ruc, logo_url)
    Auth-->>UI_Login: Empresas cargadas (preselecciona de localStorage)
    Operador->>UI_Login: Selecciona Empresa, ingresa DNI/Código y Contraseña
    UI_Login->>Auth: login(id_empresa, identificador, metodo, password)
    Auth->>BD: RPC sp_login_empleado(p_id_empresa, p_identificador, p_metodo, p_password)
    Note over BD: Valida intentos, bloqueo (15 min), credenciales y libera sesión huérfana
    BD-->>Auth: Retorna empleado, id_empresa, token temporal
    Auth-->>UI_Login: Almacena token y redirige a /select-branch

    Note over Operador, UI_Branch: PASO 2: Selección de Sucursal Segregada
    UI_Branch->>Auth: getSucursalesPorToken(token)
    Auth->>BD: RPC fn_sucursales_por_token(token)
    Note over BD: Filtra sucursales WHERE s.id_empresa = sesion.id_empresa
    BD-->>UI_Branch: Sucursales autorizadas
    Operador->>UI_Branch: Selecciona Sede de trabajo
    UI_Branch->>Auth: seleccionarSucursal(token, id_sucursal)
    Auth->>BD: RPC sp_seleccionar_sucursal(token, id_sucursal)
    BD-->>Auth: Sesión consolidada (empresa, logo, rol, permisos)

    Note over Operador, UI_Branch: PASO 3: Control de Caja Post-Login
    UI_Branch->>Caja: verificarEstadoCaja(token, id_sucursal)
    Caja->>BD: RPC fn_verificar_estado_caja(token, id_sucursal)
    BD-->>Caja: { estado: 'PREVIA_ABIERTA' | 'SIN_CAJA_HOY' | 'OK', ... }
    
    alt Caja abierta de días previos
        UI_Branch-->>Operador: Alerta advertencia y Redirige a /caja/cajas
    else Sin caja abierta hoy
        UI_Branch-->>Operador: Redirige a /caja/apertura (Arqueo obligatorio)
    else Caja abierta hoy
        UI_Branch-->>Operador: Redirige a /dashboard
    end
```

---

## 4. Casuísticas Identificadas y Resolución Técnica

### Casuística 1: Mismo empleado registrado en múltiples empresas
- **Problema:** En grupos corporativos, un mismo administrador o cajero puede tener contrato o acceso en Empresa A y Empresa B con el mismo DNI.
- **Resolución:** La clave única en PostgreSQL se definió compuesta `(id_empresa, numero_documento)`. El procedimiento `sp_login_empleado` recibe explícitamente `p_id_empresa` y evalúa el registro exacto de esa entidad.

### Casuística 2: Ataques de fuerza bruta o error continuado de contraseña
- **Problema:** Riesgo de compromiso de credenciales por intentos continuos.
- **Resolución:** `sp_login_empleado` implementa `intentos_fallidos`. Al alcanzar 3 fallos consecutivos, actualiza `bloqueado_hasta = CURRENT_TIMESTAMP + INTERVAL '15 minutes'`. Si el usuario intenta acceder antes de que expire el plazo, el procedimiento aborta de inmediato con código `'BLOQUEADO_TEMPORALMENTE'` y el tiempo restante en minutos.

### Casuística 3: Sesiones huérfanas (cierre de navegador sin logout)
- **Problema:** El empleado cierra la ventana o el sistema se reinicia, dejando una fila activa en `sesiones`.
- **Resolución:** `sp_login_empleado` detecta sesiones activas previas del empleado, las actualiza a estado `'LIBERADA_POR_NUEVO_LOGIN'` registrando la auditoría correspondiente, y crea una nueva sesión sin trabar al usuario.

### Casuística 4: Empresa inactiva o deshabilitada
- **Problema:** Un usuario intenta ingresar a una empresa suspendida administrativamente.
- **Resolución:** `fn_empresas_login` solo retorna empresas con `activo = true`. Asimismo, `sp_login_empleado` verifica que la empresa esté activa antes de procesar la contraseña.

### Casuística 5: Caja física de jornada anterior olvidada sin cerrar
- **Problema:** El cajero finalizó el día anterior sin realizar el arqueo ni cierre de caja, acumulando saldo físico no conciliado.
- **Resolución:** Al elegir sucursal, `fn_verificar_estado_caja` detecta si existe un registro en `cajas` con `id_sucursal`, `id_empleado`, `fecha_cierre IS NULL` y `fecha_apertura::DATE < CURRENT_DATE`. Si existe, retorna `estado = 'PREVIA_ABIERTA'`. El frontend muestra un aviso preventivo y redirige a `/caja/cajas` para obligar al cuadre.

### Casuística 6: Compatibilidad con esquemas previos de verificación de caja
- **Problema:** En despliegues donde aún no se haya ejecutado el script SQL nuevo de Fase 4, la función `fn_verificar_estado_caja` podría no estar creada en PostgreSQL.
- **Resolución:** `cajaService.verificarEstadoCaja` implementa un fallback seguro: si la RPC `fn_verificar_estado_caja` responde error 404/42883 (no encontrada), invoca automáticamente a la función preexistente `fn_verificar_caja_abierta(p_token)` e interpreta el resultado sin interrumpir la operación del usuario.

---

## 5. Cambios Relevantes por Capa

### Base de Datos (PostgreSQL en Supabase)
1. **DDL de Tablas (`schema_RH.sql` & scripts de fase):**
   - `empresas`: Se agregó la columna `logo_url TEXT`.
   - `empleados`: Se agregaron `intentos_fallidos INT DEFAULT 0` y `bloqueado_hasta TIMESTAMP WITH TIME ZONE`. Se reemplazaron las restricciones únicas simples por compuestas `UNIQUE (id_empresa, numero_documento)` y `UNIQUE (id_empresa, codigo_empleado)`.
   - `sesiones`: Se agregó `id_empresa BIGINT REFERENCES empresas(id)`.
   - `auditoria_sesiones`: Nueva tabla inmutable de auditoría para registrar eventos de login, intentos fallidos, bloqueos y liberaciones.
2. **Procedimientos y Funciones Almacenadas:**
   - `fn_empresas_login()`: Función optimizada de catálogo ligero para el pre-login.
   - `sp_login_empleado(...)`: Manejo de multi-empresa, bloqueo inteligente y auditoría.
   - `fn_sucursales_por_token(...)`: Filtrado estricto de sedes por la empresa del token.
   - `sp_seleccionar_sucursal(...)`: Vinculación de contexto, retorno de logo e iniciales.
   - `fn_verificar_estado_caja(UUID, BIGINT)`: Validación de estado de caja física (previa vs. hoy).

### Capa de Servicios y Estado (Frontend)
- [`src/services/authService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/authService.js): Métodos `getEmpresasActivas()`, `login(idEmpresa, identificador, metodo, password)`.
- [`src/services/cajaService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/cajaService.js): Método `verificarEstadoCaja(token, id_sucursal)` con fallback resiliente.
- [`src/hooks/useSession.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/hooks/useSession.js): Gestión de `logo_url`, `getLastSelectedEmpresa()` y `setLastSelectedEmpresa(...)`.

### Interfaz de Usuario (Vistas)
- [`src/views/pages/login/Login.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/pages/login/Login.jsx):
  - Selector desplegable de empresa con avatar, razón social y badge de RUC.
  - Alerta de validación reactiva si se intenta ingresar sin elegir empresa.
  - Persistencia automática de la estación en `localStorage`.
- [`src/views/pages/login/SelectBranch.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/pages/login/SelectBranch.jsx):
  - Visualización del logotipo e identidad de la empresa activa.
  - Consulta asíncrona de estado de caja post-selección y enrutamiento inteligente según `RN-LOG-10`.

---

## 6. Pruebas Realizadas y Resultados

| Prueba | Script / Comando | Resultado | Notas |
| :--- | :--- | :---: | :--- |
| **Prueba Unitaria de Servicios (Fase 2)** | [`scratch/test_fase2.cjs`](file:///d:/Proys/coreui-admin-template-antigravity/scratch/test_fase2.cjs) | **EXITOSA** | Verificó `getEmpresasActivas`, rechazo de login sin empresa, y comportamiento ante credenciales. |
| **Compilación Frontend (Fase 3)** | `npm run build` | **EXITOSA** | Salida con código 0; bundles Vite generados sin advertencias de sintaxis. |
| **Prueba de Verificación de Caja (Fase 4)** | [`scratch/test_fase4.cjs`](file:///d:/Proys/coreui-admin-template-antigravity/scratch/test_fase4.cjs) | **EXITOSA** | Validó conexión con Supabase, lógica de mapeo y fallback ante RPCs ausentes. |
| **Compilación Frontend Final (Fase 4)** | `npm run build` | **EXITOSA** | Código de salida 0; módulos de `Login.jsx` y `SelectBranch.jsx` empaquetados correctamente. |

---

## 7. Limitaciones y Tareas Pendientes

1. **Ejecución de DDL Fase 4 en Supabase:** El script [`src/database/fase4_control_caja_postlogin.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase4_control_caja_postlogin.sql) contiene la función `fn_verificar_estado_caja`. Debe ser ejecutado en el Editor SQL de Supabase por el administrador de base de datos cuando se desee la diferenciación fina de cajas previas (mientras tanto, el fallback frontend mantiene el sistema 100% operativo).
2. **Selector de Empresa con Búsqueda:** Para empresas con decenas de filiales, se puede incorporar un componente tipo Typeahead o autocomplete en el selector de empresa en una siguiente iteración.
