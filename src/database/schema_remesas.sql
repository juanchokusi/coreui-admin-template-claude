-- =====================================================================
-- MODELO DE BASE DE DATOS - SISTEMA DE REMESAS MULTIEMPRESA (Supabase/PostgreSQL)
-- Motor: PostgreSQL 14+ (Supabase)
-- Alcance: sucursales dentro de un mismo país, arquitectura multiempresa
-- Alineado con schema_RH.sql (UUIDs, auditorías, estados booleanos)
-- =====================================================================

-- Extensión necesaria para generar UUID. Supabase ya la incluye por defecto.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ---------------------------------------------------------------------
-- TIPOS ENUM
-- ---------------------------------------------------------------------
CREATE TYPE rol_usuario              AS ENUM ('ADMIN_EMPRESA','SUPERVISOR','CAJERO');
CREATE TYPE tipo_documento_cliente   AS ENUM ('DNI','CE','PASAPORTE','RUC');
CREATE TYPE estado_remesa            AS ENUM ('REGISTRADO','PAGADO','ANULADO','RECHAZADO');
CREATE TYPE modo_entrega_remesa      AS ENUM ('EFECTIVO','CUENTA_BANCARIA','BILLETERA_DIGITAL');
CREATE TYPE tipo_cuenta_bancaria     AS ENUM ('AHORROS','CORRIENTE');
CREATE TYPE tipo_billetera_digital   AS ENUM ('YAPE','PLIN','SIP');
CREATE TYPE origen_pago_remesa       AS ENUM ('EFECTIVO','AGENTE','ASOCIADO');

-- ---------------------------------------------------------------------
-- 1. EMPRESAS (Alineado con schema_RH.sql)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS empresas (
    id_empresa       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ruc              VARCHAR(20)  NOT NULL,
    razon_social     VARCHAR(150) NOT NULL,
    nombre_comercial VARCHAR(150),
    direccion        VARCHAR(200),
    telefono         VARCHAR(20),
    email            VARCHAR(100),
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_empresas_ruc UNIQUE (ruc)
);
COMMENT ON TABLE empresas IS 'Tabla multiempresa (tenant), alineada con schema_RH.';

-- ---------------------------------------------------------------------
-- 2. SUCURSALES (Alineado con schema_RH.sql)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sucursales (
    id_sucursal      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa       UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE CASCADE,
    codigo           VARCHAR(20)  NOT NULL,
    nombre           VARCHAR(100) NOT NULL,
    direccion        VARCHAR(200),
    telefono         VARCHAR(20),
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sucursal_empresa_codigo UNIQUE (id_empresa, codigo)
);
COMMENT ON TABLE sucursales IS 'Sucursales de atención física asociadas a una empresa.';

-- ---------------------------------------------------------------------
-- 3. USUARIOS (Cajeros / Supervisores / Administradores de la Empresa)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS empleados (
    id_empleado       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa       UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE CASCADE,
    id_sucursal      UUID NULL REFERENCES sucursales(id_sucursal) ON DELETE SET NULL,  -- NULL = admin sin sucursal fija
    nombre_completo  VARCHAR(150) NOT NULL,
    usuario          VARCHAR(50)  NOT NULL,
    password_hash    VARCHAR(255) NOT NULL,
    rol              rol_usuario NOT NULL DEFAULT 'CAJERO',
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_empleados_login UNIQUE (usuario)
);
COMMENT ON TABLE empleados IS 'Usuarios del sistema que operan remesas en las sucursales.';

-- ---------------------------------------------------------------------
-- 4. CLIENTES (Remitentes y Beneficiarios)
-- ---------------------------------------------------------------------
CREATE TABLE clientes (
    id_cliente       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa       UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    tipo_documento   tipo_documento_cliente NOT NULL,
    numero_documento VARCHAR(20)  NOT NULL,
    nombres          VARCHAR(100) NOT NULL,
    apellidos        VARCHAR(100) NOT NULL,
    telefono         VARCHAR(20),
    direccion        VARCHAR(200),
    created_by       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    updated_by       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cliente_empresa_doc UNIQUE (id_empresa, tipo_documento, numero_documento)
);
COMMENT ON TABLE clientes IS 'Clientes que pueden actuar como remitentes o beneficiarios de remesas.';

