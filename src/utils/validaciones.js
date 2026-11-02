/**
 * Utilidades de validación con Expresiones Regulares (Regex)
 */

// Valida que el DNI sea numérico y tenga exactamente 8 caracteres
export const isValidDNI = (dni) => {
  const dniRegex = /^\d{8}$/
  return dniRegex.test(dni)
}

// Permite evaluar en tiempo real la construcción de un DNI (solo dígitos, máximo 8)
export const isPartialDNI = (val) => {
  const regex = /^\d{0,8}$/
  return regex.test(val)
}

// Validaciones para Documentos (DNI, CE, RUC)
export const isValidDocumento = (doc) => {
  const docRegex = /^[a-zA-Z0-9]{8,15}$/
  return docRegex.test(doc)
}

export const isPartialDocumento = (val) => {
  const regex = /^[a-zA-Z0-9]{0,15}$/
  return regex.test(val)
}

// Validaciones para búsqueda por nombres/apellidos (min 2 chars)
export const isValidSearchName = (name) => {
  return name.trim().length >= 2
}

export const isPartialSearchName = (val) => {
  const regex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]*$/
  return regex.test(val)
}

// Valida que el código del empleado contenga solo letras, números, guiones y guiones bajos.
// No permite espacios al inicio o final, ni permite guiones al inicio/final. (Longitud máxima 20)
export const isValidEmployeeCode = (code) => {
  const codeRegex = /^[a-zA-Z0-9](?:[a-zA-Z0-9\-_]{0,18}[a-zA-Z0-9])?$/
  return codeRegex.test(code)
}

// Valida que el formato del correo electrónico sea válido
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// Valida que nombres/apellidos tengan solo letras (incluyendo tildes/ñ), números y espacios intermedios (sin espacios al inicio ni al final)
export const isValidNameOrLastName = (val) => {
  const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ0-9]+( [a-zA-ZáéíóúÁÉÍÓÚñÑ0-9]+)*$/
  return nameRegex.test(val)
}

// Valida teléfono: solo números  (sin espacios)
export const isValidPhone = (phone) => {
  // const phoneRegex = /^[a-zA-Z0-9-]+$/
  const phoneRegex = /^\d{9,12}$/
  return phoneRegex.test(phone)
}

// Valida dirección: solo letras, números y los caracteres especiales: - / . : # ° (sin espacios)
export const isValidAddress = (address) => {
  const addressRegex = /^[a-zA-Z0-9]+( [a-zA-Z0-9]+)*$/
  return addressRegex.test(address)
}

// Valida cargo: solo letras y números (sin espacios)
export const isValidCargo = (cargo) => {
  const cargoRegex = /^[a-zA-Z0-9]+$/
  return cargoRegex.test(cargo)
}

// Valida que el salario sea un número válido (enteros o decimales, sin caracteres especiales)
export const isValidSalario = (salario) => {
  const salarioRegex = /^[0-9]+(\.[0-9]+)?$/
  return salarioRegex.test(salario)
}
// Permite evaluar en tiempo real la construcción de un número entero o decimal
export const isPartialSalario = (val) => {
  const regex = /^[0-9]*\.?[0-9]*$/
  return regex.test(val)
}

// Permite evaluar en tiempo real la construcción del código alfanumérico (máximo 20 caracteres)
export const isPartialEmployeeCode = (val) => {
  const regex = /^(?:[a-zA-Z0-9][a-zA-Z0-9\-_]{0,19})?$/
  return regex.test(val)
}

// Permite evaluar en tiempo real la construcción del nombre (incluyendo tildes y ñ)
export const isPartialNameOrLastName = (val) => {
  const regex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ0-9 ]*$/
  return regex.test(val)
}

