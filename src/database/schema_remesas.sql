-- ============================================================================
-- schema_remesas_v2.sql
-- Sistema de Remesas, Caja Diaria y Agencia Multibancaria
-- Motor: PostgreSQL (Supabase)
-- ============================================================================
-- Este script asume que ya existen las tablas:
-- empresas, sucursales, empleados y la función fn_set_updated_at() 
-- de schema_RH.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) TIPOS ENUM
-- ----------------------------------------------------------------------------
create type tipo_moneda as enum ('PEN', 'USD');
create type tipo_cuenta_bancaria as enum ('AHORROS', 'CORRIENTE', 'MAESTRA');
create type estado_cuenta_empresa as enum ('ACTIVO', 'ENUSO', 'INACTIVO');
create type canal_cobro as enum ('EFECTIVO', 'CUENTA_BANCARIA', 'BILLETERA_DIGITAL');
create type estado_caja as enum ('ABIERTA', 'CERRADA');
create type naturaleza_movimiento as enum ('INGRESO', 'EGRESO');
create type modulo_transaccion as enum ('AGENTE', 'CUENTA_EMPRESA', 'AMBOS');   
create type tipo_impacto_saldo as enum ('EFECTIVO', 'CUENTA');
create type medio_movimiento_caja as enum ('EFECTIVO', 'CUENTA');
-- (Eliminado el enum tipo_comprobante para usar tabla en módulo 8)
create type estado_comprobante as enum ('EMITIDO', 'ANULADO');
create type tipo_documento_cliente as enum ('DNI','CE','PASAPORTE','RUC');
create type tipo_billetera_digital as enum ('YAPE','PLIN','SIP');
create type origen_pago_remesa as enum ('EFECTIVO','AGENTE','ASOCIADO');
create type modo_entrega_remesa as enum ('EFECTIVO','CUENTA_BANCARIA','BILLETERA_DIGITAL');
create type estado_asignacion as enum ('ACTIVO','INACTIVO');
create type estado_remesa as enum ('REGISTRADA','COBRADA_PARCIALMENTE','COBRADA','ANULADA');
create type estado_transaccion as enum ('ACTIVO','ANULADO');
create type estado_general as enum ('ACTIVO','ANULADO');
create type tipo_arqueo as enum ('CUADRE_CIEGO', 'CIERRE_TURNO', 'APERTURA_TURNO');
create type estado_fraccion as enum ('PENDIENTE', 'PAGADA');
create type modo_cuenta_bancaria as enum ('AGENTE', 'EMPRESA', 'AMBOS');
-- ----------------------------------------------------------------------------
-- 2) MÓDULOS COMUNES Y CATÁLOGOS
-- ----------------------------------------------------------------------------