-- ---------------------------------------------------------------------
-- 5. CUENTAS_CLIENTES (Cuentas bancarias del cliente beneficiario)
-- ---------------------------------------------------------------------
CREATE TABLE cuentas_clientes (
    id_cuenta_cliente  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_cliente         UUID NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,
    banco              VARCHAR(80) NOT NULL,
    tipo_cuenta        tipo_cuenta_bancaria NOT NULL,
    numero_cuenta      VARCHAR(30) NOT NULL,
    cci                VARCHAR(20),  -- código interbancario
    activo             BOOLEAN NOT NULL DEFAULT TRUE,
    created_by         UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    updated_by         UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cuenta_cliente_banco_numero UNIQUE (id_cliente, banco, numero_cuenta)
);
CREATE INDEX idx_cuentas_clientes_cliente ON cuentas_clientes (id_cliente);

-- ---------------------------------------------------------------------
-- 6. BILLETERAS_DIGITALES (Yape / Plin / SIP del cliente)
--    Un cliente puede tener varias billeteras asociadas a números de teléfono.
-- ---------------------------------------------------------------------
CREATE TABLE billeteras_digitales (
    id_billetera     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_cliente       UUID NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,
    tipo             tipo_billetera_digital NOT NULL,
    numero_telefono  VARCHAR(15) NOT NULL,
    activo             BOOLEAN NOT NULL DEFAULT TRUE,
    created_by         UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    updated_by         UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_billetera_cliente_tipo_telefono UNIQUE (id_cliente, tipo, numero_telefono)
);
CREATE INDEX idx_billeteras_cliente   ON billeteras_digitales (id_cliente);
CREATE INDEX idx_billeteras_telefono  ON billeteras_digitales (numero_telefono);

-- ---------------------------------------------------------------------
-- 7. TARIFAS_COMISION
-- ---------------------------------------------------------------------
CREATE TABLE tarifas_comision (
    id_tarifa        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa       UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE CASCADE,
    monto_minimo     DECIMAL(10,2) NOT NULL,
    monto_maximo     DECIMAL(10,2) NOT NULL,
    comision         DECIMAL(10,2) NOT NULL,
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    created_by       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    updated_by       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tarifas_rango CHECK (monto_maximo > monto_minimo)
);

-- ---------------------------------------------------------------------
-- 7.1. CUENTAS_EMPRESA (Cuentas bancarias de la empresa en diferentes bancos)
-- ---------------------------------------------------------------------
CREATE TABLE cuentas_empresa (
    id_cuenta_empresa UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa        UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE CASCADE,
    id_empleado       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL, -- Asignado a un empleado (Asociado)
    banco             VARCHAR(80) NOT NULL,
    tipo_cuenta       tipo_cuenta_bancaria NOT NULL,
    numero_cuenta     VARCHAR(30) NOT NULL,
    cci               VARCHAR(20),
    activo            BOOLEAN NOT NULL DEFAULT TRUE,
    created_by        UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    updated_by        UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cuenta_empresa_banco_numero UNIQUE (id_empresa, banco, numero_cuenta)
);

-- ---------------------------------------------------------------------
-- 7.2. SUCURSAL_CUENTAS (Cuentas asignadas a cada sucursal para operar)
-- ---------------------------------------------------------------------
CREATE TABLE sucursal_cuentas (
    id_sucursal_cuenta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_sucursal        UUID NOT NULL REFERENCES sucursales(id_sucursal) ON DELETE CASCADE,
    id_cuenta_empresa  UUID NOT NULL REFERENCES cuentas_empresa(id_cuenta_empresa) ON DELETE CASCADE,
    activo             BOOLEAN NOT NULL DEFAULT TRUE,
    created_by         UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sucursal_cuenta UNIQUE (id_sucursal, id_cuenta_empresa)
);