// Permite evaluar en tiempo real la construcción de la dirección
export const isPartialAddress = (val) => {
  const regex = /^[a-zA-Z0-9 \-\/\.\:\#\°]*$/
  return regex.test(val)
}

// Permite evaluar en tiempo real la construcción de un teléfono (solo dígitos, máximo 12)
export const isPartialPhone = (val) => {
  const regex = /^\d{0,12}$/
  return regex.test(val)
}

// Valida un teléfono de exactamente 9 dígitos (para billeteras)
export const isValidPhone9 = (val) => {
  const regex = /^\d{9}$/
  return regex.test(val)
}

// Permite evaluar en tiempo real un teléfono de exactamente 9 dígitos
export const isPartialPhone9 = (val) => {
  const regex = /^\d{0,9}$/
  return regex.test(val)
}

// Valida que el RUC sea numérico y tenga exactamente 11 caracteres
export const isValidRUC = (ruc) => {
  const rucRegex = /^\d{11}$/
  return rucRegex.test(ruc)
}

// Permite evaluar en tiempo real la construcción de un RUC (solo dígitos, máximo 11)
export const isPartialRUC = (val) => {
  const regex = /^\d{0,11}$/
  return regex.test(val)
}

// Valida número de cuenta: solo números y guiones, mínimo 10, máximo 30
export const isValidCuenta = (cuenta) => {
  const cuentaRegex = /^[0-9-]{10,30}$/
  return cuentaRegex.test(cuenta)
}

// Permite evaluar en tiempo real la construcción de la cuenta (números y guiones, máximo 30)
export const isPartialCuenta = (val) => {
  const regex = /^[0-9-]{0,30}$/
  return regex.test(val)
}
// Permite evaluar en tiempo real la construcción de un dígito verificador (solo 1 número)
export const isPartialDigitoVerificador = (val) => {
  const regex = /^\d{0,1}$/
  return regex.test(val)
}

// Permite evaluar en tiempo real un número de operación bancaria (solo números)
export const isPartialNumeroOperacion = (val) => {
  const regex = /^\d*$/
  return regex.test(val)
}

// Valida que el número de operación bancaria contenga solo dígitos si se proporciona
export const isValidNumeroOperacion = (val) => {
  if (val === null || val === undefined || val === '') return true
  const regex = /^\d+$/
  return regex.test(val)
}

// Permite evaluar nombres de bancos (letras, números, espacios y guiones)
export const isPartialBankName = (val) => {
  const regex = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ \-]*$/
  return regex.test(val)
}

// Permite evaluar abreviaturas de bancos (letras, números y guiones, sin espacios)
export const isPartialBankAbrev = (val) => {
  const regex = /^[a-zA-Z0-9\-]*$/
  return regex.test(val)
}

// Permite evaluar en tiempo real nombres de agentes (letras, números, espacios y guiones)
export const isPartialAgentName = (val) => {
  const regex = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ \-]*$/
  return regex.test(val)
}

// Valida que nombres de agentes tengan formato válido al guardar
export const isValidAgentName = (val) => {
  const regex = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]+([ \-][a-zA-Z0-9áéíóúÁÉÍÓÚñÑ]+)*$/
  return regex.test(val)
}

// Permite evaluar en tiempo real nombres de transacciones (letras, números, espacios, guiones, <, >, paréntesis)
export const isPartialTransactionName = (val) => {
  const regex = /^[A-Z0-9áéíóúÁÉÍÓÚñÑ \-\<\>\(\)]*$/
  return regex.test(val)
}

// Valida que nombres de transacciones no tengan espacios al inicio o final
export const isValidTransactionName = (val) => {
  const regex = /^[A-Z0-9áéíóúÁÉÍÓÚñÑ\-\<\>\(\)]+([ ][A-Z0-9áéíóúÁÉÍÓÚñÑ\-\<\>\(\)]+)*$/
  return regex.test(val)
}

// Convierte el texto a mayúsculas
export const toUpperCaseText = (val) => {
  if (typeof val !== 'string') return val
  // Sanitizar: Reemplazar saltos de línea y tabulaciones (comunes al pegar) por espacios normales
  const sanitizedVal = val.replace(/[\n\r\t]+/g, ' ')
  return sanitizedVal.toUpperCase()
}

