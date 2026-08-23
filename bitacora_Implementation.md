# Bitácora de Planes de Implementación (bitacora_Implementation.md)

Este archivo registra cronológicamente los planes de implementación de cada funcionalidad añadida al proyecto.

---

## 1. Plan de Implementación: Configuración de Tiempo de Inactividad (ADMIN)

El objetivo es añadir una opción de "Configuración" en la barra lateral (Sidebar) visible únicamente para los usuarios con rol `ADMIN`. Al pulsar esta opción, se abrirá una ventana modal que permitirá modificar el tiempo de inactividad de la aplicación. Estos cambios deben aplicarse inmediatamente en la lógica de expiración de sesión.

### Conceptos de React a aprender/aplicar:
- **Renderizado condicional:** Mostrar el botón de Configuración solo si el rol del usuario es `ADMIN`.
- **Estado compartido / Eventos personalizados:** Comunicar el cambio del tiempo de inactividad al componente `InactivityTimeout` para que reinicie su timer con el nuevo valor inmediatamente.
- **Componentes modales de CoreUI:** Uso de `CModal` y componentes relacionados para crear la interfaz de configuración de forma limpia y moderna.

### Cambios Propuestos

#### Componente InactivityTimeout
- **Archivo:** `src/components/InactivityTimeout.jsx`
- **Modificación:** Leer el valor inicial del tiempo de inactividad desde `localStorage` (valor por defecto de 10 minutos). Escuchar un evento personalizado (`inactivity-timeout-changed`) para actualizar el estado local y reiniciar el temporizador inmediatamente sin recargar.

#### Componente AppSidebar
- **Archivo:** `src/components/AppSidebar.jsx`
- **Modificación:** Importar y usar `rol` de `useSession()`. Inyectar dinámicamente el ítem al final de la barra lateral controlado por renderizado condicional (`rol === 'ADMIN'`). Implementar la lógica del modal (`modalVisible`, `setModalVisible`) y renderizar el componente `CModal` de CoreUI directamente dentro de `AppSidebar`.

---

## 2. Plan de Implementación: Obtener Sidebar desde la Base de Datos

El objetivo es reemplazar la barra de navegación lateral estática (definida en `_nav.jsx`) por una estructura dinámica cuyas opciones y permisos se carguen directamente de la base de datos (Supabase) basándose en el token de sesión del usuario.

### Conceptos de React a aprender/aplicar:
- **Consumo de servicios asíncronos y efectos (`useEffect`):** Solicitar datos de menú tras montar el componente de forma segura una vez que esté presente el token.
- **Mapeo dinámico de datos (`Array.prototype.map`):** Iterar sobre colecciones de la base de datos y transformarlas en componentes JSX reactivos de CoreUI.
- **Manejo de estados de carga (`loading`):** Implementar transiciones fluidas de UI mientras la base de datos responde.

### Cambios Realizados