-- Bancos
create table bancos (
    id_banco        bigint generated always as identity primary key,
    nombre          varchar(100) not null,
    abreviatura     varchar(12) not null,
    activo          boolean not null default true,
    created_by      bigint references empleados(id_empleado),
    updated_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table bancos is 'Catálogo maestro de entidades bancarias.';

create type tipo_cliente_enum as enum ('NATURAL', 'JURIDICA');

-- Clientes (Remitentes / Beneficiarios externos)
create table clientes (
    id_cliente      bigint generated always as identity primary key,
    /* id_empresa bigint not null references empresas(id_empresa) on delete restrict, */
    tipo_cliente    tipo_cliente_enum not null default 'NATURAL',
    tipo_documento  tipo_documento_cliente not null default 'DNI',
    numero_documento varchar(20) not null,
    nombres         varchar(100),
    apellidos       varchar(100),
    razon_social    varchar(200),
    nombre_comercial varchar(200),
    direccion_fiscal varchar(255),
    correo          varchar(100),
    telefono_fijo   varchar(20),
    digito_verificador varchar(1),
    created_by      bigint references empleados(id_empleado),
    updated_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    unique (tipo_documento, numero_documento)
);
comment on table clientes is 'Registro de clientes externos que actúan como remitentes o beneficiarios de remesas.';

-- Cuentas Bancarias de Clientes
create table cuentas_cliente (
    id_cuenta_cliente bigint generated always as identity primary key,
    id_cliente      bigint not null references clientes(id_cliente) on delete cascade,
    id_banco        bigint not null references bancos(id_banco),
    numero_cuenta   varchar(50) not null,
    created_by      bigint references empleados(id_empleado),
    updated_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table cuentas_cliente is 'Cuentas bancarias asociadas a un cliente externo para el cobro de remesas.';

-- Billeteras
create table billeteras (
    id_billetera    bigint generated always as identity primary key,
    nombre          varchar(100) not null,
    activo          boolean not null default true,
    created_by      bigint references empleados(id_empleado),
    updated_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table billeteras is 'Catálogo maestro de billeteras digitales.';

-- Billeteras Digitales de Clientes
create table billeteras_digitales (
    id_billetera_digital bigint generated always as identity primary key,
    id_cliente           bigint not null references clientes(id_cliente) on delete cascade,
    id_billetera         bigint not null references billeteras(id_billetera),
    numero_telefono      varchar(20) not null,
    created_by           bigint references empleados(id_empleado),
    updated_by           bigint references empleados(id_empleado),
    created_at           timestamp not null default now(),
    updated_at           timestamp not null default now()
);
comment on table billeteras_digitales is 'Billeteras digitales (asociadas a un número de teléfono) vinculadas a un cliente externo.';

-- ----------------------------------------------------------------------------
-- 3) CONFIGURACIÓN FINANCIERA TRANSVERSAL
-- ----------------------------------------------------------------------------

-- Tipos de Transacción (Plantillas de configuración)
create table tipos_transaccion (
    id_tipo_transaccion bigint generated always as identity primary key,
    nombre          varchar(100) not null,
    modulo_aplica   modulo_transaccion not null, /*AGENTE, CUENTA_EMPRESA, AMBOS*/
    naturaleza      naturaleza_movimiento not null,   /*'INGRESO', 'EGRESO'*/
    impacto_saldo   tipo_impacto_saldo not null, /* EFECTIVO O CUENTA */
    modo_cuenta     modo_cuenta_bancaria not default 'AMBOS', /* AGENTE, CUENTA_EMPRESA, AMBOS */
    activo          boolean not null default true,
    created_by      bigint references empleados(id_empleado),
    updated_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table tipos_transaccion is 'Catálogo configurable de los tipos de operaciones que dictan si un movimiento suma o resta (naturaleza) y si afecta caja (efectivo/cuenta).';

-- ----------------------------------------------------------------------------
-- 4) MÓDULO DE CAJA DIARIA
-- ----------------------------------------------------------------------------
/*Solo maneja efectivo*/
create table cajas (
    id_caja         bigint generated always as identity primary key,
    id_empresa      bigint not null references empresas(id_empresa),
    id_sucursal     bigint not null references sucursales(id_sucursal),
    id_empleado     bigint not null references empleados(id_empleado),
    fecha_apertura  timestamp not null default now(),
    fecha_cierre    timestamp,
    saldo_inicial_efectivo numeric(12,2) not null default 0,
    saldo_inicial_cuenta   numeric(12,2) not null default 0,
    saldo_final_efectivo   numeric(12,2),
    saldo_final_cuenta     numeric(12,2),
    estado          estado_caja not null default 'ABIERTA',
    created_by        bigint references empleados(id_empleado),
    updated_by        bigint references empleados(id_empleado),
    created_at        timestamp not null default now(),
    updated_at        timestamp not null default now()
);
comment on table cajas is 'Registro de apertura y cierre de caja diario operado por un empleado en una sucursal.';

create table movimientos_caja (
    id_movimiento_caja  bigint generated always as identity primary key,
    id_caja             bigint not null references cajas(id_caja),
    id_concepto         bigint, -- FK agregado al final del script
    id_tipo_transaccion bigint references tipos_transaccion(id_tipo_transaccion),
    id_remesa           bigint, -- FK agregado al final del script
    id_transaccion_cuenta bigint, -- FK agregado al final del script
    id_transaccion_agente bigint, -- FK agregado al final del script
    medio               medio_movimiento_caja not null,
    monto_ingreso       numeric(12,2),
    monto_salida        numeric(12,2),
    descripcion         text, /*explicacion*/
    responsable         varchar(50) not null, /*nombre del responsable*/
    estado              estado_transaccion not null default 'ACTIVO',
    created_by          bigint references empleados(id_empleado),
    created_at          timestamp not null default now(),

    constraint chk_origen_exclusivo check (
        num_nonnulls(id_transaccion_cuenta, id_transaccion_agente) <= 1
    ),
    constraint chk_montos_excluyentes check (
        num_nonnulls(monto_ingreso, monto_salida) = 1 AND 
        (monto_ingreso > 0 OR monto_salida > 0)
    )
);
comment on table movimientos_caja is 'Detalle de cada ingreso o egreso de dinero (en efectivo o cuenta) asociado a una caja diaria.';

-- 4.1) ARQUEO DE CAJA DIARIA
create table arqueo_caja (
    id_arqueo               bigint generated always as identity primary key,
    id_caja                 bigint not null references cajas(id_caja),
    tipo                    tipo_arqueo not null default 'CUADRE_CIEGO',
    moneda                  varchar(3) not null default 'PEN',
    fecha_arqueo            timestamp not null default now(),
    monto_fisico_contado    numeric(12,2) not null,
    diferencia              numeric(12,2) not null,
    created_by              bigint references empleados(id_empleado),
    updated_by              bigint references empleados(id_empleado),
    created_at              timestamp not null default now(),
    updated_at              timestamp not null default now()
);
comment on table arqueo_caja is 'Cabecera del arqueo o conteo físico de dinero (por divisa) para cuadrar con el sistema.';

create table detalle_arqueo (
    id_detalle_arqueo       bigint generated always as identity primary key,
    id_arqueo               bigint not null references arqueo_caja(id_arqueo) on delete cascade,
    denominacion            numeric(12,2) not null,
    cantidad                integer not null,
    subtotal                numeric(12,2) not null,
    created_by              bigint references empleados(id_empleado),
    updated_by              bigint references empleados(id_empleado),
    created_at              timestamp not null default now(),
    updated_at              timestamp not null default now()
);
comment on table detalle_arqueo is 'Desglose del arqueo: cuántos billetes/monedas de cada denominación se contaron.';

-- ----------------------------------------------------------------------------
-- 4.2) Catálogo de Conceptos de Caja
-- ----------------------------------------------------------------------------
create table conceptos (
    id_concepto bigint generated always as identity primary key,
    nombre      varchar(100) not null unique,
    naturaleza  naturaleza_movimiento not null,
    activo      boolean not null default true,
    created_at  timestamp not null default now(),
    updated_at  timestamp not null default now()
);

