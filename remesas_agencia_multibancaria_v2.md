# SPEC — Sistema de Remesas y Agencia Multibancaria

**Versión:** 1.0
**Fecha:** 2026-08-23
**Base de datos objetivo:** PostgreSQL / Supabase
**Estado:** Consolidado a partir de notas de requerimientos (espec1.txt)

> Nota: este documento consolida y ordena los requerimientos dispersos capturados en distintas
> iteraciones de análisis. Los archivos `guia_agente.md`, `schema_remesas.sql`, `schema_giros.sql`
> y `schema_RH.sql` referenciados en las notas originales no forman parte de este repositorio de
> trabajo; el modelo de datos aquí descrito se define desde cero, en forma simple, para servir
> como base de esos scripts SQL.

---

## 1. Objetivo

Definir los requerimientos funcionales, reglas de negocio y modelo de datos conceptual de una
plataforma que integra dos líneas de negocio operadas por la misma empresa:

1. **Remesas / Giros** — envío de dinero de una sucursal origen (A) a una sucursal destino (B),
   con entrega al beneficiario mediante cuenta bancaria o billetera digital.
2. **Agencia Multibancaria** — operación de cajeros corresponsales (agentes) de distintos bancos
   (BCP, BBVA, Caja Municipal, entre otros) dentro de las mismas sucursales.

Ambas líneas comparten infraestructura operativa: sucursales, empleados, cajas diarias y cuentas
bancarias de la empresa.

## 2. Alcance

Incluye:

- Registro y trazabilidad de remesas entre sucursales.
- Gestión de beneficiarios y sus canales de cobro (cuenta bancaria, billetera digital).
- Apertura, movimientos y cierre de caja por empleado/sucursal.
- Cuentas bancarias de la empresa (multi-banco) y sus movimientos, con saldo inicial/actual/final
- Agentes bancarios (cajeros corresponsales) por sucursal, con saldo inicial/actual/final.
- Facturación de los servicios prestados (factura, boleta, recibo).

No incluye (fuera de alcance de este documento): integración técnica con pasarelas de pago o
APIs bancarias específicas, cálculo de tipo de cambio en tiempo real, y módulo de RRHH completo
(planillas, asistencia) — se asume una tabla mínima de `empleado`/`sucursal` como referencia.

## 3. Glosario

| Término              | Significado                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Remesa - Giro        | Envío de dinero de un remitente (cliente) a un beneficiario, entre dos sucursales.                                                 |
| Sucursal origen (A)  | Sucursal donde se recepciona el dinero del remitente.                                                                              |
| Sucursal destino (B) | Sucursal (o canal) donde el beneficiario cobra la remesa.                                                                          |
| Beneficiario         | Persona que recibe la remesa. No es necesariamente cliente registrado con cuenta propia en el sistema, solo se identifica y cobra. |
| Billetera digital    | Yape, Plin, SIP u otra billetera asociada a un número de teléfono.                                                                 |
| Caja                 | Fondo de efectivo y saldo en cuenta que un empleado abre al inicio del turno y cierra al final del día.                            |
| Agente bancario      | Punto de atención tipo "cajero corresponsal" de un banco (BCP, BBVA, Caja Municipal, etc.) operado dentro de una sucursal.         |
| Comprobante          | Documento de cobro emitido por la empresa: factura, boleta o recibo.                                                               |

## 4. Actores

- **Cliente / Remitente**: persona que entrega el dinero en la sucursal A.
- **Cliente / Beneficiario**: persona que cobra el dinero en la sucursal B (cuenta o billetera).
- **Empleado / Cajero**: atiende remesas, opera su caja diaria y/o el agente bancario.
- **Supervisor de sucursal**: controla cierres de caja y saldos.
- **Administrador**: gestiona catálogos (bancos, sucursales, tarifas, comprobantes).

---

## 5. Módulo 1 — Remesas

### 5.1 Reglas de negocio

- RN-01: Toda remesa tiene una **sucursal origen** (donde se recibe el dinero del remitente) y una
  **sucursal destino** (a la que queda asociado el pago al beneficiario).
- RN-02: El remitente debe ser un cliente registrado (identificado con documento). El beneficiario
  únicamente recibe: no requiere cuenta de cliente completa, solo sus datos de identificación y su
  canal de cobro.
- RN-03: El canal de cobro del beneficiario es uno de dos tipos, exclusivo por remesa:
  - **Cuenta bancaria** del beneficiario (banco + número de cuenta).
  - **Billetera digital** del beneficiario (Yape, Plin, SIP), asociada a un número de teléfono.
