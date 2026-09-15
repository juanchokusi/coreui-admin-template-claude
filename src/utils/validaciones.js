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

// Valida que el código del empleado contenga solo letras y números (sin espacios ni caracteres especiales)
export const isValidEmployeeCode = (code) => {
  const codeRegex = /^[a-zA-Z0-9]+$/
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

// Permite evaluar en tiempo real la construcción del código alfanumérico
export const isPartialEmployeeCode = (val) => {
  const regex = /^[a-zA-Z0-9]*$/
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
// Convierte el texto a mayúsculas
export const toUpperCaseText = (val) => {
  if (typeof val !== 'string') return val
  // Sanitizar: Reemplazar saltos de línea y tabulaciones (comunes al pegar) por espacios normales
  const sanitizedVal = val.replace(/[\n\r\t]+/g, ' ')
  return sanitizedVal.toUpperCase()
}

// Formatea el valor numérico al estilo ATM (Cajero Automático) con S/. y comas
export const formatATM = (val) => {
  if (val === null || val === undefined || val === '') return ''
  // Extraemos solo los dígitos
  const digits = String(val).replace(/\D/g, '')
  if (digits.length === 0) return ''
  // Convertimos a número dividiendo entre 100 para obtener los dos decimales
  const amount = parseInt(digits, 10) / 100
  return 'S/. ' + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