comment on table conceptos is 'Catálogo de conceptos para clasificar los movimientos de ingresos y egresos de la caja.';

-- ----------------------------------------------------------------------------
-- 5) MÓDULO DE CUENTAS EMPRESA (ASOCIADOS)
-- ----------------------------------------------------------------------------

create table cuentas_empresa (
    id_cuenta_empresa bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa),
    id_banco bigint not null references bancos(id_banco),
    numero_cuenta   varchar(50) not null,
    moneda          tipo_moneda not null default 'PEN',
    tipo_cuenta     tipo_cuenta_bancaria not null default 'AHORROS',
    cci             varchar(30),
    alias_cuenta    varchar(50),
    saldo_actual    numeric(12,2) not null default 0,
    estado          estado_cuenta_empresa not null default 'ACTIVO',
    activo          boolean not null default true,
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table cuentas_empresa is 'Cuentas bancarias corporativas de la empresa.';

create table saldos_cuenta_empresa (
    id_saldo_cuenta bigint generated always as identity primary key,
    id_cuenta_empresa bigint not null references cuentas_empresa(id_cuenta_empresa) on delete cascade,
    fecha_saldo     timestamp not null default now(),
    saldo_inicial   numeric(12,2) not null default 0,
    saldo_final     numeric(12,2),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table saldos_cuenta_empresa is 'Historial de saldos iniciales y finales de una cuenta empresa por día.';
-- 5.1) MÓDULO DE CUENTAS EMPRESA (ASOCIADOS)
create table transacciones_cuenta_empresa (
    id_transaccion_cuenta bigint generated always as identity primary key,
    id_cuenta_empresa bigint not null references cuentas_empresa(id_cuenta_empresa), /* Reemplazó a id_saldo_cuenta para permitir operaciones continuas sin depender del cierre diario */
    id_tipo_transaccion bigint not null references tipos_transaccion(id_tipo_transaccion),
    id_remesa       bigint references remesas(id_remesa),
    fecha_tran      timestamp not null default now(),
    nro_cuenta      varchar(50),
    nro_cuenta_dest varchar(50),
    nro_operacion   varchar(50),
    naturaleza      naturaleza_movimiento not null,
    monto_ing       numeric(12,2),
    monto_sal       numeric(12,2),
    nro_movs        smallint,
    observacion     varchar(100),
    created_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_by      bigint references empleados(id_empleado),
    updated_at      timestamp not null default now(),
    id_empresa      bigint not null references empresas(id_empresa),
    estado          estado_transaccion not null default 'ACTIVO'
);
comment on table transacciones_cuenta_empresa is 'Transacciones detalladas enlazadas directamente a la cuenta corporativa de la empresa.';

