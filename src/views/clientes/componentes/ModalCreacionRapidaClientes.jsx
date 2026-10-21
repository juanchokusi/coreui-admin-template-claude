import React, { useState, useEffect } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CForm,
  CFormInput,
  CFormSelect,
  CRow,
  CCol,
  CSpinner,
} from '@coreui/react'

import {
  isPartialDNI,
  isPartialRUC,
  isPartialNameOrLastName,
  isPartialPhone,
  isPartialPhone9,
  isValidPhone9,
  isPartialCuenta,
  isValidCuenta,
  isValidDNI,
  isValidNameOrLastName,
  isPartialDigitoVerificador,
} from '../../../utils/validaciones'

import { guardarCliente } from '../../../services/clientesService'
import { cuentaClienteService } from '../../../services/cuentaClienteServices'
import { billeteraService } from '../../../services/billeteraServices'
import { useSession } from '../../../hooks/useSession'
import { supabase } from '../../../services/supabase'
import LogoBilletera from '../../../components/common/LogoBilletera'
import { bancoService } from '../../../services/bancoServices'
import { toUpperCaseText } from '../../../utils/validaciones'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'

const ModalCreacionRapidaCliente = ({ visible, setVisible, onGuardar, clienteExistente }) => {
  // Estados para cada campo del formulario
  const { token } = useSession() // Obtenemos el token de la sesión

  // 1. Datos principales
  const [tipoDocumento, setTipoDocumento] = useState('DNI')
  const [numeroDocumento, setNumeroDocumento] = useState('')
  const [digitoVerificador, setDigitoVerificador] = useState('')
  const [nombres, setNombres] = useState('')
  const [apellidos, setApellidos] = useState('')

  // 2. Listas de Billeteras y Cuentas
  const [bancosList, setBancosList] = useState([])
  const [billeterasList, setBilleterasList] = useState([])
  const [billeteras, setBilleteras] = useState([])
  const [cuentas, setCuentas] = useState([])

  // 3. Estados temporales (para mientras el usuario escribe y antes de pulsar "Agregar")
  const [tempBilletera, setTempBilletera] = useState({ numero_telefono: '', id_billetera: '' })
  const [tempCuenta, setTempCuenta] = useState({ numero_cuenta: '', id_banco: '' })

  const [billeteraDuplicada, setBilleteraDuplicada] = useState(false)
  const [cuentaDuplicada, setCuentaDuplicada] = useState(false)
  const [isCheckingBilletera, setIsCheckingBilletera] = useState(false)
  const [isCheckingCuenta, setIsCheckingCuenta] = useState(false)

  const [errorMensaje, setErrorMensaje] = useState('')
  const [cargando, setCargando] = useState(false)
  // Cargar lista de bancos y billeteras cuando el componente se monta
  useEffect(() => {
    async function fetchListas() {
      try {
        const bancos = await bancoService.listarBancosActivos(token)
        if (bancos) setBancosList(bancos)
      } catch (errBancos) {
        console.error('Error al cargar bancos:', errBancos)
      }

      try {
        const bill = await billeteraService.listarBilleterasActivas(token)
        if (bill) setBilleterasList(bill)
      } catch (errBill) {
        console.error('Error al cargar billeteras:', errBill)
      }
    }
    fetchListas()
  }, [token])

  // Cargar datos del cliente si estamos en modo edición
  useEffect(() => {
    if (clienteExistente && visible) {
      setTipoDocumento(clienteExistente.tipo_documento || 'DNI')
      setNumeroDocumento(clienteExistente.numero_documento || '')
      setDigitoVerificador(clienteExistente.digito_verificador || '')
      setNombres(clienteExistente.nombres || clienteExistente.razon_social || '')
      setApellidos(clienteExistente.apellidos || '')

      setBilleteras(
        clienteExistente.billeteras
          ? clienteExistente.billeteras.map((b) => ({
              id_billetera: b.id_billetera,
              numero_telefono: b.numero_telefono,
              banco: b.nombre_billetera,
              nombre_billetera: b.nombre_billetera,
              logo_url: b.logo_url,
            }))
          : [],
      )

      setCuentas(
        clienteExistente.cuentas
          ? clienteExistente.cuentas.map((c) => ({
              id_cuenta: c.id_cuenta,
              numero_cuenta: c.numero_cuenta,
              banco: c.abreviatura_banco,
              id_banco: c.id_banco,
            }))
          : [],
      )
    } else if (!clienteExistente && visible) {
      setTipoDocumento('DNI')
      setNumeroDocumento('')
      setDigitoVerificador('')
      setNombres('')
      setApellidos('')
      setBilleteras([])
      setCuentas([])
    }

    if (!visible) {
      setBilleteraDuplicada(false)
      setCuentaDuplicada(false)
      setIsCheckingBilletera(false)
      setIsCheckingCuenta(false)
      setTempBilletera({ numero_telefono: '', id_billetera: '' })
      setTempCuenta({ numero_cuenta: '', id_banco: '' })
      setErrorMensaje('')
    }
  }, [clienteExistente, visible])
  const handleGuardar = async () => {
    // 1. Limpiamos cualquier error previo
    setErrorMensaje('')

    // 2. Validaciones finales obligatorias
    if (!numeroDocumento) {
      setErrorMensaje('El número de documento es obligatorio.')
      return
    }

    if (tipoDocumento === 'DNI' && numeroDocumento.length !== 8) {
      setErrorMensaje('El DNI debe tener exactamente 8 dígitos.')
      return
    }
    if (tipoDocumento === 'RUC' && numeroDocumento.length !== 11) {
      setErrorMensaje('El RUC debe tener exactamente 11 dígitos.')
      return
    }
    if (!nombres || nombres.trim() === '') {
      setErrorMensaje(
        tipoDocumento === 'RUC'
          ? 'La razón social (en campo Nombres) es obligatoria.'
          : 'Los nombres son obligatorios.',
      )
      return
    }

    try {
      setCargando(true)

      // 3. Transformamos nuestros estados al formato que espera "guardarCliente"
      const esJuridica = tipoDocumento === 'RUC'
      const datosCliente = {
        id_cliente: clienteExistente ? clienteExistente.id_cliente : null,
        tipo_cliente: esJuridica ? 'JURIDICA' : 'NATURAL',
        tipo_documento: tipoDocumento,
        numero_documento: numeroDocumento,
        digito_verificador: digitoVerificador || null,
        nombres: esJuridica ? null : nombres,
        apellidos: esJuridica ? null : apellidos,
        razon_social: esJuridica ? nombres : null, // Si es RUC, asume el campo Nombres como Razón Social
        billeteras: billeteras,
        cuentas: cuentas,
      }

      // 4. Llamamos al servicio de Supabase
      const resultado = await guardarCliente(datosCliente, token)

      if (resultado.exito) {
        // Armamos el objeto completo para que el BuscadorCliente pueda leerlo y mostrarlo
        const clienteCreado = {
          id_cliente: resultado.data, // Asumimos que el SP devuelve el ID
          tipo_documento: tipoDocumento,
          numero_documento: numeroDocumento,
          nombres: nombres,
          apellidos: apellidos,
          razon_social: esJuridica ? nombres : null,
          billeteras: billeteras.map((b) => ({
            id_billetera_digital: 'temp-bill-' + Math.random(), // ID temporal para que React no falle
            id_billetera: b.id_billetera, // Mantenemos el ID real de la billetera (tipo billetera)
            numero_telefono: b.numero_telefono,
            nombre_billetera: b.banco,
          })),
          cuentas: cuentas.map((c) => ({
            id_cuenta_cliente: 'temp-cta-' + Math.random(),
            id_banco: c.id_banco, // ID real del banco
            numero_cuenta: c.numero_cuenta,
            abreviatura_banco: c.banco,
          })),
        }
        // Si el padre nos pasó la función, le enviamos el objeto completo
        if (onGuardar) {
          onGuardar(clienteCreado)
        }

        // Limpiamos todo al terminar
        setNumeroDocumento('')
        setDigitoVerificador('')
        setNombres('')
        setApellidos('')
        setBilleteras([])
        setCuentas([])
        setVisible(false)
      } else {
        setErrorMensaje('Error al guardar: ' + resultado.mensaje)
      }
    } catch (error) {
      console.error('Error al guardar cliente:', error)
      setErrorMensaje(error.message || 'Ocurrió un error inesperado al guardar el cliente.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <CModal visible={visible} onClose={() => setVisible(false)} alignment="center">
      <CModalHeader>
        <CModalTitle>
          {clienteExistente ? 'Editar Cliente' : 'Creación Rápida de Cliente'}
        </CModalTitle>
      </CModalHeader>
      <CModalBody>
        <CForm>
          {/* Mostrar alerta si hay errorMensaje */}
          {errorMensaje && (
            <AutoDismissAlert color="danger" dismissible onClose={() => setErrorMensaje('')}>
              {errorMensaje}
            </AutoDismissAlert>
          )}
          <h6 className="text-muted mb-2 border-bottom pb-1 fs-6 mt-0">1. Datos Básicos</h6>
          <CRow className="mb-2">
            <CCol xs={12} md={4}>
              <CFormSelect
                label="Tipo Doc."
                size="sm"
                value={tipoDocumento}
                disabled={!!clienteExistente}
                onChange={(e) => {
                  setTipoDocumento(e.target.value)
                  setNumeroDocumento('') // Limpiamos si cambia el tipo
                }}
              >
                <option value="DNI">DNI</option>
                <option value="CE">CE</option>
                <option value="PASAPORTE">PASAPORTE</option>
                <option value="RUC">RUC</option>
              </CFormSelect>
            </CCol>
            <CCol xs={12} md={5}>
              <CFormInput
                label="Número"
                size="sm"
                value={numeroDocumento}
                disabled={!!clienteExistente}
                onChange={(e) => {
                  const val = e.target.value
                  // Validación en tiempo real dependiendo del tipo de documento seleccionado
                  if (tipoDocumento === 'DNI' && !isPartialDNI(val)) return
                  if (tipoDocumento === 'RUC' && !isPartialRUC(val)) return
                  // Para CE y PASAPORTE dejamos que escriban normal o podrías crear una validación alfanumérica
                  setNumeroDocumento(val)
                }}
              />
            </CCol>
            <CCol xs={12} md={3}>
              <CFormInput
                label="Dígito"
                size="sm"
                value={digitoVerificador}
                disabled={!!clienteExistente}
                maxLength="1"
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialDigitoVerificador(val)) setDigitoVerificador(val)
                }}
              />
            </CCol>
          </CRow>
          <CRow className="mb-2">
            <CCol xs={12} md={6}>
              <CFormInput
                label="Nombres"
                size="sm"
                value={nombres}
                disabled={!!clienteExistente}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialNameOrLastName(val)) setNombres(toUpperCaseText(val))
                }}
              />
            </CCol>
            <CCol xs={12} md={6}>
              <CFormInput
                label="Apellidos"
                size="sm"
                value={apellidos}
                disabled={!!clienteExistente && tipoDocumento !== 'RUC'}
                onChange={(e) => {
                  const val = e.target.value
                  if (isPartialNameOrLastName(val)) setApellidos(toUpperCaseText(val))
                }}
              />
            </CCol>
          </CRow>
          {/* --- 2. BILLETERAS DIGITALES --- */}
          <div className="mt-2">
            <h6 className="text-muted mb-2 border-bottom pb-1 fs-6">2. Billeteras Digitales</h6>

            {/* Lista de billeteras agregadas */}
            {billeteras.map((b, index) => (
              <div
                key={index}
                className="d-flex justify-content-between align-items-center mb-1 p-1 px-2 rounded border"
              >
                <div className="d-flex align-items-center gap-2">
                  <LogoBilletera
                    src={b.logo_url}
                    nombre={b.nombre_billetera || b.banco}
                    size={24}
                  />
                  <span className="fw-semibold small">
                    {(b.nombre_billetera || b.banco || 'BILLETERA').toUpperCase()}-{b.numero_telefono}
                  </span>
                </div>
                <CButton
                  color="danger"
                  variant="ghost"
                  size="sm"
                  className="py-0 px-2"
                  onClick={() => {
                    const nuevas = billeteras.filter((_, i) => i !== index)
                    setBilleteras(nuevas)
                  }}
                >
                  Quitar
                </CButton>
              </div>
            ))}

            {/* Formulario temporal para añadir */}
            <div className="p-2 rounded mb-2 border bg-light">
              <span className="fw-semibold d-block mb-2 text-primary">Añadir nueva billetera</span>
              <CRow>
                <CCol xs={12} md={6} className="mb-2 mb-md-0">
                  <CFormSelect
                    size="sm"
                    value={tempBilletera.id_billetera}
                    onChange={(e) =>
                      setTempBilletera({ ...tempBilletera, id_billetera: e.target.value })
                    }
                  >
                    <option value="">Seleccione Billetera...</option>
                    {billeterasList.map((b) => (
                      <option key={b.id_billetera} value={b.id_billetera}>
                        {b.nombre}
                      </option>
                    ))}
                  </CFormSelect>
                </CCol>
                <CCol xs={12} md={6}>
                  <CFormInput
                    size="sm"
                    placeholder="Celular (9 dígitos)"
                    value={tempBilletera.numero_telefono}
                    invalid={billeteraDuplicada}
                    onChange={(e) => {
                      if (isPartialPhone9(e.target.value)) {
                        setBilleteraDuplicada(false)
                        setTempBilletera({ ...tempBilletera, numero_telefono: e.target.value })
                      }
                    }}
                  />
                </CCol>
              </CRow>
              <div className="text-end mt-2">
                <CButton
                  color="success"
                  size="sm"
                  disabled={isCheckingBilletera}
                  onClick={async () => {
                    // Validamos antes de añadir a la lista
                    if (!tempBilletera.numero_telefono || !tempBilletera.id_billetera) return
                    
                    if (billeteraDuplicada) return

                    if (!isValidPhone9(tempBilletera.numero_telefono)) {
                      setErrorMensaje('El número de billetera debe tener exactamente 9 dígitos.')
                      return
                    }

                    if (billeteras.some(b => b.numero_telefono === tempBilletera.numero_telefono)) {
                      setBilleteraDuplicada(true)
                      setErrorMensaje('Este número de billetera ya está en la lista.')
                      return
                    }

                    setIsCheckingBilletera(true)
                    const check = await billeteraService.verificarTelefonoBilletera(
                      tempBilletera.numero_telefono,
                      clienteExistente ? clienteExistente.id_cliente : null
                    )
                    setIsCheckingBilletera(false)

                    if (check && check.existe) {
                      setBilleteraDuplicada(true)
                      setErrorMensaje(check.mensaje || 'El número de teléfono ya está registrado.')
                      return
                    }

                    // Buscamos el nombre de la billetera
                    const billObj = billeterasList.find((b) => String(b.id_billetera) === String(tempBilletera.id_billetera))
                    const nombreBilletera = billObj ? billObj.nombre : ''
                    const logoUrl = billObj ? billObj.logo_url : null
                    const nuevaBilletera = {
                      ...tempBilletera,
                      nombre_billetera: nombreBilletera,
                      banco: nombreBilletera,
                      logo_url: logoUrl,
                    }

                    setBilleteras([...billeteras, nuevaBilletera])
                    setTempBilletera({ numero_telefono: '', id_billetera: '' }) // Limpiamos el temporal
                    setErrorMensaje('')
                  }}
                >
                  {isCheckingBilletera ? <CSpinner component="span" size="sm" aria-hidden="true" className="me-2" /> : null}
                  Añadir a la lista
                </CButton>
              </div>
            </div>
          </div>
          {/* --- 3. CUENTAS BANCARIAS --- */}
          <div className="mt-2">
            <h6 className="text-muted mb-2 border-bottom pb-1 fs-6">3. Cuentas Bancarias</h6>

            {/* Lista de cuentas agregadas */}
            {cuentas.map((c, index) => (
              <div
                key={index}
                className="d-flex justify-content-between align-items-center mb-1 p-1 px-2 rounded border"
              >
                <span className="fw-semibold small">
                  {(c.abreviatura_banco || c.banco || 'BANCO').toUpperCase()}-{c.numero_cuenta}
                </span>
                <CButton
                  color="danger"
                  variant="ghost"
                  size="sm"
                  className="py-0 px-2"
                  onClick={() => {
                    const nuevas = cuentas.filter((_, i) => i !== index)
                    setCuentas(nuevas)
                  }}
                >
                  Quitar
                </CButton>
              </div>
            ))}

            {/* Formulario temporal para añadir cuenta */}
            <div className="p-2 rounded mb-2 border bg-light">
              <span className="fw-semibold d-block mb-2 text-primary">Añadir nueva cuenta</span>
              <CRow>
                <CCol xs={12} md={6} className="mb-2 mb-md-0">
                  <CFormSelect
                    size="sm"
                    value={tempCuenta.id_banco}
                    onChange={(e) => setTempCuenta({ ...tempCuenta, id_banco: e.target.value })}
                  >
                    <option value="">Seleccione Banco...</option>
                    {bancosList.map((b) => (
                      <option key={b.id_banco} value={b.id_banco}>
                        {b.abreviatura}
                      </option>
                    ))}
                  </CFormSelect>
                </CCol>
                <CCol xs={12} md={6}>
                  <CFormInput
                    size="sm"
                    placeholder="Número de cuenta"
                    value={tempCuenta.numero_cuenta}
                    invalid={cuentaDuplicada}
                    onChange={(e) => {
                      // Validamos en tiempo real para que solo puedan poner números y guiones
                      if (isPartialCuenta(e.target.value)) {
                        setCuentaDuplicada(false)
                        setTempCuenta({ ...tempCuenta, numero_cuenta: e.target.value })
                      }
                    }}
                  />
                </CCol>
              </CRow>
              <div className="text-end mt-2">
                <CButton
                  color="success"
                  size="sm"
                  disabled={isCheckingCuenta}
                  onClick={async () => {
                    if (!tempCuenta.numero_cuenta || !tempCuenta.id_banco) return

                    if (cuentaDuplicada) return

                    if (!isValidCuenta(tempCuenta.numero_cuenta)) {
                      setErrorMensaje('El número de cuenta debe tener entre 10 y 30 caracteres.')
                      return
                    }

                    if (cuentas.some(c => c.numero_cuenta === tempCuenta.numero_cuenta)) {
                      setCuentaDuplicada(true)
                      setErrorMensaje('Este número de cuenta ya está en la lista.')
                      return
                    }

                    setIsCheckingCuenta(true)
                    const check = await cuentaClienteService.verificarCuentaCliente(
                      tempCuenta.numero_cuenta,
                      clienteExistente ? clienteExistente.id_cliente : null
                    )
                    setIsCheckingCuenta(false)

                    if (check && check.existe) {
                      setCuentaDuplicada(true)
                      setErrorMensaje(check.mensaje || 'El número de cuenta ya está registrado.')
                      return
                    }

                    const bancoObj = bancosList.find((b) => String(b.id_banco) === String(tempCuenta.id_banco))
                    const nombreBanco = bancoObj ? bancoObj.abreviatura : ''
                    const nuevaCuenta = { ...tempCuenta, abreviatura_banco: nombreBanco, banco: nombreBanco }

                    setCuentas([...cuentas, nuevaCuenta])
                    setTempCuenta({ numero_cuenta: '', id_banco: '' })
                    setErrorMensaje('')
                  }}
                >
                  {isCheckingCuenta ? <CSpinner component="span" size="sm" aria-hidden="true" className="me-2" /> : null}
                  Añadir Cuenta
                </CButton>
              </div>
            </div>
          </div>
        </CForm>
      </CModalBody>
      <CModalFooter>
        <CButton color="secondary" onClick={() => setVisible(false)} disabled={cargando}>
          Cancelar
        </CButton>
        <CButton color="primary" onClick={handleGuardar} disabled={cargando}>
          {cargando ? <CSpinner size="sm" className="me-2" /> : null}
          {cargando ? 'Guardando...' : 'Guardar Cliente'}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default ModalCreacionRapidaCliente