#### Servicio de Autenticación
- **Archivo:** [authService.js](file:///d:/Proys/coreui-admin-template-antigravity/src/services/authService.js)
- **Modificación:** Se añadió la función RPC `getMenuPorToken` para comunicarse con la función Postgres `fn_menu_por_token` de Supabase.

#### Componente AppSidebar
- **Archivo:** [AppSidebar.jsx](file:///d:/Proys/coreui-admin-template-antigravity/src/components/AppSidebar.jsx)
- **Modificación:** Se agregaron estados para almacenar el menú dinámico y su estado de carga. Se cargan los items asíncronamente en un `useEffect`. Mapea las opciones obtenidas de la base de datos a componentes `CNavItem` de CoreUI y asocia los nombres de iconos de la BD a iconos reales de CoreUI (`iconMap`). Se inyecta la opción especial "Configuración" sólo para administradores.

---

## 3. Plan de Implementación: Formato Personalizado de Submenús

El objetivo es personalizar visualmente los ítems anidados del sidebar (submenús) para establecer una clara jerarquía visual frente a las cabeceras del menú principal.

### Conceptos de React/CSS a aprender/aplicar:
- **Jerarquía tipográfica y de espacios**: Uso de `padding` y `font-size` para agrupar elementos a nivel cognitivo en interfaces de usuario.
- **Transiciones e interactividad (Micro-interacciones)**: Aplicar suavizado en las animaciones `:hover` mediante propiedades CSS (`transition` y `transform`/`padding`).

### Cambios Realizados

#### Estilos Globales
- **Archivo:** [style.scss](file:///d:/Proys/coreui-admin-template-antigravity/src/scss/style.scss)
- **Modificación:** Se agregaron reglas específicas para `.sidebar .nav-group-items .nav-link`. Se redujo la tipografía a `0.85rem`, se aumentó la indentación por defecto a `4.25rem` para denotar claramente la anidación y se configuró una micro-animación al hacer hover para incrementar el padding a `4.45rem` e iluminar ligeramente el fondo.

---

## 4. Implementación: Refactorización del Modelo de Remesas para Supabase

Refactorización completa de [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql) para alinearlo con la arquitectura Supabase de `schema_RH.sql`.

### Cambios Realizados

#### Archivo Modificado
- **Archivo:** [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)
- **Cambios:**
  1. Migración de todas las PKs/FKs de `INTEGER`/`BIGINT` a `UUID DEFAULT gen_random_uuid()`.
  2. Eliminación de ENUMs `estado_activo_inactivo` y `estado_activa_inactiva`, reemplazados por `BOOLEAN activo DEFAULT TRUE`.
  3. Campos de auditoría estandarizados: `created_at` / `updated_at` en todas las tablas.
  4. Tablas refactorizadas: `empresas`, `sucursales`, `usuarios`, `clientes`, `cuentas_bancarias`, `billeteras_digitales`, `tarifas_comision`, `remesas`.
  5. Constraint `CHECK chk_remesa_destino_coherente` para coherencia entre `modo_entrega` y columnas de destino.
  6. Documentación de la regla "solo cobra el beneficiario" con consulta SQL de validación en Sucursal B.

---

## 5. Implementación: Control de Cajas, Cuentas Empresa y Operaciones de Agente

Extensión del modelo para soportar gestión diaria de caja, cuentas corporativas y operaciones de agente multibanco.

### Cambios Realizados

#### Archivo Modificado
- **Archivo:** [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)
- **Tablas Creadas:**
  1. `cuentas_empresa` — Cuentas bancarias de la empresa en distintos bancos (UUID, tipo, banco, número, CCI).
  2. `sucursal_cuentas` — Tabla intermedia que asigna cuentas de la empresa a sucursales específicas.
  3. `cajas` — Apertura/cierre con `saldo_apertura_efectivo`, `saldo_apertura_cuentas`, `saldo_cierre_*`, `diferencia_*`, estado `ABIERTA`/`CERRADA`.
  4. `movimientos_caja` — Registro de ingresos/egresos operativos (tipo `INGRESO`/`EGRESO`, concepto, monto, referencia).
  5. `operaciones_agente` — Depósitos/retiros multibanco (tipo `DEPOSITO`/`RETIRO`, medio `EFECTIVO`/`CUENTA_BANCARIA`, comisión).
- **Modificaciones a tabla existente:**
  - `remesas`: Agregadas columnas `id_caja_registro` e `id_caja_pago` como FK opcionales a `cajas`.

---

## 6. Implementación: Agencia Multibancaria y Control Detallado de Saldos por Cuenta

Soporte para cajeros express de múltiples bancos y control individual de saldos por cuenta/corresponsal.

### Cambios Realizados

#### Archivo Modificado
- **Archivo:** [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)
- **Tabla Creada:**
  1. `cajas_saldos_cuenta` — Desglose individual de `saldo_apertura`, `saldo_cierre` y `diferencia` por cada `id_cuenta_empresa` vinculada a un turno de caja. Constraint `UNIQUE (id_caja, id_cuenta_empresa)`.
- **Corrección de FK:**
  - `id_cuenta_bancaria_destino` en `remesas` actualizada para apuntar a `cuentas_clientes(id_cuenta_cliente)`.

---

## 7. Implementación: Módulo de Facturación de Servicios de Remesas

Emisión de comprobantes de pago (facturas, boletas, notas de crédito) por servicios prestados, alineado con normativa SUNAT.

### Cambios Realizados

#### Archivo Modificado
- **Archivo:** [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql)
- **ENUMs Creados:**
  - `tipo_comprobante` (`FACTURA`, `BOLETA`, `NOTA_CREDITO`)
  - `estado_comprobante` (`EMITIDO`, `ANULADO`)
- **Tablas Creadas:**
  1. `series_comprobantes` — Series por sucursal y tipo (ej. `F001`, `B001`, `NC01`) con `ultimo_numero` como correlativo. Constraint `UNIQUE (id_sucursal, tipo, serie)`.
  2. `comprobantes` — Cabecera con snapshot fiscal del cliente (`cliente_tipo_doc`, `cliente_num_doc`, `cliente_nombre`, `cliente_direccion`), montos (`subtotal`, `igv` 18%, `total`), referencia a comprobante original para NC (`id_comprobante_ref`). Constraint `CHECK` para NC con referencia obligatoria.
  3. `comprobante_detalle` — Líneas de detalle con trazabilidad a `remesas` y `operaciones_agente` (`id_remesa`, `id_operacion`), campos `descripcion`, `cantidad`, `precio_unitario`, `subtotal`.
- **Regla de negocio documentada:** Emisión automática según tipo de documento del cliente (RUC → Factura, DNI/CE/Pasaporte → Boleta).