/* tabla para registrar la asignacion de cuentas_empresa empleados */
create table asignacion_cuenta_empleado(
    id_asignacion_cuenta bigint generated always as identity primary key,
    id_cuenta_empresa bigint not null references cuentas_empresa(id_cuenta_empresa),
    id_empleado bigint not null references empleados(id_empleado),
    estado           estado_asignacion not null default 'ACTIVO',
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table asignacion_cuenta_empleado is 'Asignación de cuentas empresa a empleados';
-- ----------------------------------------------------------------------------
-- 6) MÓDULO DE AGENCIA MULTIBANCARIA
-- ----------------------------------------------------------------------------
create table agentes_bancarios (
    id_agente       bigint generated always as identity primary key,
    nombre_agente   varchar(100) not null,
    id_empresa bigint not null references empresas(id_empresa),
    id_banco bigint not null references bancos(id_banco),
    numero_cuenta   varchar(50) not null,
    activo          boolean not null default true,
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table agentes_bancarios is 'Cuentas operativas asignadas como cajeros corresponsales (agentes) en las sucursales.';

create table turnos_agente (
    id_turno_agente bigint generated always as identity primary key,
    id_agente bigint not null references agentes_bancarios(id_agente),
    id_empleado bigint not null references empleados(id_empleado),
    fecha_apertura  timestamp not null default now(),
    fecha_cierre    timestamp,
    saldo_inicial   numeric(12,2) not null default 0,
    saldo_final     numeric(12,2),
    estado          estado_caja not null default 'ABIERTA',
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table turnos_agente is 'Historial de aperturas y cierres de saldo de un agente bancario operado por un empleado.';

create table transacciones_agente (
    id_transaccion_agente bigint generated always as identity primary key,
    id_turno_agente bigint not null references turnos_agente(id_turno_agente),
    id_tipo_transaccion bigint not null references tipos_transaccion(id_tipo_transaccion),
    id_remesa       bigint references remesas(id_remesa),
    fecha_tran      timestamp not null default now(),
    nro_cuenta      varchar(50),
    nro_cuenta_dest varchar(50),
    nro_operacion   varchar(50),
    naturaleza      naturaleza_movimiento not null,
    monto_ing       numeric(12,2),
    monto_sal       numeric(12,2),
    nro_movs        smallint,
    observacion     varchar(100),
    created_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_by      bigint references empleados(id_empleado),
    updated_at      timestamp not null default now(),
    id_empresa      bigint not null references empresas(id_empresa),
    estado          estado_transaccion not null default 'ACTIVO'
);
comment on table transacciones_agente is 'Registro de operaciones realizadas a través del agente bancario (retiros, depósitos, pagos de servicio).';

/* sirve para registrar la asignacion de un agente a una sucursal*/
create table asignacion_agentes_sucursales (
    id_asignacion_agente bigint generated always as identity primary key,
    id_agente bigint not null references agentes_bancarios(id_agente),
    id_sucursal bigint not null references sucursales(id_sucursal),
    estado      estado_asignacion not null default 'ACTIVO',
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table asignacion_agentes_sucursales is 'Asignación de agentes a sucursales.';

-- ----------------------------------------------------------------------------
-- 7) MÓDULO DE REMESAS
-- ----------------------------------------------------------------------------
create table remesas (
    id_remesa           bigint generated always as identity primary key,
    codigo_remesa       varchar(10) unique not null,
    id_empresa          bigint not null references empresas(id_empresa),
    id_remitente        bigint not null references clientes(id_cliente),
    id_beneficiario     bigint not null references clientes(id_cliente),
    id_sucursal_origen  bigint not null references sucursales(id_sucursal),
    id_sucursal_destino bigint not null references sucursales(id_sucursal),
    monto               numeric(12,2) not null check (monto > 0),
    comision            numeric(12,2) not null default 0 check (comision >= 0),
    otros_gastos        numeric(12,2) not null default 0 check (otros_gastos >= 0), /* Aisla cobros de terceros (comisiones de banco/Yape) */
    moneda              varchar(3) not null default 'PEN',
    moneda_pago         varchar(3), /* Divisa final en la que se entregó el dinero */
    tipo_cambio         numeric(10,4), /* Tasa de conversión si moneda origen y pago difieren */
    estado              estado_remesa not null default 'REGISTRADA',
    modo_entrega        modo_entrega_remesa not null,
    origen_pago         origen_pago_remesa, /* Rastrea si el pago salió de Caja, Agente o Cuenta Empresa */
    id_cuenta_cliente   bigint references cuentas_cliente(id_cuenta_cliente),
    id_billetera_digital bigint references billeteras_digitales(id_billetera_digital),
    observacion         text, /* TEXT para permitir historiales de auditoría largos (ej. reversos) */
    id_sucursal_entrega bigint references sucursales(id_sucursal),
    creado_por          bigint references empleados(id_empleado),
    entregado_por       bigint references empleados(id_empleado),
    fecha_creacion      timestamp not null default now(),
    fecha_entrega       timestamp,
    nro_operacion       varchar(50),
    datos_pago_edicion  text,
    updated_at          timestamp not null default now()
);
comment on table remesas is 'Transacciones de giros de dinero entre sucursales para ser cobrados por beneficiarios.';

-- ----------------------------------------------------------------------------
-- 7.0.1) Fracciones de remesas (Pago en partes)
-- ----------------------------------------------------------------------------
create table remesas_fracciones (
    id_fraccion     bigint generated always as identity primary key,
    id_remesa       bigint not null references remesas(id_remesa) on delete cascade,
    numero_parte    integer not null check (numero_parte > 0 and numero_parte <= 10),
    monto           numeric(12,2) not null check (monto > 0 and monto <= 2000.00),
    estado          estado_fraccion not null default 'PENDIENTE',
    id_movimiento_caja_pago bigint references movimientos_caja(id_movimiento_caja),
    id_transaccion_cuenta bigint references transacciones_cuenta_empresa(id_transaccion_cuenta), /* Pagar fracción usando cuenta corporativa */
    id_transaccion_agente bigint references transacciones_agente(id_transaccion_agente), /* Pagar fracción usando Agente o Yape Corporativo */
    fecha_pago      timestamp,
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now()
);
comment on table remesas_fracciones is 'Registro de las partes o fracciones de una remesa (max 10 partes). Aplica cuando el pago se divide en varias entregas (max S/ 2000 por parte).';

-- ----------------------------------------------------------------------------
-- 7.1) remesas pendientes
-- ----------------------------------------------------------------------------
create table remesas_pendientesxdia (
    fecha_cierre             timestamp not null default now(), --fecha de cierre de caja
    id_remesa                bigint not null references remesas(id_remesa),
    id_sucursal_entrega      bigint not null references sucursales(id_sucursal),
    fecha_entrega            timestamp,
    created_at               timestamp not null default now(),
    created_by               bigint references empleados(id_empleado),
    estado                   estado_remesa not null default 'REGISTRADA'
);
comment on table remesas_pendientesxdia is 'Registro de remesas pendientes de cobro. Se registra cuando el operador cierra caja.';

