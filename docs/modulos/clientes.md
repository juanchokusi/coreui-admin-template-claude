# Módulo: Gestión de Clientes (Remitentes y Beneficiarios)

**Estado:** Operativo (Multi-Empresa con Admisión Local RN-NAT-02)  
**Ruta Frontend:** `/clientes/gestion`  
**Vistas y Componentes:** [`AdminClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/AdminClientes.jsx), [`SidebarCliente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/SidebarCliente.jsx), [`ModalCreacionRapidaClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx), [`BuscadorCliente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/BuscadorCliente.jsx)  
**Servicio Principal:** [`clientesService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/clientesService.js)  
**Tablas BD:** `clientes`, `cuentas_cliente`, `billeteras_digitales`, `empresa_cliente`  
**Script de Migración Fase 2:** [`fase2_clientes_maestros_admision.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/fase2_clientes_maestros_admision.sql)  

---

## 1. Propósito y Alcance

Administración del padrón de clientes externos (personas naturales y jurídicas que actúan como remitentes o beneficiarios de remesas y operaciones de ventanilla), bajo la arquitectura de **Aislamiento por Naturaleza**:
1. **Padrón Centralizado y Colaborativo:** Los registros filiatorios civiles (`clientes`) y sus canales de pago (`cuentas_cliente`, `billeteras_digitales`) son universales a nivel plataforma. Cualquier actualización de contacto (teléfono, correo, dirección) actualiza la ficha maestra compartida, beneficiando a todas las empresas con la información más reciente.
2. **Admisión y Bloqueo Local por Empresa:** El estado operativo (`ACTIVO`, `OBSERVADO`, `BLOQUEADO`) es estrictamente local e independiente para cada empresa (`empresa_cliente`). Si una empresa bloquea a un cliente por disputas o alertas internas, este bloqueo no afecta a las demás empresas del sistema.

---

## 2. Funcionalidades Implementadas

### 2.1. Padrón Centralizado y Búsqueda en Tiempo Real
- Búsqueda por documento (DNI, CE, RUC, Pasaporte), por teléfono (billetera), por número de cuenta o por nombres y apellidos.
- Resolución contextual del estado de admisión en la empresa que ejecuta la búsqueda (`COALESCE(ec.estado, 'ACTIVO')`).
- Autocompletado de datos en formularios transaccionales de remesas.

### 2.2. Control de Admisión / Lista Negra Local (`empresa_cliente`)
- **Acción en Tabla de Clientes:** En [`AdminClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/AdminClientes.jsx), el botón de acción de seguridad (`cilBan`) abre una ventana modal de control de admisión.
- **Estados disponibles:**
  - `ACTIVO`: Cliente plenamente habilitado para transaccionar en ventanilla.
  - `OBSERVADO`: Permite operar pero muestra advertencia en pantalla para que el operador verifique documentación u origen de fondos.
  - `BLOQUEADO`: Prohibición total de operaciones para este cliente en la empresa activa.
- **Registro de Observaciones y Auditoría:** Permite asentar el motivo del bloqueo u observación, guardando trazabilidad de qué empleado lo aplicó (`updated_by`) y timestamp (`updated_at`).

### 2.3. Protección Preventiva en Ventanilla y Remesas
- **Buscador de Clientes ([`BuscadorCliente.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/BuscadorCliente.jsx)):**
  - Si el cliente está `BLOQUEADO`: se muestra una alerta en rojo impidiendo su selección para remesas.
  - Si el cliente está `OBSERVADO`: se muestra una advertencia en amarillo con el motivo registrado.
- **Validación en Base de Datos ([`sp_guardar_remesa`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_remesas.sql)):**
  - Si el remitente o el beneficiario está `BLOQUEADO` en la empresa del operador, la base de datos aborta con excepción inmediata: `"Operación rechazada: El cliente con documento [DNI] se encuentra BLOQUEADO para operar en esta empresa."`.

