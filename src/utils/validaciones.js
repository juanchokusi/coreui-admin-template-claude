/**
 * Utilidades de validación con Expresiones Regulares (Regex)
 */

// Valida que el DNI sea numérico y tenga exactamente 8 caracteres
export const isValidDNI = (dni) => {
  const dniRegex = /^\d{8}$/
  return dniRegex.test(dni)
}

// Valida que el código del empleado contenga solo letras y números (sin espacios ni caracteres especiales)
export const isValidEmployeeCode = (code) => {
  const codeRegex = /^[a-zA-Z0-9]+$/
  return codeRegex.test(code)
}