-- ----------------------------------------------------------------------------
-- 7.2) vouchers de las remesas y agentes/asociados
-- ----------------------------------------------------------------------------
create table vouchers
(
    id_voucher      bigint generated always as identity primary key,
    id_remesa       bigint references remesas(id_remesa),
    nro_cuenta      varchar(50), -- del agente o asociado
    imagen_url      varchar(500) not null, -- URL donde se almacena la imagen
    created_by      bigint references empleados(id_empleado),
    updated_by      bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    estado          estado_general NOT NULL DEFAULT 'ACTIVO'
);
comment on table vouchers is 'guarda la ubicacion de los voucher, agentes y cuentas empresa';

-- ----------------------------------------------------------------------------
-- 8) MÓDULO DE FACTURACIÓN Y NUMERACIÓN
-- ----------------------------------------------------------------------------

create table tipo_comprobante (
    id_tipo_comprobante bigint generated always as identity primary key,
    nombre varchar(100) not null, /* Ej: Ticket Recepcion, Ticket Entrega, Ticket Interno, Boleta, Factura, Nota Credito */
    es_fiscal boolean not null default false,
    genera_correlativo boolean not null default false,
    activo boolean not null default true,
    created_at timestamp not null default now(),
    updated_at timestamp not null default now()
);
comment on table tipo_comprobante is 'Catálogo maestro de tipos de comprobante/ticket en el sistema.';

