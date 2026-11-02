# Módulo: Remesas — Recepción y Envío

**Estado:** Operativo  
**Ruta Frontend:** `/remesas/recepcion`  
**Vistas y Componentes:** [`ReceptorRemesas.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/ReceptorRemesas.jsx), [`FormularioNuevaRemesa.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/FormularioNuevaRemesa.jsx), [`TablaRemesasDia.jsx`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/views/remesas/componentes/TablaRemesasDia.jsx)  
**Servicio Principal:** [`src/services/remesasService.js`](file:///d:/Juancho/proy/coreui/coreui-admin-template-antigravity/src/services/remesasService.js)  
**Tablas BD:** `remesas`, `remesas_fracciones`, `vouchers` (en `schema_remesas.sql`)

---

## 1. Propósito y Alcance

Permitir a los operadores en ventanilla registrar el envío de dinero (remesa/giro) solicitado por un cliente remitente hacia un beneficiario en cualquier sucursal destino de la red, recaudando los fondos en efectivo o cuenta y emitiendo el comprobante correspondiente.

---

## 2. Flujo Operativo de Recepción

```mermaid
flowchart TD
    A[Cliente acude a ventanilla en Sucursal Origen] --> B[Operador busca o crea Remitente]
    B --> C[Operador busca o crea Beneficiario]
    C --> D[Selecciona Sucursal Destino]
    D --> E[Define Canal de Entrega: Efectivo / Cuenta / Billetera]
    E --> F[Ingresa Monto, Moneda PEN/USD y Comisión]
    F --> G{¿El cliente solicita pago en partes?}
    G -- Sí --> H[Configura Fracciones de Remesa]
    G -- No --> I[Remesa de pago único]
    H --> J[Confirmación y Recaudación del Efectivo]
    I --> J
    J --> K[Llamada a Supabase: sp_guardar_remesa o sp_registrar_remesa_fraccionada]
    K --> L[Generación e Impresión de Ticket Térmico]
    L --> M[Remesa en estado REGISTRADA disponible para entrega]
```

---

## 3. Características Funcionales

1. **Autodetección de Origen:** La sucursal origen y el empleado recaudador se toman de manera inviolable desde la sesión activa (`useSession`).
2. **Cálculo de Tarifas en Tiempo Real:** Interfaz con cálculo automático de totales (`Total a Pagar = Monto + Comisión + Otros Gastos`).
3. **Soporte Multidivisa:** Permite fijar moneda en Soles o Dólares, ingresando el tipo de cambio pactado cuando aplica conversión.
4. **Fraccionamiento de Envío:** Posibilidad de fraccionar una remesa en múltiples cuotas (`p_fracciones`), facilitando cobros parciales por parte del beneficiario.
5. **Bandeja de Envíos del Día:** Tabla interactiva inferior (`TablaRemesasDia.jsx`) que lista las operaciones efectuadas durante el turno, con opciones para reimprimir ticket, anular remesa o adjuntar voucher.
6. **Gestión In Situ de Cuentas/Billeteras del Beneficiario:** Mediante el modal [`ModalCreacionRapidaClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx) y [`CardGenerico.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/CardGenerico.jsx), el operador puede registrar nuevas cuentas bancarias o billeteras digitales y editar datos básicos filiatorios (`sp_editar_datos_basicos_cliente`) del beneficiario en tiempo real.

---

## 4. Procedimientos Almacenados Involucrados

- `sp_guardar_remesa`: Inserción atómica de la remesa estándar, generación de código correlativo y registro de auditoría.
- `sp_registrar_remesa_fraccionada`: Registra la remesa cabecera y desglosa los montos hijos en `remesas_fracciones`.
- `sp_listar_remesas_dia`: Obtiene las remesas generadas en la sucursal actual para el día en curso.
- `sp_anular_remesa`: Anulación justificada con cambio de estado lógico y trazabilidad.

---

## 5. Reglas de Negocio Clave

- **Código de Remesa:** Cada envío recibe un código único alfanumérico para su cobro.
- **Canal Exclusivo por Remesa:** El beneficiario debe tener definido con precisión cómo cobrará (Efectivo en ventanilla, depósito en cuenta bancaria registrada o abono a billetera digital).

---

## 6. Casuísticas y Correcciones Técnicas

### 6.1 Corrección de Sintaxis BigInt (`p_id_billetera_digital` y `p_id_cuenta_cliente`)
- **Problema Detectado:** Al agregar una nueva billetera o cuenta desde `ModalCreacionRapidaClientes.jsx`, se generaban IDs sintéticos (`'temp-bill-' + Math.random()`), provocando el error `invalid input syntax for type bigint` en `sp_guardar_remesa`.
- **Solución Implementada:**
  1. En `ModalCreacionRapidaClientes.jsx`: se eliminaron los IDs temporales y se implementó el refresco automático inmediato invocando `buscarCliente()` tras guardar, obteniendo los identificadores `bigint` reales autogenerados por PostgreSQL.
  2. En `FormularioNuevaRemesa.jsx`: se eliminó una instancia duplicada de `ModalCreacionRapidaClientes` en el JSX y se forzó la coerción a números enteros positivos antes de armar el payload.
  3. En `remesasService.js`: se incorporó la función utilitaria `parseBigIntOrNull` para blindar `p_id_billetera_digital` y `p_id_cuenta_cliente` tanto en `guardarRemesa` (estándar y fraccionada) como en `actualizarRemesa`.

### 6.2 Modernización con `SelectGenerico` y Logotipos en Modal Rápido
- **Implementación:** Se reemplazaron los selects nativos (`CFormSelect`) en [`ModalCreacionRapidaClientes.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/clientes/componentes/ModalCreacionRapidaClientes.jsx) por [`SelectGenerico`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/SelectGenerico.jsx).
- **Logotipos Dinámicos y Vectoriales:** Mediante [`LogoEntidad`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/LogoEntidad.jsx) y `formatOptionLabel`:
  - **Billeteras:** Muestra `LogoEntidad` (URL remota o vector SVG) + `nombre` de la billetera.
  - **Bancos:** Muestra `LogoEntidad` (URL remota o vector SVG) + `abreviatura` del banco.
- **Portabilidad Modal:** Gracias a `menuPortalTarget={document.body}` en `SelectGenerico`, el desplegable no se recorta con el overflow del modal.


---

## 7. Evaluación del Proceso desde la Perspectiva del Sistema (2026-11-01 19:21:00-05:00)

> **Tipo:** Evaluación de solo lectura del código implementado. No se modificó código ni se ejecutaron pruebas. Los hallazgos son **pendientes de decisión**; ninguna corrección está aprobada todavía.

**Fuentes analizadas:** [`ReceptorRemesas.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/ReceptorRemesas.jsx), [`PanelNuevaRemesa.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/PanelNuevaRemesa.jsx), [`FormularioNuevaRemesa.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/views/remesas/componentes/FormularioNuevaRemesa.jsx), [`ModalImprimirTicket.jsx`](file:///d:/Proys/coreui-admin-template-antigravity/src/components/common/ModalImprimirTicket.jsx), [`remesasService.js`](file:///d:/Proys/coreui-admin-template-antigravity/src/services/remesasService.js), [`crud_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_remesas.sql), [`schema_remesas.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/schema_remesas.sql), [`crud_caja.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_caja.sql), [`crud_autenticacion.sql`](file:///d:/Proys/coreui-admin-template-antigravity/src/database/crud_autenticacion.sql).

### 7.1 Diagrama de Secuencia (flujo real implementado)

```mermaid
sequenceDiagram
    autonumber
    actor OP as Operador
    participant RR as ReceptorRemesas (UI)
    participant FNR as FormularioNuevaRemesa (UI)
    participant SVC as Services (caja, branch, clientes, remesas)
    participant RPC as Supabase RPC (funciones PL/pgSQL)
    participant DB as PostgreSQL (tablas)

    Note over OP,DB: Fase 1 - Carga de la vista y control de caja
    OP->>RR: Abre /remesas/recepcion
    RR->>RR: useSession() obtiene token, rol, id_sucursal
    alt ADMIN con sucursal 0
        RR-->>OP: ModalAdvertenciaSucursal (debe elegir sucursal)
    else Sucursal valida
        RR->>SVC: cajaService.verificarEstadoCaja(token, id_sucursal)
        SVC->>RPC: fn_verificar_estado_caja
        RPC->>DB: SELECT cajas (sucursal, fecha_apertura = CURRENT_DATE)
        DB-->>RPC: estado
        RPC-->>RR: ABIERTA_HOY / CERRADA_HOY / SIN_CAJA_HOY / PENDIENTE_CIERRE
        alt Estado distinto de ABIERTA_HOY o fecha distinta de hoy
            RR-->>OP: CAlert + modo solo lectura (boton Nuevo Giro deshabilitado)
        end
    end
    RR->>SVC: TablaRemesasDia -> listarRemesasDelDia / filtros
    SVC->>RPC: sp_listar_remesas_dia
    RPC->>DB: SELECT remesas JOIN clientes, sucursales, vouchers, fracciones, comprobantes
    RPC-->>RR: Bandeja de giros del dia

    Note over OP,DB: Fase 2 - Captura de datos del giro
    OP->>RR: Clic en Nuevo Giro
    RR->>FNR: Monta PanelNuevaRemesa (COffcanvas)
    FNR->>SVC: branchService.listarSucursalesActivas(token, origen)
    SVC->>RPC: fn_listar_sucursales_activas
    RPC-->>FNR: Sucursales destino
    OP->>FNR: Busca Beneficiario y Remitente (DNI o nombres)
    FNR->>SVC: buscarCliente / buscarPorNombre
    SVC->>RPC: sp_buscar_cliente / sp_buscar_clientes_por_nombre
    RPC->>DB: SELECT clientes, cuentas_cliente, billeteras_digitales
    RPC-->>FNR: Cliente con cuentas y billeteras
    opt Cliente nuevo o alta de cuenta/billetera
        FNR->>SVC: fn_crear_cliente_rapido / sp_editar_datos_basicos_cliente
        SVC->>RPC: INSERT o UPDATE cliente
        FNR->>SVC: buscarCliente (refresco para obtener IDs bigint reales)
    end
    OP->>FNR: Canal de cobro, sucursal destino, monto, comision, otros gastos, moneda pago, T.C.
    FNR->>FNR: Mascara de centavos (parseInt / 100 .toFixed(2)) y calculo de comision por %

    Note over OP,DB: Fase 3 - Validacion en cliente y confirmacion
    OP->>FNR: Submit (handleGuardarRemesa)
    FNR->>FNR: Valida remitente y beneficiario, metodo de cobro, monto mayor a 0, comision, T.C., destino distinto de origen, cuenta o billetera
    alt Validacion falla
        FNR-->>OP: CAlert danger
    else Validacion OK
        FNR-->>OP: Modal Resumen (Total = Monto + Comision + Otros)
        OP->>FNR: Confirmar
        alt Monto mayor a 2000
            FNR->>FNR: initFracciones (partes de max 2000, max 10)
            FNR-->>OP: Modal Fraccionamiento obligatorio
            OP->>FNR: Confirmar fracciones
        else Monto hasta 2000
            FNR-->>OP: Modal Fraccionar o Guardar completa
        end
    end

    Note over OP,DB: Fase 4 - Persistencia transaccional
    FNR->>SVC: remesasService.guardarRemesa(token, payload, fracciones)
    alt Con fracciones
        SVC->>RPC: sp_registrar_remesa_fraccionada(p_token, ..., p_fracciones)
    else Sin fracciones
        SVC->>RPC: sp_guardar_remesa(p_token, ...)
    end
    RPC->>DB: fn_validar_token -> sesiones (activa)
    RPC->>DB: SELECT empleados -> id_empresa
    RPC->>DB: EXISTS cajas ABIERTA hoy (empresa + sucursal origen)
    alt Sin caja abierta o caja cerrada
        RPC-->>FNR: RAISE EXCEPTION
        FNR-->>OP: CAlert error
    else Cliente BLOQUEADO en empresa_cliente
        RPC-->>FNR: RAISE EXCEPTION
        FNR-->>OP: CAlert error
    else OK
        RPC->>DB: INSERT remesas (estado REGISTRADA)
        DB->>DB: trigger trg_set_codigo_remesa (codigo MD5 8 chars)
        opt Ruta fraccionada
            loop Por cada fraccion
                RPC->>DB: INSERT remesas_fracciones (PENDIENTE, monto hasta 2000)
            end
        end
        RPC-->>SVC: JSON id_remesa, codigo_remesa
        SVC-->>FNR: respuesta
        FNR->>RR: onGuardadoExitoso(idRemesa)
        RR->>RR: refreshKey + 1, cierra panel
    end

    Note over OP,DB: Fase 5 - Comprobante de recepcion
    RR->>RR: Abre ModalImprimirTicket (tipo recepcion)
    RR->>SVC: obtenerDatosTicketRemesa + getTicketConfig
    SVC->>RPC: sp_obtener_datos_ticket_remesa / config ticket
    RPC-->>RR: Datos del ticket
    RR-->>OP: Vista previa e impresion termica
    RR->>SVC: Recarga bandeja (sp_listar_remesas_dia)
```

### 7.2 Fortalezas Identificadas

| # | Aspecto | Evidencia |
|---|---------|-----------|
| F1 | Validación de sesión en servidor vía token (`fn_validar_token`) en ambas RPC. | `crud_remesas.sql` (`sp_guardar_remesa`, `sp_registrar_remesa_fraccionada`) |
| F2 | Bloqueo de operación sin caja abierta hoy, en UI **y** en BD (RN-CAJA-13). | `ReceptorRemesas.jsx` (`modoSoloLectura`) / `sp_guardar_remesa` |
| F3 | Bloqueo de clientes `BLOQUEADO` por empresa (RN-NAT-02). | `sp_guardar_remesa` / `sp_registrar_remesa_fraccionada` |
| F4 | Inserción atómica de cabecera + fracciones (una función PL/pgSQL = una transacción). | `sp_registrar_remesa_fraccionada` |
| F5 | Tipos `numeric(12,2)` y CHECKs (`monto > 0`, `comision >= 0`, fracción ≤ 2000, `numero_parte` ≤ 10). | `schema_remesas.sql` (tablas `remesas`, `remesas_fracciones`) |
| F6 | Mensajes con `CAlert`/`CModal`, sin diálogos nativos. Doble envío mitigado con el estado `cargando`. | `FormularioNuevaRemesa.jsx` |
| F7 | `id_empresa` y `creado_por` se toman del token, no del cliente. | `sp_guardar_remesa` |

### 7.3 Hallazgos (pendientes de decisión)

#### Prioridad Alta

- **H1. La remesa no queda vinculada a una caja concreta (no existe `id_caja` en `remesas`).** `sp_guardar_remesa` solo verifica que exista *alguna* caja ABIERTA hoy en la sucursal origen, pero `sp_obtener_remesas_recibidas_caja` asocia las remesas a la caja por `creado_por = id_empleado de la caja` + sucursal + fecha. Si un empleado distinto al que abrió la caja registra un giro, el efectivo recaudado no aparece en ninguna caja (riesgo de descuadre). Esto incumple la trazabilidad "usuario, caja, timestamp".
- **H2. Validaciones de negocio solo en el frontend.** El backend no valida:
  - que `p_id_sucursal_origen` coincida con la sucursal de la sesión (`fn_validar_token` la devuelve, pero no se usa). Esto contradice la sección 3, punto 1, de este documento ("origen tomado de forma inviolable desde la sesión");
  - que la sucursal destino pertenezca a la misma empresa y sea distinta del origen;
  - que remitente ≠ beneficiario y que ambos estén vinculados a la empresa;
  - que `id_cuenta_cliente` / `id_billetera_digital` pertenezcan al beneficiario y sean coherentes con `modo_entrega`.
- **H3. Regla de S/ 2000 / fraccionamiento no aplicada en servidor.** `sp_guardar_remesa` acepta montos > 2000 sin fracciones (solo la UI lo impide). `sp_registrar_remesa_fraccionada` no valida que la suma de fracciones sea igual a `p_monto`, ni que `numero_parte` sea único/consecutivo.
- **H4. Bypass sin token en `remesasService.guardarRemesa`.** Si no hay token, hace un `insert` directo en la tabla `remesas` (sin validación de caja, empresa ni `creado_por`). La exposición real depende de las políticas RLS de la tabla (**no verificado**).

#### Prioridad Media

- **M1. Inconsistencia de fracciones:** la ruta estándar (`sp_guardar_remesa`) no crea filas en `remesas_fracciones`, mientras que la fraccionada con array vacío sí crea una parte única. Hay que confirmar que el módulo de Entrega maneja ambos modelos.
- **M2. Multi-divisa incompleta:** el frontend nunca envía `moneda` (queda `PEN` por defecto) y permite `moneda_pago = USD` con `tipo_cambio = 0` (solo valida `>= 0`; el backend no valida).
- **M3. Aritmética flotante en fracciones:** `initFracciones` / `handleFraccionChange` acumulan sumas y restas en punto flotante sin redondear cada paso. Combinado con H3, puede generar diferencias de céntimos.
- **M4. Zona horaria (por verificar):** la UI usa `getFechaActualLima()`; la BD usa `CURRENT_DATE` / `now()` con `timestamp` sin zona. Si la BD está en UTC, entre las 19:00 y las 24:00 (hora de Lima) la validación de caja y la bandeja del día pueden no coincidir. Verificar con `SHOW timezone;`.
- **M5. Generación de `codigo_remesa`:** el `EXCEPTION WHEN unique_violation` del trigger `fn_set_codigo_remesa` nunca se dispara (la unicidad se evalúa después del trigger BEFORE). No hay reintento real: una colisión haría fallar el INSERT (probabilidad baja, 8 caracteres hex).
- **M6. Auditoría:** no existe un registro de auditoría explícito (sesión, caja, terminal) al crear la remesa; solo `creado_por` y `fecha_creacion`.
- **M7. Sin idempotencia:** si la red cae después del commit y el operador reintenta, el giro puede duplicarse.

#### Prioridad Baja

- **L1.** El `CAlert` de éxito del formulario no llega a verse, porque el panel se desmonta al guardar. Solo se muestra el modal del ticket.
- **L2.** Si `verificarEstadoCaja` falla, solo se registra `console.error`. La UI queda en solo lectura sin explicar el motivo al operador.
- **L3.** En el modal de fraccionamiento, el botón "Cancelar (Guardar sin fraccionar)" confunde cuando el monto supera 2000 (siempre bloquea).
- **L4.** Se usa `isValidSalario` para validar montos de remesa (el nombre no corresponde al uso).
- **L5.** Discrepancias de esta documentación: varios enlaces de la cabecera apuntan a `d:/Juancho/...` y la sección 4 describe `sp_listar_remesas_dia` como "por sucursal actual", cuando la función se filtra a partir del token.

### 7.4 Resumen y Acuerdos de Negocio (2026-11-01 23:35:00-05:00)

| Severidad | Cantidad | Hallazgos |
|-----------|----------|-----------|
| Alta | 4 | H1, H2, H3, H4 |
| Media | 7 | M1 – M7 |
| Baja | 5 | L1 – L5 |

- **Resolución de Regla para H1:**
  - Existe **una sola caja abierta por sucursal** para cada jornada.
  - El cajero, administrador y supervisor pueden registrar remesas en ventanilla (estos últimos por emergencia o apoyo operativo), y los fondos recaudados entran a dicha **caja abierta de la sucursal**.
- **Plan de Acción Aprobado para Próxima Sesión:**
  1. Agregar `id_caja BIGINT REFERENCES cajas(id_caja)` e índice en tabla `remesas`.
  2. Modificar `sp_guardar_remesa` y `sp_registrar_remesa_fraccionada` en `crud_remesas.sql` para asociar el `id_caja` de la sucursal activa al insertar.
  3. Ajustar `sp_obtener_remesas_recibidas_caja` y `sp_obtener_resumen_caja_activa` en `crud_caja.sql` para enlazar directamente por `r.id_caja = v_caja.id_caja`.
  4. Ejecutar el script SQL en Supabase y verificar en interfaz.