- RN-04: Una misma persona (cliente o beneficiario) puede tener **varias billeteras digitales**,
  cada una asociada a un número de teléfono y a un proveedor (Yape/Plin/SIP).
  - un cliente puede tener varias cuentas y en diferentes bancos.
- RN-05: Toda remesa pasa por estados: `registrada` → `en_transito` → `pagada` (o `anulada`).
- RN-06: El pago de una remesa (entrega al beneficiario) debe quedar vinculado al empleado y caja
  que efectuaron el desembolso, cuando el pago es en efectivo desde la sucursal destino.

### 5.2 Requerimientos funcionales

| ID    | Requerimiento                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-01 | El sistema debe permitir registrar una remesa indicando cliente remitente, sucursal origen, sucursal destino, beneficiario, monto, moneda y canal de cobro. |
| RF-02 | El sistema debe permitir registrar beneficiarios con datos mínimos (nombres, documento, teléfono, nro de cuenta).                                           |
| RF-03 | El sistema debe permitir asociar una o más billeteras digitales a un cliente o beneficiario.                                                                |
| RF-04 | El sistema debe permitir asociar una o cuentas digitales a un cliente o beneficiario.                                                                       |
| RF-05 | El sistema debe permitir registrar el pago/entrega de la remesa, actualizando su estado a `pagada`.                                                         |
| RF-06 | El sistema debe permitir consultar el historial de remesas por sucursal, cliente o beneficiario.                                                            |

---

## 6. Módulo 2 — Caja Diaria

### 6.1 Reglas de negocio

- RN-07: Cada empleado abre **una caja por turno/día**, asociada a una sucursal, con un monto
  inicial en **efectivo** y un monto inicial en **cuenta**.
- RN-08: Durante el día el empleado registra todos los **ingresos y egresos** (refrigerio,
  alquileres, transporte, limpieza, depósitos y retiros del agente bancario en efectivo o cuenta,
  etc.), cada uno con su categoría, medio (efectivo/cuenta) y monto.
- RN-09: Al finalizar el día el empleado **cierra la caja**, quedando registrados los montos
  finales (efectivo y cuenta) y la diferencia (cuadre) respecto de lo esperado.
- RN-10: Una caja cerrada no admite nuevos movimientos.

### 6.2 Requerimientos funcionales

| ID    | Requerimiento                                                                                                    |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| RF-06 | El sistema debe permitir la apertura de caja por empleado y sucursal, con saldo inicial en efectivo y en cuenta. |
| RF-07 | El sistema debe permitir registrar movimientos de caja (ingreso/egreso) categorizados, en efectivo o cuenta.     |
| RF-08 | El sistema debe permitir el cierre de caja, calculando saldo final y diferencia de cuadre.                       |
| RF-09 | El sistema debe impedir movimientos sobre una caja ya cerrada.                                                   |

---

## 7. Módulo 3 — Cuentas Bancarias de la Empresa --> Asociados

### 7.1 Reglas de negocio

- RN-15: Cada cuenta_empresa puede ser operado un **asociado** (Empleado al se le asigna una cuenta de empresa)
- RN-16: Cada cuenta_empresa tiene un **saldo inicial** (al aperturar el turno) y un
  **saldo final/actual**, que se actualiza con cada transacción (depósito, retiro, traslados o trasnsferencia a otras cuentas_empresa).
- RN-17: El sistema debe controlar el saldo disponible en cada cuenta_empresa en todo momento.

### 7.2 Requerimientos funcionales

| ID    | Requerimiento                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------- |
| RF-10 | El sistema debe permitir la asignacion de una cuenta_empresa por empleado, con saldo inicial en cuenta. |
| RF-11 | El sistema debe permitir registrar movimientos (ingreso/egreso) categorizados                           |
| RF-12 | El sistema debe permitir el cierre de movimientos de la cuenta_empresa calculando saldo final del dia   |
| RF-13 | El sistema debe impedir movimientos sobre una cuenta_empresa ya cerrada.                                |

## 8. Módulo 4 — Agencia Multibancaria (Cajero Corresponsal)

### 8.1 Reglas de negocio

- RN-15: Cada sucursal puede operar uno o más **agentes bancarios** (cajero corresponsal) de
  distintos bancos (BCP, Caja Municipal, BBVA, etc.).