-- ----------------------------------------------------------------------------
-- 7.3 TABLA DE CONFIGURACIÓN DE TICKET (MULTISUCURSAL Y POR TIPO)
-- ----------------------------------------------------------------------------
CREATE TABLE configuracion_ticket (
    id bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa) on delete cascade,
    -- Si es NULL, representa la configuración global de la EMPRESA. 
    -- Si tiene un ID, representa la excepción de esa sucursal.
    id_sucursal bigint references sucursales(id_sucursal) on delete cascade,
    id_tipo_comprobante bigint not null references tipo_comprobante(id_tipo_comprobante) on delete cascade,
    -- Logos (generalmente solo se llenan en el registro global, es decir, donde id_sucursal is null)
    logo_1_url varchar(1000),
    -- Mensajes (pueden sobreescribirse por sucursal)
    empresa_nombre varchar(255),
    empresa_mensaje varchar(255),
    agencia_info text,
    msj_sec_7 varchar(500),
    msj_sec_8 varchar(300),

    created_at timestamp not null default now(),
    updated_at timestamp not null default now()
);

-- Garantizar que solo exista un registro por sucursal y tipo de comprobante (y global por empresa/tipo)
CREATE UNIQUE INDEX idx_configuracion_ticket_suc_tipo 
ON configuracion_ticket (id_empresa, COALESCE(id_sucursal, 0), id_tipo_comprobante);

COMMENT ON TABLE configuracion_ticket IS 'Almacena la configuración visual de los tickets de impresión por tipo de comprobante y excepciones por sucursal.';

