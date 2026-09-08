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
  CAlert,
  CRow,
  CCol,
  CButton,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil } from '@coreui/icons'
import { guardarCliente } from '../../../services/clientesService'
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

// Recibimos "props" desde el padre (AdminClientes)
const SidebarCliente = ({ visible, onClose, onSaveSuccess, formData, setFormData, error }) => {
  // Estado temporal para la billetera que se está escribiendo
  const [tempBilletera, setTempBilletera] = useState({ numero_telefono: '', id_billetera: '' })
  const [tempCuenta, setTempCuenta] = useState({ numero_cuenta: '', id_banco: '' })

  // Estados para mensajes locales
  const [localError, setLocalError] = useState('')
  const [localSuccess, setLocalSuccess] = useState('')
  const [isSaving, setIsSaving] = useState(false)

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
      const { data: bancos, error: errBancos } = await supabase.rpc('sp_listar_bancos_activos', {
        p_token: token,
      })
      if (errBancos) {
        console.error('Error al cargar bancos mediante RPC:', errBancos)
      } else if (bancos) {
        setBancosList(bancos)
      }

      const { data: billeteras, error: errBilleteras } = await supabase.rpc(
        'sp_listar_billeteras_activas',
        { p_token: token },
      )
      if (errBilleteras) {
        console.error('Error al cargar billeteras mediante RPC:', errBilleteras)
      } else if (billeteras) {
        setBilleterasList(billeteras)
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
      setLocalSuccess('')
    }
  }, [visible])

  const handleGuardar = async () => {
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

    setLocalError('')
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
          <CAlert color="danger" dismissible onClose={() => setLocalError('')}>
            {error || localError}
          </CAlert>
        )}
        {localSuccess && (
          <CAlert color="success" dismissible onClose={() => setLocalSuccess('')}>
            {localSuccess}
          </CAlert>
        )}

        <CForm>
          <h6 className="text-muted mb-3 border-bottom pb-2">1. Datos Básicos</h6>
          <CRow className="mb-3">
            <CCol md={12}>
              <CFormLabel>Tipo de Cliente</CFormLabel>
              <CFormSelect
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

          <CRow className="mb-3">
            <CCol md={4}>
              <CFormLabel>Doc.</CFormLabel>
              <CFormSelect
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
            <CCol md={8}>
              <CFormLabel>Número</CFormLabel>
              <CFormInput
                name="numero_documento"
                value={formData?.numero_documento}
                onChange={handleInputChange}
                placeholder="Ej: 77788899"
              />
            </CCol>
            <CCol md={4}>
              <CFormLabel>Dígito Verif.</CFormLabel>
              <CFormInput
                name="digito_verificador"
                value={formData?.digito_verificador}
                onChange={handleInputChange}
                maxLength="1"
              />
            </CCol>
          </CRow>

          {/* --- PERSONA NATURAL --- */}
          {formData?.tipo_cliente === 'NATURAL' && (
            <CRow className="mb-3">
              <CCol md={6}>
                <CFormLabel>Nombres</CFormLabel>
                <CFormInput name="nombres" value={formData?.nombres} onChange={handleInputChange} />
              </CCol>
              <CCol md={6}>
                <CFormLabel>Apellidos</CFormLabel>
                <CFormInput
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
              <CRow className="mb-3">
                <CCol md={12}>
                  <CFormLabel>Razón Social</CFormLabel>
                  <CFormInput
                    name="razon_social"
                    value={formData?.razon_social}
                    onChange={handleInputChange}
                  />
                </CCol>
              </CRow>
              <CRow className="mb-3">
                <CCol md={12}>
                  <CFormLabel>Nombre Comercial</CFormLabel>
                  <CFormInput
                    name="nombre_comercial"
                    value={formData?.nombre_comercial}
                    onChange={handleInputChange}
                  />
                </CCol>
              </CRow>
            </>
          )}

          {/* --- COMUNES --- */}
          <CRow className="mb-3">
            <CCol md={12}>
              <CFormLabel>Dirección Fiscal / Domicilio</CFormLabel>
              <CFormInput
                name="direccion_fiscal"
                value={formData?.direccion_fiscal}
                onChange={handleInputChange}
              />
            </CCol>
          </CRow>
          <CRow className="mb-4">
            <CCol md={6}>
              <CFormLabel>Correo Electrónico</CFormLabel>
              <CFormInput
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
              <CFormLabel>Teléfono / Contacto</CFormLabel>
              <CFormInput
                name="telefono_fijo"
                value={formData?.telefono_fijo}
                onChange={handleInputChange}
              />
            </CCol>
          </CRow>

          <div className="d-grid mt-4">
            <h6 className="text-muted mt-4 mb-3 border-bottom pb-2">2. Billeteras Digitales</h6>
            {formData.billeteras?.map((b, index) => (
              <div
                key={index}
                className="d-flex justify-content-between align-items-center mb-2 p-2 rounded"
              >
                <span>
                  {b.numero_telefono} {b.billetera && `- ${b.billetera}`}
                </span>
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
              </div>
            ))}
            {/* Formulario para agregar nueva billetera */}
            <div className="p-3 rounded mb-4 border">
              <span className="fw-semibold d-block mb-2 text-primary">Añadir nueva billetera</span>
              <CRow>
                <CCol md={6}>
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
                <CCol md={6}>
                  <CFormInput
                    size="sm"
                    placeholder="Número de celular (9 dígitos)"
                    value={tempBilletera.numero_telefono}
                    onChange={(e) => {
                      if (!isPartialPhone9(e.target.value)) return
                      setTempBilletera({ ...tempBilletera, numero_telefono: e.target.value })
                    }}
                  />
                </CCol>
              </CRow>
              <div className="text-end mt-2">
                <CButton
                  color="success"
                  size="sm"
                  onClick={() => {
                    // Validamos que no envíen campos vacíos
                    if (!tempBilletera.numero_telefono || !tempBilletera.id_billetera) return

                    if (!isValidPhone9(tempBilletera.numero_telefono)) {
                      setLocalError('El número de billetera debe tener exactamente 9 dígitos.')
                      return
                    }

                    // 1. Lo agregamos al arreglo principal (formData)
                    setFormData({
                      ...formData,
                      billeteras: [...(formData.billeteras || []), tempBilletera],
                    })
                    // 2. Limpiamos el temporal para poder agregar otro
                    setTempBilletera({ numero_telefono: '', id_billetera: '' })
                  }}
                >
                  <CIcon icon={cilPlus} /> Añadir a la lista
                </CButton>
              </div>
            </div>
            {/* --- 3. CUENTAS BANCARIAS --- */}
            <h6 className="text-muted mt-4 mb-3 border-bottom pb-2">3. Cuentas Bancarias</h6>

            {/* Lista de Cuentas Agregadas */}
            {formData.cuentas?.map((c, index) => (
              <div
                key={index}
                className="d-flex justify-content-between align-items-center mb-2 p-2 rounded"
              >
                <span>
                  {c.numero_cuenta} {c.banco && `- ${c.banco}`}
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
              </div>
            ))}

            {/* Formulario para agregar nueva cuenta */}
            <div className=" p-3 rounded mb-4 border">
              <span className="fw-semibold d-block mb-2 text-primary">Añadir nueva cuenta</span>
              <CRow>
                <CCol md={6}>
                  <CFormSelect
                    size="sm"
                    value={tempCuenta.id_banco}
                    onChange={(e) => setTempCuenta({ ...tempCuenta, id_banco: e.target.value })}
                  >
                    <option value="">Seleccione Banco...</option>
                    {bancosList.map((b) => (
                      <option key={b.id_banco} value={b.id_banco}>
                        {b.nombre}
                      </option>
                    ))}
                  </CFormSelect>
                </CCol>
                <CCol md={6}>
                  <CFormInput
                    size="sm"
                    placeholder="Número de cuenta"
                    value={tempCuenta.numero_cuenta}
                    onChange={(e) => {
                      if (!isPartialCuenta(e.target.value)) return
                      setTempCuenta({ ...tempCuenta, numero_cuenta: e.target.value })
                    }}
                  />
                </CCol>
              </CRow>
              <div className="text-end mt-2">
                <CButton
                  color="success"
                  size="sm"
                  onClick={() => {
                    if (!tempCuenta.numero_cuenta || !tempCuenta.id_banco) return

                    if (!isValidCuenta(tempCuenta.numero_cuenta)) {
                      setLocalError('El número de cuenta debe tener entre 10 y 30 caracteres.')
                      return
                    }

                    setFormData({
                      ...formData,
                      cuentas: [...(formData.cuentas || []), tempCuenta],
                    })
                    setTempCuenta({ numero_cuenta: '', id_banco: '' })
                  }}
                >
                  <CIcon icon={cilPlus} /> Añadir Cuenta
                </CButton>
              </div>
            </div>

            <CButton
              color="primary"
              disabled={isSaving}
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