- RN-16: Cada agente bancario tiene un **saldo inicial** (al aperturar el turno del agente) y un
  **saldo final/actual**, que se actualiza con cada transacción (depósito, retiro, pago de
  servicio, traslados o trasnsferencia a otros agentes).
- RN-17: El sistema debe controlar el saldo disponible en cada cuenta/agente en todo momento.

### 8.2 Requerimientos funcionales

| ID    | Requerimiento                                                                                                                          |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------- |
| RF-13 | El sistema debe permitir registrar agentes bancarios por sucursal y banco.                                                             |
| RF-14 | El sistema debe permitir aperturar el turno de un agente con saldo inicial.                                                            |
| RF-15 | El sistema debe permitir registrar transacciones del agente (depósito, retiro, pago, traslados, trasnferencias) y actualizar su saldo. |
| RF-16 | El sistema debe permitir consultar el saldo actual de cada agente en tiempo real.                                                      |

---

## 9. Módulo 5 — Facturación

### 9.1 Reglas de negocio

- RN-18: Todo servicio prestado (remesa, comisión de agente bancario, otros) puede generar un
  comprobante: **factura, boleta o recibo**, según corresponda al cliente.
- RN-19: El comprobante referencia el servicio origen (remesa u otra operación) y el cliente.
- RN-20: Cada comprobante tiene serie, número correlativo, monto, impuesto (si aplica) y estado
  (`emitido`, `anulado`).

### 9.2 Requerimientos funcionales

| ID    | Requerimiento                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------- |
| RF-17 | El sistema debe permitir emitir un comprobante (factura/boleta/recibo) asociado a una remesa u otro servicio. |
| RF-18 | El sistema debe llevar correlativos de serie/número por tipo de comprobante.                                  |
| RF-19 | El sistema debe permitir anular un comprobante dejando trazabilidad.                                          |

---

## 10. Módulo 6 — Base Organizacional (Sucursales / Empleados)

- `sucursal`: catálogo de sucursales de la empresa (origen/destino de remesas, sede de cajas y
  agentes bancarios).
- `empleado`: catálogo mínimo de empleados, cada uno asociado a una sucursal, usado como
  referencia para caja, remesas y agentes. Se asume que el detalle completo de RRHH (planillas,
  asistencia, cargos) vive en un módulo aparte y aquí solo se referencia por `empleado_id`.

---

## 11. Modelo de Datos Conceptual (simplificado)

Entidades principales y relaciones clave (modelo intencionalmente simple, sin sobre-normalizar):

- **sucursal** (1) — (N) **empleado**
- **sucursal** (1) — (N) **remesa** [como origen] y (1) — (N) **remesa** [como destino]
- **cliente** (1) — (N) **remesa** [remitente]
- **beneficiario** (1) — (N) **remesa** [receptor]
- **persona** (cliente o beneficiario) (1) — (N) **billetera_digital**
- **beneficiario** (1) — (N) **cuenta_beneficiario** (cuentas bancarias donde cobra)
- **empleado** (1) — (N) **caja** (una caja por apertura/día)
- **caja** (1) — (N) **movimiento_caja**
- **banco** (1) — (N) **cuenta_bancaria_empresa**
- **sucursal** (1) — (N) **cuenta_bancaria_empresa** (asignación opcional)
- **cuenta_bancaria_empresa** (1) — (N) **movimiento_cuenta**
- **sucursal** (1) — (N) **agente_bancario**
- **banco** (1) — (N) **agente_bancario**
- **agente_bancario** (1) — (N) **transaccion_agente**
- **remesa** (1) — (0..1) **comprobante**

> `PERSONA` en el diagrama representa el rol compartido de `CLIENTE`/`BENEFICIARIO` para el
> propósito exclusivo de billeteras digitales (evita duplicar la tabla de billeteras).

---

## 12. Flujograma del Proceso de Remesas

```mermaid
flowchart TD
    A[Cliente llega a sucursal A] --> B[Empleado registra remitente y datos del beneficiario]
    B --> C{Canal de cobro del beneficiario}
    C -->|Cuenta bancaria| D[Registrar cuenta bancaria del beneficiario]
    C -->|Billetera digital| E[Registrar/seleccionar billetera - Yape/Plin/SIP]
    D --> F[Registrar remesa: monto, sucursal origen y destino]
    E --> F
    F --> G[Cliente entrega efectivo o paga con cuenta]
    G --> H[Movimiento se refleja en caja del empleado - sucursal A]
    H --> I[Remesa queda en estado 'en_transito']
    I --> J{Beneficiario cobra en sucursal B}
    J -->|Efectivo en ventanilla| K[Empleado sucursal B paga desde su caja]
    J -->|Transferencia a cuenta| L[Pago vía cuenta bancaria de la empresa]
    J -->|Billetera digital| M[Pago vía billetera del beneficiario]
    K --> N[Remesa pasa a estado 'pagada']
    L --> N
    M --> N
    N --> O[Se emite comprobante - factura/boleta/recibo]
    O --> P[Fin del proceso]
```