### 2.4. Modal de Creación Rápida
- Diseñado para ventanilla con alta afluencia: permite crear al remitente o beneficiario en un solo paso sin abandonar el formulario de remesa.
- Validaciones en tiempo real con expresiones regulares ([`validaciones.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/utils/validaciones.js)):
  - DNI, CE, RUC y Pasaporte.
  - Formato de teléfono celular (9 dígitos).
  - Cuentas bancarias y números de billetera digital vinculados en el mismo acto.

### 2.5. Panel Lateral Completo (`SidebarCliente.jsx`)
- Desplegable tipo `COffcanvas` para edición de datos filiatorios y canales:
  - Persona Natural o Jurídica.
  - Gestión dinámica de lista de cuentas bancarias (Banco, número de cuenta).
  - Gestión dinámica de billeteras digitales (Yape, Plin, SIP).

---

## 3. Modelo de Datos y Procedimientos Almacenados en PostgreSQL

### 3.1. Tabla `empresa_cliente`
```sql
CREATE TABLE IF NOT EXISTS empresa_cliente (
    id_empresa_cliente bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_empresa         bigint NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    id_cliente         bigint NOT NULL REFERENCES clientes(id_cliente) ON DELETE CASCADE,
    estado             varchar(20) NOT NULL DEFAULT 'ACTIVO', -- 'ACTIVO' | 'BLOQUEADO' | 'OBSERVADO'
    observaciones      text,
    updated_by         bigint REFERENCES empleados(id_empleado),
    created_at         timestamp NOT NULL DEFAULT now(),
    updated_at         timestamp NOT NULL DEFAULT now(),
    CONSTRAINT uq_empresa_cliente UNIQUE (id_empresa, id_cliente),
    CONSTRAINT chk_empresa_cliente_estado CHECK (estado IN ('ACTIVO', 'BLOQUEADO', 'OBSERVADO'))
);
```

### 3.2. Procedimientos Almacenados
- `sp_cambiar_estado_cliente_empresa(p_token, p_id_cliente, p_estado, p_observaciones)`: Modifica el estado de admisión local para la empresa asociada a la sesión del empleado.
- `sp_buscar_cliente(p_termino, p_tipo_busqueda, p_token)`: Búsqueda rápida por documento/teléfono/cuenta, devolviendo `estado_empresa` y `observaciones_empresa`.
- `sp_buscar_clientes_por_nombre(p_nombres, p_apellidos, p_token)`: Búsqueda fonética / coincidencia de nombres con resolución de estado local.
- `sp_buscar_cliente_completo(p_termino, p_tipo_busqueda, p_nombres, p_apellidos, p_token)`: Búsqueda avanzada completa para el panel de administración.
- `sp_listar_clientes(p_token)`: Listado de los últimos 100 clientes registrados con su estado en la empresa del usuario.
- `sp_guardar_cliente_completo(...)`: Inserción o actualización atómica unificada de cabecera de cliente (datos básicos filiatorios), registrando nuevas cuentas y billeteras de manera no destructiva (NO DELETE de preexistentes) en una sola transacción.
- `sp_editar_datos_basicos_cliente(p_token, p_id_cliente, p_digito_verificador, p_nombres, p_apellidos, p_razon_social)`: Procedimiento específico para actualizar los datos filiatorios (dígito, nombres, apellidos o razón social) conservando la inmutabilidad del tipo y número de documento con trazabilidad `updated_by` y `updated_at`.
- `fn_crear_cliente_rapido(...)`: Alta rápida en ventanilla.

---

## 4. Reglas de Negocio Específicas

1. **RN-NAT-02 (Padrón Centralizado Colaborativo):** No existe columna `id_empresa` en `clientes`, `cuentas_cliente` o `billeteras_digitales`. Los datos de contacto son compartidos entre todas las empresas.
2. **Aislamiento de Admisión:** El bloqueo u observación de un cliente en la Empresa A jamás inhabilita al cliente en la Empresa B.
3. **Default Activo:** Todo cliente registrado en la base de datos se presume `ACTIVO` en todas las empresas, salvo que exista un registro explícito en `empresa_cliente` que indique lo contrario.
4. **Inmutabilidad y Auditoría:** Todo cambio de estado en `empresa_cliente` conserva el usuario que lo autorizó y la marca temporal.
