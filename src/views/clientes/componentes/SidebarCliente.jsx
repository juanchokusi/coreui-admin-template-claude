import React, { useState, useEffect } from 'react'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  COffcanvasBody,
  CForm,
  CFormLabel,
  CFormInput,
  CFormSelect,
  CRow,
  CCol,
  CButton,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil } from '@coreui/icons'
import CardGenerico from '../../../components/common/CardGenerico'
import SelectGenerico from '../../../components/common/SelectGenerico'
import {
  guardarCliente,
  buscarCliente,
  buscarClientesPorNombreYApellido,
} from '../../../services/clientesService'
import { cuentaClienteService } from '../../../services/cuentaClienteServices'
import { billeteraService } from '../../../services/billeteraServices'
import { bancoService } from '../../../services/bancoServices'
import LogoBilletera from '../../../components/common/LogoBilletera'
import {
  isPartialDNI,
  isPartialRUC,
  isPartialNameOrLastName,
  isPartialPhone,
  isValidPhone9,
  isPartialPhone9,
  isPartialAddress,
  isPartialDigitoVerificador,
  isValidCuenta,
  isPartialCuenta,
} from '../../../utils/validaciones'
import { useSession } from '../../../hooks/useSession'
import { supabase } from '../../../services/supabase'
import { toUpperCaseText } from '../../../utils/validaciones'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'