---

## 13. Consideraciones Técnicas (PostgreSQL / Supabase)

- Usar `uuid` (con `gen_random_uuid()` / extensión `pgcrypto`) como llave primaria estándar.
- Definir `enum` de Postgres para: `estado_remesa`, `canal_cobro`, `tipo_movimiento_caja`,
  `tipo_comprobante`, `proveedor_billetera` (`yape`, `plin`, `sip`).
- Habilitar **Row Level Security (RLS)** en Supabase por sucursal/empleado para limitar acceso a
  datos operativos (cajas, remesas) según el rol del usuario autenticado.
- Mantener el saldo de `cuenta_bancaria_empresa` y `agente_bancario` mediante triggers o funciones
  (`AFTER INSERT` en las tablas de movimiento) para evitar inconsistencias por cálculo manual.
- Registrar `created_at`/`updated_at` en todas las tablas transaccionales.
- Evitar sobre-normalizar el modelo E-R inicial (instrucción explícita del negocio): mantener
  entidades separadas solo donde aportan valor de negocio (remesa, caja, cuenta, agente,
  comprobante), y usar el rol "persona" solo para no duplicar la tabla de billeteras.

## 14. Ajustes

- Para los comprobantes debe haber una entidad especifica de numeracion
- tabla Personas = Tabla Empleado, ya existe en el schema_RH.sql
- modelo multiempresa
- crear la tabla bancos
- cuentas_beneficiario = cuentas_cliente
- Proveedor de billeteras debe ser una entidad
- movimiento_caja: diferenciar entre un ingreso y salida de dinero
- un agente_bancario es una entidad que puede ser asignado y/o reasignado a una sucursal
- un agente_bancario tiene un nro_cuenta, saldo iinicial y final del dia.
- Auditori en las tablas (quien crea, modifica) (cuando crea, cuando modifica)

---

## 15. Modificaciones Consolidadas (Agosto 2026)

A partir de la iteración final (v2), se incorporaron las siguientes mejoras arquitectónicas implementadas en `schema_remesas_v2.sql`:

1. **Desacoplamiento de Clientes y RRHH:**
   - Se descartó el uso de la tabla de Empleados para gestionar clientes. En su lugar, se creó la entidad independiente `clientes`, permitiendo un manejo limpio y separado de usuarios externos (remitentes/beneficiarios) y la estructura de RRHH interna.
2. **Turnos de Operación (Agentes y Cuentas):**
   - Para las Cuentas de Empresa (asociados) y los Agentes Bancarios, se implementó un sistema de control por turnos diarios (`turnos_cuenta_empresa` y `turnos_agente`).
   - Esto permite registrar `saldo_inicial` y `saldo_final` por día y operador, manteniendo total trazabilidad de cierres contables al igual que con el módulo de caja.
3. **Catálogo Dinámico de Tipos de Transacción:**
   - Se descartaron los enums estáticos para operaciones.
   - Se creó la tabla `tipos_transaccion` como entidad maestra ("cerebro financiero"), la cual define de manera configurable si un movimiento impacta Agente/Cuenta, si mueve Efectivo/Cuenta y su naturaleza contable general (Ingreso/Egreso).
4. **Desnormalización Controlada en Movimientos:**
   - A petición, se incluyó directamente la columna `naturaleza` (INGRESO / EGRESO) en las tablas operativas `movimientos_cuenta_empresa` y `transacciones_agente`.
   - Esta desnormalización intencional (almacenando el dato directamente junto a la transacción en vez de traerlo por JOIN desde `tipos_transaccion`) optimiza consultas financieras como sumatorias directas (`SUM(monto) WHERE naturaleza = 'INGRESO'`).
5. **Auditoría Completa:**
   - Todos los módulos incorporaron control estricto de auditoría (`created_by`, `updated_by`, `created_at`, `updated_at`), actualizados de forma automática vía triggers que enlazan con `fn_set_updated_at()`.