create table numeracion_comprobantes (
    id_numeracion   bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa),
    id_sucursal bigint not null references sucursales(id_sucursal),
    id_tipo_comprobante bigint not null references tipo_comprobante(id_tipo_comprobante),
    serie           varchar(4) not null,
    correlativo_actual integer not null default 0,
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    unique (id_empresa, id_sucursal, id_tipo_comprobante, serie)
);
comment on table numeracion_comprobantes is 'Control del último correlativo emitido por tipo de comprobante, serie y sucursal.';

create table comprobantes (
    id_comprobante  bigint generated always as identity primary key,
    id_empresa bigint not null references empresas(id_empresa),
    id_remesa bigint references remesas(id_remesa),
    id_transaccion_agente bigint references transacciones_agente(id_transaccion_agente),
    id_cliente bigint not null references clientes(id_cliente),
    id_tipo_comprobante bigint not null references tipo_comprobante(id_tipo_comprobante),
    serie           varchar(4) not null,
    correlativo     varchar(8) not null,
    monto_total     numeric(12,2) not null,
    estado          estado_comprobante not null default 'EMITIDO',
    created_by bigint references empleados(id_empleado),
    updated_by bigint references empleados(id_empleado),
    created_at      timestamp not null default now(),
    updated_at      timestamp not null default now(),
    unique (id_empresa, id_tipo_comprobante, serie, correlativo)
);
comment on table comprobantes is 'Documentos de pago emitidos (facturas, boletas, recibos) vinculados a operaciones financieras.';

-- ----------------------------------------------------------------------------
-- 9) TRIGGERS PARA UPDATED_AT
-- ----------------------------------------------------------------------------

create trigger trg_updated_at_bancos
    before update on bancos for each row execute function fn_set_updated_at();

create trigger trg_updated_at_clientes
    before update on clientes for each row execute function fn_set_updated_at();

create trigger trg_updated_at_cuentas_cliente
    before update on cuentas_cliente for each row execute function fn_set_updated_at();

create trigger trg_updated_at_billeteras
    before update on billeteras for each row execute function fn_set_updated_at();

create trigger trg_updated_at_billeteras_digitales
    before update on billeteras_digitales for each row execute function fn_set_updated_at();

create trigger trg_updated_at_tipos_transaccion
    before update on tipos_transaccion for each row execute function fn_set_updated_at();

create trigger trg_updated_at_cajas
    before update on cajas for each row execute function fn_set_updated_at();

create trigger trg_updated_at_arqueo_caja
    before update on arqueo_caja for each row execute function fn_set_updated_at();

create trigger trg_updated_at_detalle_arqueo
    before update on detalle_arqueo for each row execute function fn_set_updated_at();

create trigger trg_updated_at_cuentas_empresa
    before update on cuentas_empresa for each row execute function fn_set_updated_at();

create trigger trg_updated_at_saldos_cuenta_empresa
    before update on saldos_cuenta_empresa for each row execute function fn_set_updated_at();

create trigger trg_updated_at_agentes_bancarios
    before update on agentes_bancarios for each row execute function fn_set_updated_at();

create trigger trg_updated_at_turnos_agente
    before update on turnos_agente for each row execute function fn_set_updated_at();

create trigger trg_updated_at_remesas
    before update on remesas for each row execute function fn_set_updated_at();

create trigger trg_updated_at_remesas_fracciones
    before update on remesas_fracciones for each row execute function fn_set_updated_at();

create or replace function fn_set_codigo_remesa()
returns trigger as $$
declare
    v_code varchar(10);
begin
    -- Generar un código alfanumérico aleatorio de 8 caracteres si no viene en el insert
    if new.codigo_remesa is null then
        loop
            v_code := upper(substring(md5(random()::text) from 1 for 8));
            begin
                new.codigo_remesa := v_code;
                exit;
            exception when unique_violation then
                -- si colisiona, se intenta de nuevo
            end;
        end loop;
    end if;
    return new;
end;
$$ language plpgsql;

create trigger trg_set_codigo_remesa
    before insert on remesas for each row execute function fn_set_codigo_remesa();

create trigger trg_updated_at_tipo_comprobante
    before update on tipo_comprobante for each row execute function fn_set_updated_at();