// Formatea el valor numérico al estilo ATM (Cajero Automático) con S/. y comas
export const formatATM = (val, prefix = 'S/. ') => {
  if (val === null || val === undefined || val === '') return ''
  // Extraemos solo los dígitos
  const digits = String(val).replace(/\D/g, '')
  if (digits.length === 0) return ''
  // Convertimos a número dividiendo entre 100 para obtener los dos decimales
  const amount = parseInt(digits, 10) / 100
  return prefix + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Formatea un número o monto decimal al formato estándar de Soles: S/. 1,944.57
export const formatMoneySoles = (val) => {
  const num = Number(val) || 0
  const isNegative = num < 0
  const formatted = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${isNegative ? '-' : ''}S/. ${formatted}`
}


// ----------------------------------------------------------------------------
// Funciones Genéricas de Permisos y Utilidades de Fecha
// ----------------------------------------------------------------------------

/**
 * Valida si un rol de usuario está dentro de los roles permitidos.
 * @param {string} rolUsuario - El rol actual del usuario (ej: 'CAJERO', 'ADMIN')
 * @param {Array} rolesPermitidos - Arreglo de roles permitidos (ej: ['ADMIN', 'SUPERVISOR'])
 * @returns {boolean} true si el usuario tiene permiso, false en caso contrario
 */
export const tienePermiso = (rolUsuario, rolesPermitidos = []) => {
  if (!rolUsuario) return false;
  return rolesPermitidos.includes(rolUsuario.toUpperCase());
};

/**
 * Retorna la fecha actual estrictamente en la zona horaria de Lima (América/Lima).
 * Esto evita problemas donde la fecha del navegador del usuario cause un desfase
 * por configuraciones locales o de UTC.
 * @returns {string} Fecha en formato 'YYYY-MM-DD'
 */
export const getFechaActualLima = () => {
  const options = { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' };
  // Usamos 'en-CA' para forzar el formato YYYY-MM-DD que requieren los inputs type="date"
  const formatter = new Intl.DateTimeFormat('en-CA', options);
  const parts = formatter.formatToParts(new Date());
  const year = parts.find(p => p.type === 'year').value;
  const month = parts.find(p => p.type === 'month').value;
  const day = parts.find(p => p.type === 'day').value;
  return `${year}-${month}-${day}`;
};

// ----------------------------------------------------------------------------
// Utilidades de Facturación y Precisión Monetaria (MOD-16 — RN-FIN-01, RN-FAC-09 a RN-FAC-25)
// ----------------------------------------------------------------------------

/**
 * Valida un número de RUC peruano con las reglas oficiales de SUNAT (RN-FAC-09):
 * 1. Exactamente 11 dígitos numéricos.
 * 2. Prefijo válido: 10, 15, 16, 17 o 20.
 * 3. Dígito verificador mediante algoritmo Módulo 11 (pesos 5,4,3,2,7,6,5,4,3,2).
 * @param {string|number} ruc
 * @returns {boolean}
 */
export const validarRucModulo11 = (ruc) => {
  const clean = String(ruc ?? '').trim()
  if (!/^\d{11}$/.test(clean)) return false

  const prefijo = clean.substring(0, 2)
  if (!['10', '15', '16', '17', '20'].includes(prefijo)) return false

  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  let suma = 0
  for (let i = 0; i < 10; i += 1) {
    suma += parseInt(clean.charAt(i), 10) * pesos[i]
  }

  const resto = 11 - (suma % 11)
  const digitoCalculado = resto === 10 ? 0 : resto === 11 ? 1 : resto
  const digitoRuc = parseInt(clean.charAt(10), 10)

  return digitoCalculado === digitoRuc
}

/**
 * Convierte cualquier valor numérico a centavos enteros para evitar errores de punto flotante (RN-FIN-01).
 * @param {number|string} monto
 * @returns {number} Entero en centavos
 */
export const aCentavosEnteros = (monto) => {
  const parsed = Number(monto)
  if (!Number.isFinite(parsed)) return 0
  return Math.round(parsed * 100)
}

/**
 * Convierte centavos enteros a número decimal con 2 decimales exactos (RN-FIN-01).
 * @param {number} centavos
 * @returns {number}
 */
export const deCentavosAMonto = (centavos) => {
  const intCents = Math.round(Number(centavos) || 0)
  return Number((intCents / 100).toFixed(2))
}

/**
 * Calcula el desglose tributario de un comprobante operando en centavos enteros (RN-FIN-01, RN-FAC-12 a RN-FAC-14).
 * Garantiza que montoGravado + montoExonerado + montoInafecto + totalIgv === montoTotal al céntimo exacto.
 * @param {number|string} montoTotal - Comisión de la remesa (IGV incluido)
 * @param {string} tipoAfectacion - '10' (Gravado), '20' (Exonerado), '30' (Inafecto)
 * @param {number|string} porcentajeIgv - Porcentaje de IGV (ej. 18.00)
 * @param {boolean} esFiscal - false para Ticket / Nota de venta interna (código SUNAT '00')
 */
export const calcularDesgloseTributario = (
  montoTotal,
  tipoAfectacion = '10',
  porcentajeIgv = 18.0,
  esFiscal = true,
) => {
  const totalCents = Math.max(0, aCentavosEnteros(montoTotal))
  const tasaIgv = Math.max(0, deCentavosAMonto(aCentavosEnteros(porcentajeIgv ?? 18)))
  const afectacionEfectiva = !esFiscal ? '30' : String(tipoAfectacion || '10').trim()

  let gravadoCents = 0
  let exoneradoCents = 0
  let inafectoCents = 0
  let igvCents = 0
  let porcentajeEfectivo = 0

  if (!esFiscal || afectacionEfectiva === '30') {
    inafectoCents = totalCents
  } else if (afectacionEfectiva === '20') {
    exoneradoCents = totalCents
  } else {
    porcentajeEfectivo = tasaIgv
    const factor = 1 + porcentajeEfectivo / 100
    gravadoCents = Math.round(totalCents / factor)
    igvCents = totalCents - gravadoCents
  }

  const subtotalCents = afectacionEfectiva === '10' && esFiscal ? gravadoCents : totalCents

  return {
    montoTotal: deCentavosAMonto(totalCents),
    montoGravado: deCentavosAMonto(gravadoCents),
    montoExonerado: deCentavosAMonto(exoneradoCents),
    montoInafecto: deCentavosAMonto(inafectoCents),
    totalIgv: deCentavosAMonto(igvCents),
    valorUnitario: deCentavosAMonto(subtotalCents),
    subtotal: deCentavosAMonto(subtotalCents),
    porcentajeIgv: porcentajeEfectivo,
    tipoAfectacion: afectacionEfectiva,
  }
}

/**
 * Formatea un importe monetario según la divisa ('PEN' -> 'S/ 0.00', 'USD' -> '$ 0.00') (RN-FIN-01, RN-FAC-15).
 * @param {number|string} val
 * @param {string} moneda - 'PEN' o 'USD'
 * @returns {string}
 */
export const formatMoneyDivisa = (val, moneda = 'PEN') => {
  const cents = aCentavosEnteros(val)
  const isNegative = cents < 0
  const absAmount = Math.abs(cents) / 100
  const formatted = absAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const symbol = String(moneda || 'PEN').toUpperCase() === 'USD' ? '$' : 'S/'
  return `${isNegative ? '-' : ''}${symbol} ${formatted}`
}

/**
 * Construye la cadena estándar de SUNAT para el código QR de representación impresa (RN-FAC-25):
 * RUC_EMISOR|TIPO_CPE|SERIE|CORRELATIVO|IGV|TOTAL|FECHA_EMISION|TIPO_DOC_CLIENTE|NUM_DOC_CLIENTE|
 * @param {Object} comprobante
 * @param {Object} empresa
 * @returns {string}
 */
export const construirCadenaQrSunat = (comprobante = {}, empresa = {}) => {
  const rucEmisor = String(empresa?.ruc || comprobante?.empresa_ruc || '').trim()
  const codigoSunat = String(comprobante?.codigo_sunat || '00').trim()
  const serie = String(comprobante?.serie || '').trim()
  const correlativo = String(comprobante?.correlativo || '').trim()
  const igv = deCentavosAMonto(aCentavosEnteros(comprobante?.total_igv || 0)).toFixed(2)
  const total = deCentavosAMonto(aCentavosEnteros(comprobante?.monto_total || 0)).toFixed(2)
  const fechaEmision = String(comprobante?.fecha_emision || '').trim()

  const mapDocSunat = {
    RUC: '6',
    DNI: '1',
    CE: '4',
    PASAPORTE: '7',
  }
  const tipoDocRaw = String(comprobante?.cliente_tipo_documento || '').toUpperCase().trim()
  const tipoDocCodigo = mapDocSunat[tipoDocRaw] || '0'
  const numDocCliente = String(comprobante?.cliente_numero_documento || '-').trim()

  return `${rucEmisor}|${codigoSunat}|${serie}|${correlativo}|${igv}|${total}|${fechaEmision}|${tipoDocCodigo}|${numDocCliente}|`
}