// Recibimos "props" desde el padre (AdminClientes)
const SidebarCliente = ({ visible, onClose, onSaveSuccess, formData, setFormData, error }) => {
  // Estado temporal para la billetera que se está escribiendo
  const [tempBilletera, setTempBilletera] = useState({ numero_telefono: '', id_billetera: '' })
  const [tempCuenta, setTempCuenta] = useState({ numero_cuenta: '', id_banco: '' })

  // Estados para mensajes locales
  const [localError, setLocalError] = useState('')
  const [localWarning, setLocalWarning] = useState('')
  const [localSuccess, setLocalSuccess] = useState('')
  const [homonimoAdvertido, setHomonimoAdvertido] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Estados para validación de duplicidad
  const [billeteraDuplicada, setBilleteraDuplicada] = useState(false)
  const [cuentaDuplicada, setCuentaDuplicada] = useState(false)

  // Estados de carga para las verificaciones
  const [isCheckingBilletera, setIsCheckingBilletera] = useState(false)
  const [isCheckingCuenta, setIsCheckingCuenta] = useState(false)

  // Estados para validación de documento
  const [documentoDuplicado, setDocumentoDuplicado] = useState(false)
  const [isCheckingDocumento, setIsCheckingDocumento] = useState(false)

  // Función para manejar los inputs (ESTA ES LA VERSIÓN CORRECTA, ADENTRO)
  const handleInputChange = (e) => {
    const { name, value } = e.target
    if (name === 'numero_documento') {
      if (formData.tipo_documento === 'DNI' && !isPartialDNI(value)) return
      if (formData.tipo_documento === 'RUC' && !isPartialRUC(value)) return
    }
    let finalValue = value

    if (name === 'nombres' || name === 'apellidos') {
      if (!isPartialNameOrLastName(value)) return
      setHomonimoAdvertido(false)
      setLocalWarning('')
      finalValue = toUpperCaseText(value)
    }
    if (name === 'telefono_fijo' && !isPartialPhone(value)) return
    if (name === 'direccion_fiscal') {
      if (!isPartialAddress(value)) return
      finalValue = toUpperCaseText(value)
    }
    if (name === 'digito_verificador' && !isPartialDigitoVerificador(value)) return
    setFormData({ ...formData, [name]: finalValue })
  }

  const { token } = useSession()
  const [bancosList, setBancosList] = useState([])
  const [billeterasList, setBilleterasList] = useState([])

  useEffect(() => {
    async function fetchData() {
      try {
        const bancos = await bancoService.listarBancosActivos(token)
        if (bancos) {
          setBancosList(bancos)
        }
      } catch (errBancos) {
        console.error('Error al cargar bancos:', errBancos)
      }

      try {
        const billeteras = await billeteraService.listarBilleterasActivas(token)
        if (billeteras) {
          setBilleterasList(billeteras)
        }
      } catch (errBilleteras) {
        console.error('Error al cargar billeteras mediante service:', errBilleteras)
      }
    }
    fetchData()
  }, [token])

  // Limpiar temporales si se cierra el sidebar
  useEffect(() => {
    if (!visible) {
      setTempBilletera({ numero_telefono: '', id_billetera: '' })
      setTempCuenta({ numero_cuenta: '', id_banco: '' })
      setLocalError('')
      setLocalWarning('')
      setLocalSuccess('')
      setHomonimoAdvertido(false)
      setBilleteraDuplicada(false)
      setCuentaDuplicada(false)
      setIsCheckingBilletera(false)
      setIsCheckingCuenta(false)
      setDocumentoDuplicado(false)
      setIsCheckingDocumento(false)
    }
  }, [visible])

  const handleGuardar = async () => {
    if (documentoDuplicado) {
      setLocalError('No se puede guardar porque el documento ingresado ya existe.')
      return
    }

    // Validaciones principales
    if (formData.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.correo)) {
      setLocalError('El correo electrónico no es válido.')
      return
    }

    // Validaciones de temporales incompletos
    if (
      (tempBilletera.numero_telefono && !tempBilletera.id_billetera) ||
      (!tempBilletera.numero_telefono && tempBilletera.id_billetera)
    ) {
      setLocalError(
        'Tienes una billetera a medio completar. Llénala y pulsa "Añadir a la lista" o vacía los campos.',
      )
      return
    }
    if (tempBilletera.numero_telefono && !isValidPhone9(tempBilletera.numero_telefono)) {
      setLocalError('El número de celular de la billetera debe tener exactamente 9 dígitos.')
      return
    }

    if (
      (tempCuenta.numero_cuenta && !tempCuenta.id_banco) ||
      (!tempCuenta.numero_cuenta && tempCuenta.id_banco)
    ) {
      setLocalError(
        'Tienes una cuenta a medio completar. Llénala y pulsa "Añadir a la lista" o vacía los campos.',
      )
      return
    }
    if (tempCuenta.numero_cuenta && !isValidCuenta(tempCuenta.numero_cuenta)) {
      setLocalError('El número de cuenta bancaria debe tener entre 10 y 30 caracteres.')
      return
    }

    let finalFormData = { ...formData }

    // Auto-agregar si están completos pero el usuario olvidó pulsar el botón verde
    if (tempBilletera.numero_telefono && tempBilletera.id_billetera) {
      finalFormData.billeteras = [...(finalFormData.billeteras || []), tempBilletera]
      setTempBilletera({ numero_telefono: '', id_billetera: '' }) // Limpiar
    }
    if (tempCuenta.numero_cuenta && tempCuenta.id_banco) {
      finalFormData.cuentas = [...(finalFormData.cuentas || []), tempCuenta]
      setTempCuenta({ numero_cuenta: '', id_banco: '' }) // Limpiar
    }

    // Validar homónimos antes de guardar
    if (
      finalFormData.tipo_cliente === 'NATURAL' &&
      !homonimoAdvertido &&
      finalFormData.nombres &&
      finalFormData.apellidos
    ) {
      setIsSaving(true)
      const homonimos = await buscarClientesPorNombreYApellido(
        finalFormData.nombres,
        finalFormData.apellidos,
        token,
      )
      setIsSaving(false)

      const otrosHomonimos = homonimos.filter(
        (h) => !formData.id_cliente || h.id_cliente !== formData.id_cliente,
      )

      if (otrosHomonimos.length > 0) {
        setLocalWarning(
          `Atención: Ya existe un cliente con el nombre "${finalFormData.nombres} ${finalFormData.apellidos}". Si es una persona distinta, presiona Guardar nuevamente para confirmar.`,
        )
        setHomonimoAdvertido(true)
        return
      }
    }

    setLocalError('')
    setLocalWarning('')
    setLocalSuccess('')
    setIsSaving(true)

    const resultado = await guardarCliente(finalFormData, token)

    if (resultado.exito) {
      setLocalSuccess('¡Cliente guardado con éxito!')
      // Esperamos un momento para que el usuario lea el mensaje antes de cerrar
      setTimeout(() => {
        setLocalSuccess('')
        setIsSaving(false)
        if (onSaveSuccess) {
          onSaveSuccess()
        } else {
          onClose()
        }
      }, 1500)
    } else {
      setLocalError('Error al guardar: ' + resultado.mensaje)
      setIsSaving(false)
    }
  }

  return (
    <COffcanvas
      placement="end"
      visible={visible}
      onHide={onClose}
      style={{ width: '450px' }} // Hacemos el sidebar un poco más ancho
    >
      <COffcanvasHeader>
        <COffcanvasTitle>
          <CIcon icon={formData?.id_cliente ? cilPencil : cilPlus} className="me-2" />
          {formData?.id_cliente ? 'Editar Cliente' : 'Nuevo Cliente'}
        </COffcanvasTitle>
      </COffcanvasHeader>
      <COffcanvasBody>
        {(error || localError) && (
          <AutoDismissAlert color="danger" dismissible onClose={() => setLocalError('')}>
            {error || localError}
          </AutoDismissAlert>
        )}
        {localWarning && (
          <AutoDismissAlert color="warning" dismissible onClose={() => setLocalWarning('')}>
            {localWarning}
          </AutoDismissAlert>
        )}
        {localSuccess && (
          <AutoDismissAlert color="success" dismissible onClose={() => setLocalSuccess('')}>
            {localSuccess}
          </AutoDismissAlert>
        )}

        <CForm className="small">
          <h6 className="fw-bold text-primary mb-2 border-bottom pb-1">1. Datos Básicos</h6>
          <CRow className="mb-2">
            <CCol md={12}>
              <CFormLabel className="fw-semibold mb-1">Tipo de Cliente</CFormLabel>
              <CFormSelect
                size="sm"
                name="tipo_cliente"
                value={formData?.tipo_cliente || 'NATURAL'}
                onChange={(e) => {
                  handleInputChange(e)
                  if (e.target.value === 'JURIDICA') {
                    setFormData((prev) => ({
                      ...prev,
                      tipo_cliente: 'JURIDICA',
                      tipo_documento: 'RUC',
                    }))
                  } else {
                    setFormData((prev) => ({
                      ...prev,
                      tipo_cliente: 'NATURAL',
                      tipo_documento: 'DNI',
                    }))
                  }
                }}
              >
                <option value="NATURAL">Persona Natural</option>
                <option value="JURIDICA">Persona Jurídica (Empresa)</option>
              </CFormSelect>
            </CCol>
          </CRow>

          <CRow className="mb-2">
            <CCol md={4}>
              <CFormLabel className="fw-semibold mb-1">Doc.</CFormLabel>
              <CFormSelect
                size="sm"
                name="tipo_documento"
                value={formData?.tipo_documento}
                onChange={handleInputChange}
              >
                <option value="DNI">DNI</option>
                <option value="CE">CE</option>
                <option value="PASAPORTE">PASAP</option>
                <option value="RUC">RUC</option>
              </CFormSelect>
            </CCol>
            <CCol md={5}>
              <CFormLabel className="fw-semibold mb-1">Número</CFormLabel>
              <CFormInput
                size="sm"
                name="numero_documento"
                value={formData?.numero_documento}
                onChange={(e) => {
                  if (documentoDuplicado) setDocumentoDuplicado(false)
                  if (localError && localError.includes('El documento ya está registrado'))
                    setLocalError('')
                  handleInputChange(e)
                }}
                onBlur={async () => {
                  if (!formData?.numero_documento || formData.numero_documento.length < 8) return
                  setIsCheckingDocumento(true)
                  const cliente = await buscarCliente(formData.numero_documento, 'DOCUMENTO', token)
                  setIsCheckingDocumento(false)
                  if (
                    cliente &&
                    (!formData.id_cliente || cliente.id_cliente !== formData.id_cliente)
                  ) {
                    setDocumentoDuplicado(true)
                    const nombre =
                      cliente.tipo_cliente === 'JURIDICA'
                        ? cliente.razon_social
                        : `${cliente.nombres} ${cliente.apellidos}`
                    setLocalError(`El documento ya está registrado a nombre de: ${nombre}`)
                  } else {
                    setDocumentoDuplicado(false)
                    if (localError && localError.includes('El documento ya está registrado')) {
                      setLocalError('')
                    }
                  }
                }}
                invalid={documentoDuplicado}
                placeholder="Ej: 77788899"
              />
              {isCheckingDocumento && (
                <div className="small text-muted mt-1">
                  <CSpinner size="sm" /> Verificando...
                </div>
              )}
            </CCol>
            <CCol md={3}>
              <CFormLabel className="fw-semibold mb-1">Dígito V.</CFormLabel>
              <CFormInput
                size="sm"
                name="digito_verificador"
                value={formData?.digito_verificador}
                onChange={handleInputChange}
                maxLength="1"
              />
            </CCol>
          </CRow>

          {/* --- PERSONA NATURAL --- */}
          {formData?.tipo_cliente === 'NATURAL' && (
            <CRow className="mb-2">
              <CCol md={6}>
                <CFormLabel className="fw-semibold mb-1">Nombres</CFormLabel>
                <CFormInput
                  size="sm"
                  name="nombres"
                  value={formData?.nombres}
                  onChange={handleInputChange}
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel className="fw-semibold mb-1">Apellidos</CFormLabel>
                <CFormInput
                  size="sm"
                  name="apellidos"
                  value={formData?.apellidos}
                  onChange={handleInputChange}
                />
              </CCol>
            </CRow>
          )}

          {/* --- PERSONA JURÍDICA --- */}
          {formData?.tipo_cliente === 'JURIDICA' && (
            <>
              <CRow className="mb-2">
                <CCol md={12}>
                  <CFormLabel className="fw-semibold mb-1">Razón Social</CFormLabel>
                  <CFormInput
                    size="sm"
                    name="razon_social"
                    value={formData?.razon_social}
                    onChange={handleInputChange}
                  />
                </CCol>
              </CRow>
              <CRow className="mb-2">
                <CCol md={12}>
                  <CFormLabel className="fw-semibold mb-1">Nombre Comercial</CFormLabel>
                  <CFormInput
                    size="sm"
                    name="nombre_comercial"
                    value={formData?.nombre_comercial}
                    onChange={handleInputChange}
                  />
                </CCol>
              </CRow>
            </>
          )}

          {/* --- COMUNES --- */}
          <CRow className="mb-2">
            <CCol md={12}>
              <CFormLabel className="fw-semibold mb-1">Dirección Fiscal / Domicilio</CFormLabel>
              <CFormInput
                size="sm"
                name="direccion_fiscal"
                value={formData?.direccion_fiscal}
                onChange={handleInputChange}
              />
            </CCol>
          </CRow>
          <CRow className="mb-3">
            <CCol md={6}>
              <CFormLabel className="fw-semibold mb-1">Correo Electrónico</CFormLabel>
              <CFormInput
                size="sm"
                type="email"
                name="correo"
                value={formData?.correo}
                onChange={handleInputChange}
                invalid={
                  formData?.correo ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.correo) : false
                }
                feedbackInvalid="Ingrese un formato de correo válido."
              />
            </CCol>
            <CCol md={6}>
              <CFormLabel className="fw-semibold mb-1">Teléfono / Contacto</CFormLabel>
              <CFormInput
                size="sm"
                name="telefono_fijo"
                value={formData?.telefono_fijo}
                onChange={handleInputChange}
              />
            </CCol>
          </CRow>

          <div className="d-grid mt-3">
            <h6 className="fw-bold text-primary mb-2 border-bottom pb-1">
              2. Billeteras Digitales
            </h6>
            {formData.billeteras?.map((b, index) => (
              <CardGenerico
                key={index}
                className="d-flex flex-row justify-content-between align-items-center mb-1 p-2 bg-light border-0"
              >
                <div className="d-flex align-items-center gap-2">
                  <LogoBilletera
                    src={b.logo_url}
                    nombre={b.nombre_billetera || b.billetera}
                    size={26}
                  />
                  <span className="fw-semibold small">
                    {(b.nombre_billetera || b.billetera || 'BILLETERA').toUpperCase()} - {b.numero_telefono}
                  </span>
                </div>
                <CButton
                  color="danger"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    // Filtramos para eliminar la billetera seleccionada
                    const nuevasBilleteras = formData.billeteras.filter((_, i) => i !== index)
                    setFormData({ ...formData, billeteras: nuevasBilleteras })
                  }}
                >
                  Quitar
                </CButton>
              </CardGenerico>
            ))}
            {/* Formulario para agregar nueva billetera */}
            <CardGenerico className="p-2 mb-3 border">
              <span className="fw-bold d-block mb-2 small">Añadir nueva billetera</span>
              <CRow className="mb-2">
                <CCol md={6} className="mb-2 mb-md-0">
                  <SelectGenerico
                    placeholder="Seleccione Billetera..."
                    value={billeterasList
                      .map(b => ({ value: String(b.id_billetera), label: b.nombre }))
                      .find(opt => opt.value === String(tempBilletera.id_billetera)) || null}
                    onChange={(selectedOption) =>
                      setTempBilletera({
                        ...tempBilletera,
                        id_billetera: selectedOption ? selectedOption.value : ''
                      })
                    }
                    options={billeterasList.map((b) => ({
                      value: String(b.id_billetera),
                      label: b.nombre,
                    }))}
                    isClearable
                  />
                </CCol>
                <CCol md={6}>
                  <CFormInput
                    size="sm"
                    placeholder="Número de celular (9 dígitos)"
                    value={tempBilletera.numero_telefono}
                    onChange={(e) => {
                      if (!isPartialPhone9(e.target.value)) return
                      setBilleteraDuplicada(false)
                      setTempBilletera({ ...tempBilletera, numero_telefono: e.target.value })
                    }}
                    invalid={billeteraDuplicada}
                  />
                </CCol>
              </CRow>
              <div className="text-end mt-2">
                <CButton
                  color="success"
                  size="sm"
                  disabled={isCheckingBilletera}
                  onClick={async () => {
                    // Validamos que no envíen campos vacíos
                    if (!tempBilletera.numero_telefono || !tempBilletera.id_billetera) return

                    if (billeteraDuplicada) return

                    if (!isValidPhone9(tempBilletera.numero_telefono)) {
                      setLocalError('El número de billetera debe tener exactamente 9 dígitos.')
                      return
                    }

                    if (
                      formData.billeteras?.some(
                        (b) => b.numero_telefono === tempBilletera.numero_telefono,
                      )
                    ) {
                      setBilleteraDuplicada(true)
                      setLocalError('Este número de billetera ya está en la lista de este cliente.')
                      return
                    }

                    setIsCheckingBilletera(true)
                    const check = await billeteraService.verificarTelefonoBilletera(
                      tempBilletera.numero_telefono,
                      formData.id_cliente || null,
                    )
                    setIsCheckingBilletera(false)

                    if (check && check.existe) {
                      setBilleteraDuplicada(true)
                      setLocalError(check.mensaje || 'El número de teléfono ya está registrado.')
                      return
                    }

                    // 1. Encontrar el nombre de la billetera
                    const billeteraObj = billeterasList.find(
                      (bil) => String(bil.id_billetera) === String(tempBilletera.id_billetera),
                    )
                    const nombreBilletera = billeteraObj ? billeteraObj.nombre : ''
                    const logoUrl = billeteraObj ? billeteraObj.logo_url : null

                    // 2. Lo agregamos al arreglo principal (formData)
                    setFormData({
                      ...formData,
                      billeteras: [
                        ...(formData.billeteras || []),
                        {
                          ...tempBilletera,
                          nombre_billetera: nombreBilletera,
                          billetera: nombreBilletera,
                          logo_url: logoUrl,
                        },
                      ],
                    })
                    // 3. Limpiamos el temporal para poder agregar otro
                    setTempBilletera({ numero_telefono: '', id_billetera: '' })
                  }}
                >
                  {isCheckingBilletera ? (
                    <CSpinner component="span" size="sm" aria-hidden="true" className="me-2" />
                  ) : (
                    <CIcon icon={cilPlus} className="me-1" />
                  )}
                  Añadir a la lista
                </CButton>
              </div>
            </CardGenerico>
            {/* --- 3. CUENTAS BANCARIAS --- */}
            <h6 className="fw-bold text-primary mt-3 mb-2 border-bottom pb-1">
              3. Cuentas Bancarias
            </h6>

            {/* Lista de Cuentas Agregadas */}
            {formData.cuentas?.map((c, index) => (
              <CardGenerico
                key={index}
                className="d-flex flex-row justify-content-between align-items-center mb-1 p-2 bg-light border-0"
              >
                <span className="fw-semibold small">
                  {(c.abreviatura_banco || c.banco || 'BANCO').toUpperCase()}-{c.numero_cuenta}
                </span>
                <CButton
                  color="danger"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const nuevasCuentas = formData.cuentas.filter((_, i) => i !== index)
                    setFormData({ ...formData, cuentas: nuevasCuentas })
                  }}
                >
                  Quitar
                </CButton>
              </CardGenerico>
            ))}

            {/* Formulario para agregar nueva cuenta */}
            <CardGenerico className="p-2 mb-3 border">
              <span className="fw-bold d-block mb-2 small">Añadir nueva cuenta</span>
              <CRow className="mb-2">
                <CCol md={6} className="mb-2 mb-md-0">
                  <SelectGenerico
                    placeholder="Seleccione Banco..."
                    value={bancosList
                      .map(b => ({ value: String(b.id_banco), label: b.abreviatura }))
                      .find(opt => opt.value === String(tempCuenta.id_banco)) || null}
                    onChange={(selectedOption) =>
                      setTempCuenta({
                        ...tempCuenta,
                        id_banco: selectedOption ? selectedOption.value : ''
                      })
                    }
                    options={bancosList.map((b) => ({
                      value: String(b.id_banco),
                      label: b.abreviatura,
                    }))}
                    isClearable
                  />
                </CCol>
                <CCol md={6}>
                  <CFormInput
                    size="sm"
                    placeholder="Número de cuenta"
                    value={tempCuenta.numero_cuenta}
                    onChange={(e) => {
                      if (!isPartialCuenta(e.target.value)) return
                      setCuentaDuplicada(false)
                      setTempCuenta({ ...tempCuenta, numero_cuenta: e.target.value })
                    }}
                    invalid={cuentaDuplicada}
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
                      setLocalError('El número de cuenta debe tener entre 10 y 30 caracteres.')
                      return
                    }

                    if (
                      formData.cuentas?.some((c) => c.numero_cuenta === tempCuenta.numero_cuenta)
                    ) {
                      setCuentaDuplicada(true)
                      setLocalError('Este número de cuenta ya está en la lista de este cliente.')
                      return
                    }

                    setIsCheckingCuenta(true)
                    const check = await cuentaClienteService.verificarCuentaCliente(
                      tempCuenta.numero_cuenta,
                      formData.id_cliente || null,
                    )
                    setIsCheckingCuenta(false)

                    if (check && check.existe) {
                      setCuentaDuplicada(true)
                      setLocalError(check.mensaje || 'El número de cuenta ya está registrado.')
                      return
                    }

                    const bancoObj = bancosList.find((b) => String(b.id_banco) === String(tempCuenta.id_banco))
                    const nombreBanco = bancoObj ? bancoObj.abreviatura : ''

                    setFormData({
                      ...formData,
                      cuentas: [...(formData.cuentas || []), { ...tempCuenta, abreviatura_banco: nombreBanco, banco: nombreBanco }],
                    })
                    setTempCuenta({ numero_cuenta: '', id_banco: '' })
                  }}
                >
                  {isCheckingCuenta ? (
                    <CSpinner component="span" size="sm" aria-hidden="true" className="me-2" />
                  ) : (
                    <CIcon icon={cilPlus} className="me-1" />
                  )}
                  Añadir Cuenta
                </CButton>
              </div>
            </CardGenerico>

            <CButton
              color="primary"
              disabled={isSaving || isCheckingDocumento || documentoDuplicado}
              onClick={() => {
                handleGuardar()
              }}
            >
              {isSaving ? (
                <>
                  <CSpinner
                    component="span"
                    size="sm"
                    variant="grow"
                    aria-hidden="true"
                    className="me-2"
                  />
                  Guardando...
                </>
              ) : (
                <>
                  <CIcon icon={cilPlus} className="me-2" />
                  Guardar Cliente
                </>
              )}
            </CButton>
            <CButton color="secondary" variant="ghost" className="mt-2" onClick={onClose}>
              Cancelar
            </CButton>
          </div>
        </CForm>
      </COffcanvasBody>
    </COffcanvas>
  )
}

export default SidebarCliente