-- ---------------------------------------------------------------------
-- 7.2.1. AGENTES MULTIBANCARIOS (Asignados a una sucursal y administrados por un empleado)
-- ---------------------------------------------------------------------
CREATE TABLE agentes (
    id_agente        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_sucursal      UUID NOT NULL REFERENCES sucursales(id_sucursal) ON DELETE CASCADE,
    id_empleado      UUID NOT NULL REFERENCES empleados(id_empleado) ON DELETE RESTRICT,
    banco            VARCHAR(80) NOT NULL,
    numero_cuenta    VARCHAR(50) NOT NULL,
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_agentes_sucursal ON agentes (id_sucursal);

-- ---------------------------------------------------------------------
-- 7.3. CAJAS (Apertura, movimientos diarios y cierre de caja)
-- ---------------------------------------------------------------------
CREATE TYPE estado_caja AS ENUM ('ABIERTA', 'CERRADA');

CREATE TABLE cajas (
    id_caja            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_sucursal        UUID NOT NULL REFERENCES sucursales(id_sucursal) ON DELETE RESTRICT,
    id_empleado        UUID NOT NULL REFERENCES empleados(id_empleado) ON DELETE RESTRICT,
    
    saldo_apertura_efectivo DECIMAL(10,2) NOT NULL DEFAULT 0,
    saldo_apertura_cuentas  DECIMAL(10,2) NOT NULL DEFAULT 0, -- Saldo consolidado sugerido de cuentas
    
    saldo_cierre_efectivo   DECIMAL(10,2) NULL,
    saldo_cierre_cuentas    DECIMAL(10,2) NULL, -- Saldo consolidado al cierre de cuentas
    
    diferencia_efectivo     DECIMAL(10,2) NULL,  -- Sobrante (+) o Faltante (-)
    diferencia_cuentas      DECIMAL(10,2) NULL,
    
    estado                  estado_caja NOT NULL DEFAULT 'ABIERTA',
    observaciones           VARCHAR(255),
    
    created_at              TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMP NOT NULL DEFAULT NOW(),
    fecha_cierre            TIMESTAMP NULL
);
CREATE INDEX idx_cajas_empleado_estado ON cajas (id_empleado, estado);
CREATE INDEX idx_cajas_sucursal       ON cajas (id_sucursal);

-- ---------------------------------------------------------------------
-- 7.4. CAJAS_SALDOS_CUENTA (Desglose individual y cuadre de saldos por cada cuenta bancaria/cajero express)
-- ---------------------------------------------------------------------
CREATE TABLE cajas_saldos_cuenta (
    id_caja_saldo_cuenta UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_caja              UUID NOT NULL REFERENCES cajas(id_caja) ON DELETE CASCADE,
    id_cuenta_empresa    UUID NOT NULL REFERENCES cuentas_empresa(id_cuenta_empresa) ON DELETE RESTRICT,
    
    saldo_apertura       DECIMAL(10,2) NOT NULL DEFAULT 0,
    saldo_cierre         DECIMAL(10,2) NULL,
    diferencia           DECIMAL(10,2) NULL, -- Diferencia detectada en auditoría/cierre de la cuenta
    
    created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_caja_cuenta UNIQUE (id_caja, id_cuenta_empresa)
);
CREATE INDEX idx_cajas_saldos_cuenta_caja ON cajas_saldos_cuenta (id_caja);

-- ---------------------------------------------------------------------
-- 7.5. CAJAS_SALDOS_AGENTE (Desglose individual de saldos para los Agentes)
-- ---------------------------------------------------------------------
CREATE TABLE cajas_saldos_agente (
    id_caja_saldo_agente UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_caja              UUID NOT NULL REFERENCES cajas(id_caja) ON DELETE CASCADE,
    id_agente            UUID NOT NULL REFERENCES agentes(id_agente) ON DELETE RESTRICT,
    
    saldo_apertura       DECIMAL(10,2) NOT NULL DEFAULT 0,
    saldo_cierre         DECIMAL(10,2) NULL,
    diferencia           DECIMAL(10,2) NULL,
    
    created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_caja_agente UNIQUE (id_caja, id_agente)
);
CREATE INDEX idx_cajas_saldos_agente_caja ON cajas_saldos_agente (id_caja);

-- ---------------------------------------------------------------------
-- 8. REMESAS (Transacción central de recepción y pago)
-- ---------------------------------------------------------------------
CREATE TABLE remesas (
    id_remesa            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa           UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    codigo_control       VARCHAR(15) NOT NULL,  -- Código para retiro en efectivo

    id_sucursal_origen   UUID NOT NULL REFERENCES sucursales(id_sucursal) ON DELETE RESTRICT,   -- Sucursal A (Origen)
    id_caja_registro     UUID NULL REFERENCES cajas(id_caja) ON DELETE RESTRICT,                -- Caja asociada al registro

    id_remitente         UUID NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,
    id_beneficiario      UUID NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,

    id_empleado_registro UUID NOT NULL REFERENCES empleados(id_empleado) ON DELETE RESTRICT,
    id_empleado_pago     UUID NULL REFERENCES empleados(id_empleado) ON DELETE RESTRICT,   -- Solo para modo EFECTIVO (Sucursal B)
    id_caja_pago         UUID NULL REFERENCES cajas(id_caja) ON DELETE RESTRICT,                -- Caja asociada al pago

    -- --- Origen del pago (De dónde sale el dinero de la empresa) ---
    origen_pago          origen_pago_remesa NOT NULL DEFAULT 'EFECTIVO',
    id_agente_pago       UUID NULL REFERENCES agentes(id_agente) ON DELETE RESTRICT,            -- Origen si AGENTE
    id_cuenta_empresa_pago UUID NULL REFERENCES cuentas_empresa(id_cuenta_empresa) ON DELETE RESTRICT, -- Origen si ASOCIADO

    id_tarifa            UUID NULL REFERENCES tarifas_comision(id_tarifa) ON DELETE SET NULL,

    -- --- Destino de la remesa (segun modo_entrega) ---
    modo_entrega              modo_entrega_remesa NOT NULL DEFAULT 'EFECTIVO',
    id_sucursal_destino       UUID NULL REFERENCES sucursales(id_sucursal) ON DELETE RESTRICT,          -- Sucursal B (Destino si EFECTIVO)
    id_cuenta_bancaria_destino UUID NULL REFERENCES cuentas_clientes(id_cuenta_cliente) ON DELETE RESTRICT, -- Destino si CUENTA_BANCARIA (Apunta a cuentas_clientes)
    id_billetera_destino       UUID NULL REFERENCES billeteras_digitales(id_billetera) ON DELETE RESTRICT,       -- Destino si BILLETERA_DIGITAL

    monto_enviado        DECIMAL(10,2) NOT NULL,
    comision             DECIMAL(10,2) NOT NULL DEFAULT 0,
    monto_total_cobrado  DECIMAL(10,2) NOT NULL,  -- monto_enviado + comision
    monto_a_entregar     DECIMAL(10,2) NOT NULL,  -- monto enviado al beneficiario
    moneda               CHAR(3) NOT NULL DEFAULT 'PEN',

    estado               estado_remesa NOT NULL DEFAULT 'REGISTRADO',
    observaciones        VARCHAR(255),

    created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    fecha_pago           TIMESTAMP NULL,

    CONSTRAINT uq_remesa_empresa_codigo UNIQUE (id_empresa, codigo_control),

    -- El origen de pago debe ser coherente
    CONSTRAINT chk_remesa_origen_coherente CHECK (
        (origen_pago = 'EFECTIVO' AND id_agente_pago IS NULL AND id_cuenta_empresa_pago IS NULL)
        OR
        (origen_pago = 'AGENTE' AND id_agente_pago IS NOT NULL AND id_cuenta_empresa_pago IS NULL)
        OR
        (origen_pago = 'ASOCIADO' AND id_agente_pago IS NULL AND id_cuenta_empresa_pago IS NOT NULL)
    ),

    -- El destino debe ser coherente con el modo de entrega
    CONSTRAINT chk_remesa_destino_coherente CHECK (
        (modo_entrega = 'EFECTIVO'
            AND id_sucursal_destino       IS NOT NULL
            AND id_cuenta_bancaria_destino IS NULL
            AND id_billetera_destino       IS NULL)
        OR
        (modo_entrega = 'CUENTA_BANCARIA'
            AND id_sucursal_destino       IS NULL
            AND id_cuenta_bancaria_destino IS NOT NULL
            AND id_billetera_destino       IS NULL)
        OR
        (modo_entrega = 'BILLETERA_DIGITAL'
            AND id_sucursal_destino       IS NULL
            AND id_cuenta_bancaria_destino IS NULL
            AND id_billetera_destino       IS NOT NULL)
    )
);

-- Índices optimizados
CREATE INDEX idx_remesas_empresa_estado    ON remesas (id_empresa, estado);
CREATE INDEX idx_remesas_beneficiario      ON remesas (id_beneficiario);
CREATE INDEX idx_remesas_remitente         ON remesas (id_remitente);
CREATE INDEX idx_remesas_created_at        ON remesas (created_at);
CREATE INDEX idx_remesas_sucursal_destino  ON remesas (id_sucursal_destino);

-- ---------------------------------------------------------------------
-- 9. MOVIMIENTOS_CAJA (Egresos e Ingresos varios: refrigerio, alquiler, etc.)
-- ---------------------------------------------------------------------
CREATE TYPE tipo_movimiento_caja AS ENUM ('INGRESO', 'EGRESO');

CREATE TABLE movimientos_caja (
    id_movimiento   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_caja         UUID NOT NULL REFERENCES cajas(id_caja) ON DELETE CASCADE,
    tipo            tipo_movimiento_caja NOT NULL,
    concepto        VARCHAR(100) NOT NULL, -- Ej: 'Alquiler', 'Refrigerio', 'Articulos de Limpieza'
    monto           DECIMAL(10,2) NOT NULL,
    referencia      VARCHAR(150),          -- Número de boleta/recibo o detalles extra
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_movimientos_caja_caja ON movimientos_caja (id_caja);

-- ---------------------------------------------------------------------
-- 10. OPERACIONES_AGENTE (Depósitos y retiros multibanco del Agente)
-- ---------------------------------------------------------------------
CREATE TYPE tipo_operacion_agente AS ENUM ('DEPOSITO', 'RETIRO');
CREATE TYPE medio_pago_agente      AS ENUM ('EFECTIVO', 'CUENTA_BANCARIA');

CREATE TABLE operaciones_agente (
    id_operacion    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_caja         UUID NOT NULL REFERENCES cajas(id_caja) ON DELETE RESTRICT,
    id_cliente      UUID NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,
    id_agente       UUID NOT NULL REFERENCES agentes(id_agente) ON DELETE RESTRICT, -- Agente involucrado
    
    tipo            tipo_operacion_agente NOT NULL,
    medio_pago      medio_pago_agente NOT NULL,
    
    monto           DECIMAL(10,2) NOT NULL,
    comision_agente DECIMAL(10,2) NOT NULL DEFAULT 0,
    nro_operaciones INTEGER NOT NULL DEFAULT 0, 
    cuenta_destino  VARCHAR(50) NULL, -- Cuenta del banco externo a donde va el depósito/retiro
    
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_operaciones_agente_caja ON operaciones_agente (id_caja);
CREATE INDEX idx_operaciones_agente_cli  ON operaciones_agente (id_cliente);

-- =====================================================================
-- CONTROL DE CUENTAS EMPRESA (Saldos y Movimientos)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 10.1. TIPOS DE MOVIMIENTO CUENTA
-- ---------------------------------------------------------------------
CREATE TYPE naturaleza_movimiento AS ENUM ('INGRESO', 'EGRESO');

CREATE TABLE tipos_movimiento_cuenta (
    id_tipo_movimiento UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre             VARCHAR(100) NOT NULL, -- Ej: 'TRASLADO_EFECTIVO', 'RECEPCION_CUENTA', 'RETIRO', 'OTROS'
    naturaleza         naturaleza_movimiento NOT NULL,
    activo             BOOLEAN NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 10.2. MOVIMIENTOS_CUENTA_EMPRESA (Libro Mayor / Ledger)
-- ---------------------------------------------------------------------
CREATE TABLE movimientos_cuenta_empresa (
    id_movimiento_cuenta   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_cuenta_empresa      UUID NOT NULL REFERENCES cuentas_empresa(id_cuenta_empresa) ON DELETE RESTRICT,
    id_tipo_movimiento     UUID NOT NULL REFERENCES tipos_movimiento_cuenta(id_tipo_movimiento) ON DELETE RESTRICT,
    
    monto                  DECIMAL(10,2) NOT NULL,
    motivo                 VARCHAR(255) NOT NULL, -- Glosa o detalle
    
    id_remesa              UUID NULL REFERENCES remesas(id_remesa) ON DELETE SET NULL,
    id_cuenta_contrapartida UUID NULL REFERENCES cuentas_empresa(id_cuenta_empresa) ON DELETE SET NULL,
    
    id_empleado_registro   UUID NOT NULL REFERENCES empleados(id_empleado) ON DELETE RESTRICT,
    numero_operacion       VARCHAR(100),
    fecha_movimiento       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_movimientos_cta_emp ON movimientos_cuenta_empresa (id_cuenta_empresa);
CREATE INDEX idx_movimientos_cta_fecha ON movimientos_cuenta_empresa (fecha_movimiento);

-- ---------------------------------------------------------------------
-- 10.3. CUENTAS_EMPRESA_SALDOS_DIARIOS (Control Global Diario)
-- ---------------------------------------------------------------------
CREATE TYPE estado_saldo_diario AS ENUM ('ABIERTO', 'CERRADO');

CREATE TABLE cuentas_empresa_saldos_diarios (
    id_saldo_diario    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_cuenta_empresa  UUID NOT NULL REFERENCES cuentas_empresa(id_cuenta_empresa) ON DELETE RESTRICT,
    fecha              DATE NOT NULL,
    
    saldo_apertura     DECIMAL(10,2) NOT NULL DEFAULT 0,
    saldo_cierre       DECIMAL(10,2) NULL,
    diferencia         DECIMAL(10,2) NULL,
    
    estado             estado_saldo_diario NOT NULL DEFAULT 'ABIERTO',
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cuenta_empresa_fecha UNIQUE (id_cuenta_empresa, fecha)
);
CREATE INDEX idx_saldos_diarios_cta ON cuentas_empresa_saldos_diarios (id_cuenta_empresa, fecha);

-- =====================================================================
-- MÓDULO DE FACTURACIÓN
-- =====================================================================

-- ---------------------------------------------------------------------
-- TIPOS ENUM - Facturación
-- ---------------------------------------------------------------------
CREATE TYPE tipo_comprobante   AS ENUM ('FACTURA', 'BOLETA', 'NOTA_CREDITO');
CREATE TYPE estado_comprobante AS ENUM ('EMITIDO', 'ANULADO');

-- ---------------------------------------------------------------------
-- 11. SERIES_COMPROBANTES (Series por sucursal y tipo de comprobante)
--     Cada sucursal maneja sus propias series:
--       Ej: Sucursal Lima → F001, B001; Sucursal Arequipa → F002, B002
-- ---------------------------------------------------------------------
CREATE TABLE series_comprobantes (
    id_serie         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_empresa       UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE CASCADE,
    id_sucursal      UUID NOT NULL REFERENCES sucursales(id_sucursal) ON DELETE CASCADE,
    tipo             tipo_comprobante NOT NULL,
    serie            VARCHAR(10) NOT NULL,       -- Ej: 'F001', 'B001', 'NC01'
    ultimo_numero    INTEGER NOT NULL DEFAULT 0,  -- Correlativo actual; se incrementa al emitir
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    created_by       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    updated_by       UUID NULL REFERENCES empleados(id_empleado) ON DELETE SET NULL,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_serie_sucursal_tipo UNIQUE (id_sucursal, tipo, serie)
);
COMMENT ON TABLE series_comprobantes IS 'Series de comprobantes de pago asignadas por sucursal y tipo.';

-- ---------------------------------------------------------------------
-- 12. COMPROBANTES (Cabecera: Factura, Boleta o Nota de Crédito)
-- ---------------------------------------------------------------------
CREATE TABLE comprobantes (
    id_comprobante   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_serie         UUID NOT NULL REFERENCES series_comprobantes(id_serie) ON DELETE RESTRICT,
    numero           INTEGER NOT NULL,            -- Correlativo dentro de la serie

    id_empresa       UUID NOT NULL REFERENCES empresas(id_empresa) ON DELETE RESTRICT,
    id_sucursal      UUID NOT NULL REFERENCES sucursales(id_sucursal) ON DELETE RESTRICT,
    id_empleado      UUID NOT NULL REFERENCES empleados(id_empleado) ON DELETE RESTRICT,
    id_caja          UUID NULL REFERENCES cajas(id_caja) ON DELETE RESTRICT,
    id_cliente       UUID NOT NULL REFERENCES clientes(id_cliente) ON DELETE RESTRICT,

    tipo             tipo_comprobante NOT NULL,
    fecha_emision    TIMESTAMP NOT NULL DEFAULT NOW(),

    -- Datos fiscales del cliente (snapshot al momento de emitir)
    cliente_tipo_doc   tipo_documento_cliente NOT NULL,
    cliente_num_doc    VARCHAR(20) NOT NULL,
    cliente_nombre     VARCHAR(200) NOT NULL,
    cliente_direccion  VARCHAR(200),

    subtotal         DECIMAL(10,2) NOT NULL DEFAULT 0,
    igv              DECIMAL(10,2) NOT NULL DEFAULT 0,  -- 18% en Perú
    total            DECIMAL(10,2) NOT NULL DEFAULT 0,
    moneda           CHAR(3) NOT NULL DEFAULT 'PEN',

    -- Nota de crédito: referencia al comprobante original que se anula/modifica
    id_comprobante_ref UUID NULL REFERENCES comprobantes(id_comprobante) ON DELETE RESTRICT,
    motivo_nota        VARCHAR(255),  -- Solo para notas de crédito

    estado           estado_comprobante NOT NULL DEFAULT 'EMITIDO',
    observaciones    VARCHAR(255),

    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_comprobante_serie_numero UNIQUE (id_serie, numero),

    -- Si es NOTA_CREDITO debe tener referencia; si no, la referencia debe ser NULL
    CONSTRAINT chk_comprobante_nota_credito CHECK (
        (tipo = 'NOTA_CREDITO' AND id_comprobante_ref IS NOT NULL)
        OR
        (tipo <> 'NOTA_CREDITO' AND id_comprobante_ref IS NULL)
    )
);
CREATE INDEX idx_comprobantes_empresa    ON comprobantes (id_empresa);
CREATE INDEX idx_comprobantes_sucursal   ON comprobantes (id_sucursal);
CREATE INDEX idx_comprobantes_cliente    ON comprobantes (id_cliente);
CREATE INDEX idx_comprobantes_fecha      ON comprobantes (fecha_emision);
CREATE INDEX idx_comprobantes_serie      ON comprobantes (id_serie);
COMMENT ON TABLE comprobantes IS 'Cabecera de comprobantes de pago: facturas, boletas y notas de crédito.';

-- ---------------------------------------------------------------------
-- 13. COMPROBANTE_DETALLE (Líneas de detalle del comprobante)
-- ---------------------------------------------------------------------
CREATE TABLE comprobante_detalle (
    id_detalle       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_comprobante   UUID NOT NULL REFERENCES comprobantes(id_comprobante) ON DELETE CASCADE,

    -- Origen de la línea (opcional, para trazabilidad)
    id_remesa        UUID NULL REFERENCES remesas(id_remesa) ON DELETE RESTRICT,
    id_operacion     UUID NULL REFERENCES operaciones_agente(id_operacion) ON DELETE RESTRICT,

    descripcion      VARCHAR(200) NOT NULL,   -- Ej: 'Comisión por envío de remesa', 'Comisión por depósito BCP'
    cantidad         DECIMAL(10,2) NOT NULL DEFAULT 1,
    precio_unitario  DECIMAL(10,2) NOT NULL DEFAULT 0,
    subtotal         DECIMAL(10,2) NOT NULL DEFAULT 0,  -- cantidad * precio_unitario

    created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_comprobante_detalle_comp ON comprobante_detalle (id_comprobante);
COMMENT ON TABLE comprobante_detalle IS 'Líneas de detalle de cada comprobante emitido.';

-- =====================================================================
-- REGLAS DE NEGOCIO
-- =====================================================================

-- ---------------------------------------------------------------------
-- REGLA: "SOLO COBRA EL BENEFICIARIO"
-- ---------------------------------------------------------------------
-- Al retirar de la Sucursal B (modo_entrega = 'EFECTIVO'), el cajero debe
-- verificar que el documento de identidad del beneficiario coincida exactamente
-- con el numero_documento del id_beneficiario asignado en la remesa.
--
-- Consulta recomendada para validación del cajero en Sucursal B:
--
-- SELECT r.id_remesa, r.monto_a_entregar, r.moneda, c.nombres, c.apellidos, c.numero_documento
-- FROM remesas r
-- JOIN clientes c ON r.id_beneficiario = c.id_cliente
-- WHERE r.codigo_control = :codigo_control
--   AND r.id_sucursal_destino = :id_sucursal_destino_b
--   AND r.estado = 'REGISTRADO'
--   AND r.modo_entrega = 'EFECTIVO';

-- ---------------------------------------------------------------------
-- REGLA: EMISIÓN AUTOMÁTICA DE COMPROBANTE
-- ---------------------------------------------------------------------
-- Al registrar una remesa o una operación de agente, el backend debe:
--   1. Determinar el tipo de comprobante según el documento del cliente:
--      - RUC → FACTURA
--      - DNI / CE / PASAPORTE → BOLETA
--   2. Obtener la serie activa correspondiente de series_comprobantes.
--   3. Incrementar ultimo_numero y crear la cabecera en comprobantes.
--   4. Crear la línea de detalle en comprobante_detalle con la comisión cobrada.
-- =====================================================================