create trigger trg_updated_at_numeracion_comprobantes
    before update on numeracion_comprobantes for each row execute function fn_set_updated_at();

create trigger trg_updated_at_comprobantes
    before update on comprobantes for each row execute function fn_set_updated_at();

-- ----------------------------------------------------------------------------
-- 10) ÍNDICES (INDEXES)
-- ----------------------------------------------------------------------------

create index idx_cuentas_cliente_cliente on cuentas_cliente(id_cliente);
create index idx_billeteras_digitales_cliente on billeteras_digitales(id_cliente);

create index idx_cajas_empresa_sucursal on cajas(id_empresa, id_sucursal);
create index idx_cajas_empleado_estado on cajas(id_empleado, estado);

create index idx_movimientos_caja_caja on movimientos_caja(id_caja);

create index idx_cuentas_empresa_empresa on cuentas_empresa(id_empresa);

create index idx_saldos_cuenta_empresa_cuenta on saldos_cuenta_empresa(id_cuenta_empresa);

create index idx_transacciones_cuenta_empresa_cuenta on transacciones_cuenta_empresa(id_cuenta_empresa);

create index idx_asignacion_cuenta_empleado on asignacion_cuenta_empleado(id_cuenta_empresa, id_empleado);

create index idx_agentes_bancarios_empresa on agentes_bancarios(id_empresa);

create index idx_turnos_agente_agente on turnos_agente(id_agente);
create index idx_turnos_agente_empleado on turnos_agente(id_empleado, estado);

create index idx_transacciones_agente_turno on transacciones_agente(id_turno_agente);

create index idx_asignacion_agentes_sucursales on asignacion_agentes_sucursales(id_agente, id_sucursal);

create index idx_remesas_empresa on remesas(id_empresa);
create index idx_remesas_codigo on remesas(codigo_remesa);
create index idx_remesas_remitente on remesas(id_remitente);
create index idx_remesas_beneficiario on remesas(id_beneficiario);
create index idx_remesas_sucursales on remesas(id_sucursal_origen, id_sucursal_destino);
create index idx_remesas_estado on remesas(estado);

create index idx_remesas_fracciones_remesa on remesas_fracciones(id_remesa);
create index idx_remesas_fracciones_estado on remesas_fracciones(estado);

create index idx_comprobantes_empresa on comprobantes(id_empresa);
create index idx_comprobantes_remesa on comprobantes(id_remesa);
create index idx_comprobantes_cliente on comprobantes(id_cliente);
-- ==============================================================================
-- 1. APLICAR RESTRICCIONES UNIQUE A LAS TABLAS EXISTENTES
-- ==============================================================================
ALTER TABLE cuentas_cliente 
ADD CONSTRAINT cuentas_cliente_numero_cuenta_key UNIQUE (numero_cuenta);
ALTER TABLE billeteras_digitales 
ADD CONSTRAINT billeteras_digitales_numero_telefono_key UNIQUE (numero_telefono);
ALTER TABLE cuentas_empresa 
ADD CONSTRAINT cuentas_empresa_numero_cuenta_key UNIQUE (numero_cuenta);

-- ==============================================================================
-- 2. AJUSTES DE RELACIONES POST-CREACIÓN (Para evitar dependencias circulares)
-- ==============================================================================
ALTER TABLE movimientos_caja 
    ADD CONSTRAINT fk_mov_caja_concepto FOREIGN KEY (id_concepto) REFERENCES conceptos(id_concepto),
    ADD CONSTRAINT fk_mov_caja_remesa FOREIGN KEY (id_remesa) REFERENCES remesas(id_remesa),
    ADD CONSTRAINT fk_mov_caja_trans_cuenta FOREIGN KEY (id_transaccion_cuenta) REFERENCES transacciones_cuenta_empresa(id_transaccion_cuenta),
    ADD CONSTRAINT fk_mov_caja_trans_agente FOREIGN KEY (id_transaccion_agente) REFERENCES transacciones_agente(id_transaccion_agente);