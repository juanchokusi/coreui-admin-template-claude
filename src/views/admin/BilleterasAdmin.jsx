import React, { useState, useEffect, useRef } from 'react'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CBadge,
  CButton,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormSwitch,
  CFormFeedback,
  CFormLabel,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPencil, cilTrash, cilWallet } from '@coreui/icons'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { useSession } from '../../hooks/useSession'
import { billeteraService } from '../../services/billeteraServices'
import { isPartialNameOrLastName, toUpperCaseText } from '../../utils/validaciones'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import LogoBilletera, { BILLETERA_PRESETS } from '../../components/common/LogoBilletera'

const PRESET_LOGOS = Object.values(BILLETERA_PRESETS)
const LogoAvatar = LogoBilletera

// Redimensionar y optimizar imagen en cliente con Canvas
const resizeImage = (file, targetSize = 256) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = targetSize
        canvas.height = targetSize
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('No se pudo inicializar el contexto de imagen.'))
          return
        }

        ctx.clearRect(0, 0, targetSize, targetSize)
        const scale = Math.min(targetSize / img.width, targetSize / img.height)
        const drawWidth = img.width * scale
        const drawHeight = img.height * scale
        const offsetX = (targetSize - drawWidth) / 2
        const offsetY = (targetSize - drawHeight) / 2

        ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight)

        canvas.toBlob(
          (blob) => {
            if (blob) {
              blob.name = file.name || 'logo.png'
              const previewUrl = URL.createObjectURL(blob)
              resolve({ blob, previewUrl })
            } else {
              reject(new Error('Error al procesar la imagen seleccionada.'))
            }
          },
          'image/png',
          0.92,
        )
      }
      img.onerror = () => reject(new Error('El archivo no es una imagen válida o compatible.'))
      img.src = event.target.result
    }
    reader.onerror = () => reject(new Error('Error al leer el archivo desde el dispositivo.'))
    reader.readAsDataURL(file)
  })
}

const BilleterasAdmin = () => {
  const { token } = useSession()

  // 1. Estados
  const [billeteras, setBilleteras] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [alertConfig, setAlertConfig] = useState({ visible: false, color: 'primary', message: '' })
  const [modalError, setModalError] = useState('')
  const [subiendoLogo, setSubiendoLogo] = useState(false)

  // Archivo y previsualización de logo en el modal
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewLogo, setPreviewLogo] = useState('')
  const fileInputRef = useRef(null)

  const mostrarAlerta = (color, message) => {
    setAlertConfig({ visible: true, color, message })
    setTimeout(() => {
      setAlertConfig({ visible: false, color: 'primary', message: '' })
    }, 5000)
  }

  const [formData, setFormData] = useState({
    id_billetera: null,
    nombre: '',
    activo: true,
    logo_url: '',
  })

  const [errores, setErrores] = useState({})

  // 2. Función para cargar billeteras desde Supabase
  const cargarBilleteras = async () => {
    if (!token) return
    try {
      setLoading(true)
      const data = await billeteraService.listarBilleteras(token)
      setBilleteras(data)
    } catch (error) {
      console.error(error)
      mostrarAlerta('danger', 'Hubo un error cargando las billeteras')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarBilleteras()
  }, [token])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    const valorConvertido = typeof value === 'string' ? toUpperCaseText(value) : value
    const valorReal = type === 'checkbox' ? checked : valorConvertido

    if (name === 'nombre' && !isPartialNameOrLastName(valorReal)) return

    setFormData({
      ...formData,
      [name]: valorReal,
    })

    let errorMensaje = ''
    if (name === 'nombre') {
      if (!valorReal.trim()) errorMensaje = 'El nombre es obligatorio.'
    }

    setErrores({
      ...errores,
      [name]: errorMensaje,
    })
  }

  const handleNuevo = () => {
    setFormData({ id_billetera: null, nombre: '', activo: true, logo_url: '' })
    setSelectedFile(null)
    setPreviewLogo('')
    setErrores({})
    setModalError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
    setModalVisible(true)
  }

  const handleEditar = (billetera) => {
    setFormData({
      id_billetera: billetera.id_billetera,
      nombre: billetera.nombre,
      activo: billetera.activo,
      logo_url: billetera.logo_url || '',
    })
    setSelectedFile(null)
    setPreviewLogo(billetera.logo_url || '')
    setErrores({})
    setModalError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
    setModalVisible(true)
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setModalError('Por favor selecciona un archivo de imagen válido (PNG, JPG, SVG, WebP).')
      return
    }

    try {
      const { blob, previewUrl } = await resizeImage(file, 256)
      setSelectedFile(blob)
      setPreviewLogo(previewUrl)
      setModalError('')
    } catch (err) {
      setModalError(err.message || 'Error al procesar la imagen seleccionada.')
    }
  }

  const handleAplicarPreset = (preset) => {
    setSelectedFile(null)
    setPreviewLogo(preset.url)
    setFormData((prev) => ({
      ...prev,
      logo_url: preset.url,
      // Si el nombre aún está vacío, sugerir el nombre del preset
      nombre: prev.nombre.trim() === '' ? preset.nombre : prev.nombre,
    }))
    if (fileInputRef.current) fileInputRef.current.value = ''
    setModalError('')
  }

  const handleQuitarLogo = () => {
    setSelectedFile(null)
    setPreviewLogo('')
    setFormData((prev) => ({ ...prev, logo_url: '' }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.nombre.trim()) {
      setModalError('Por favor complete los campos obligatorios.')
      return
    }

    try {
      setSubiendoLogo(true)
      setModalError('')

      let finalLogoUrl = formData.logo_url || null

      // Si el usuario seleccionó un archivo físico para subir, procesarlo en Storage
      if (selectedFile) {
        try {
          finalLogoUrl = await billeteraService.uploadBilleteraLogo(selectedFile, formData.nombre)
        } catch (uploadErr) {
          console.warn('Aviso al subir imagen a Storage:', uploadErr)
          // Si el Storage falla o está en configuración, no bloquear la creación si hay URL previa
          throw new Error('No se pudo subir la imagen al servidor de almacenamiento: ' + uploadErr.message)
        }
      }

      await billeteraService.guardarBilletera(token, {
        ...formData,
        logo_url: finalLogoUrl,
      })

      setModalVisible(false)
      mostrarAlerta(
        'success',
        formData.id_billetera
          ? 'Billetera actualizada correctamente.'
          : 'Billetera creada correctamente.',
      )
      cargarBilleteras()
    } catch (error) {
      console.error(error)
      setModalError('Error al guardar: ' + error.message)
    } finally {
      setSubiendoLogo(false)
    }
  }

  return (
    <>
      {alertConfig.visible && (
        <AutoDismissAlert
          color={alertConfig.color}
          dismissible
          onClose={() => setAlertConfig({ ...alertConfig, visible: false })}
        >
          {alertConfig.message}
        </AutoDismissAlert>
      )}

      <CCard className="shadow-sm">
        <CCardHeader className="d-flex justify-content-between align-items-center">
          <strong>Administración de Billeteras</strong>
          <CButton color="primary" onClick={handleNuevo}>
            + Nueva Billetera
          </CButton>
        </CCardHeader>
        <CCardBody>
          {loading ? (
            <p>Cargando billeteras...</p>
          ) : (
            <DataTableGenerico
              columns={[
                {
                  name: 'Logo',
                  selector: (row) => row.logo_url,
                  sortable: false,
                  width: '90px',
                  cell: (row) => (
                    <LogoAvatar src={row.logo_url} alt={row.nombre} size={36} />
                  ),
                },
                {
                  name: 'Nombre de Billetera',
                  selector: (row) => row.nombre,
                  sortable: true,
                  cell: (row) => <span className="fw-semibold">{row.nombre}</span>,
                },
                {
                  name: 'Estado',
                  selector: (row) => row.activo,
                  sortable: true,
                  cell: (row) => (
                    <CBadge color={row.activo ? 'success' : 'danger'}>
                      {row.activo ? 'Activo' : 'Inactivo'}
                    </CBadge>
                  ),
                },
              ]}
              data={billeteras}
              cargando={loading}
              buscador={true}
              exportar={true}
              nombreExportacion="billeteras_reporte"
              mostrarNumeracion={true}
              accionesFila={[
                {
                  id: 'editar',
                  icono: cilPencil,
                  color: 'info',
                  title: 'Editar',
                  onClick: (data) => handleEditar(data),
                },
              ]}
              paginationPerPage={15}
              noDataText="No se encontraron resultados."
            />
          )}
        </CCardBody>
      </CCard>

      <CModal visible={modalVisible} onClose={() => !subiendoLogo && setModalVisible(false)} size="lg">
        <CModalHeader>
          <CModalTitle>{formData.id_billetera ? 'Editar Billetera' : 'Nueva Billetera'}</CModalTitle>
        </CModalHeader>
        <CForm onSubmit={handleSubmit}>
          <CModalBody>
            {modalError && (
              <AutoDismissAlert color="danger" dismissible onClose={() => setModalError('')}>
                {modalError}
              </AutoDismissAlert>
            )}

            <div className="row">
              {/* Columna Izquierda: Datos del Formulario */}
              <div className="col-md-7">
                <div className="mb-3">
                  <CFormInput
                    type="text"
                    label="Nombre de la Billetera *"
                    name="nombre"
                    value={formData.nombre}
                    onChange={handleChange}
                    invalid={!!errores.nombre}
                    placeholder="Ej. YAPE, PLIN, BIM..."
                    disabled={subiendoLogo}
                  />
                  <CFormFeedback invalid>{errores.nombre}</CFormFeedback>
                </div>

                <div className="mb-3">
                  <CFormLabel htmlFor="fileInputLogo">Subir Archivo de Logotipo (PNG / SVG / WebP)</CFormLabel>
                  <input
                    ref={fileInputRef}
                    id="fileInputLogo"
                    type="file"
                    className="form-control"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    onChange={handleFileChange}
                    disabled={subiendoLogo}
                  />
                  <div className="form-text small">
                    Se redimensiona y optimiza automáticamente en el navegador a 256x256 px.
                  </div>
                </div>

                <div className="mb-3">
                  <CFormInput
                    type="text"
                    label="O URL Directa de Imagen"
                    name="logo_url"
                    value={formData.logo_url}
                    onChange={(e) => {
                      setFormData({ ...formData, logo_url: e.target.value })
                      setPreviewLogo(e.target.value)
                      setSelectedFile(null)
                    }}
                    placeholder="https://ejemplo.com/logo.png"
                    disabled={subiendoLogo}
                  />
                </div>

                {/* Accesos rápidos a logotipos estándar */}
                <div className="mb-3">
                  <CFormLabel className="d-block small text-muted mb-1">
                    Logotipos predeterminados disponibles:
                  </CFormLabel>
                  <div className="d-flex flex-wrap gap-2">
                    {PRESET_LOGOS.map((preset) => (
                      <CButton
                        key={preset.nombre}
                        type="button"
                        color="secondary"
                        variant="outline"
                        size="sm"
                        className="d-flex align-items-center gap-1"
                        onClick={() => handleAplicarPreset(preset)}
                        disabled={subiendoLogo}
                      >
                        <LogoAvatar src={preset.url} alt={preset.nombre} size={20} />
                        <span>{preset.nombre}</span>
                      </CButton>
                    ))}
                  </div>
                </div>

                <div className="mb-3">
                  <CFormSwitch
                    type="checkbox"
                    label="Activo"
                    name="activo"
                    checked={formData.activo}
                    onChange={handleChange}
                    disabled={subiendoLogo}
                  />
                </div>
              </div>

              {/* Columna Derecha: Previsualización de Logotipo */}
              <div className="col-md-5 d-flex flex-column align-items-center justify-content-center p-3 border-start">
                <div className="text-center mb-2">
                  <span className="fw-semibold text-muted small d-block mb-2">Previsualización del Logo</span>
                  <div className="d-flex justify-content-center">
                    <LogoAvatar
                      src={previewLogo}
                      alt={formData.nombre || 'Billetera'}
                      size={96}
                      className="border shadow"
                    />
                  </div>
                </div>

                {previewLogo && (
                  <CButton
                    type="button"
                    color="danger"
                    variant="ghost"
                    size="sm"
                    className="mt-2 d-flex align-items-center gap-1"
                    onClick={handleQuitarLogo}
                    disabled={subiendoLogo}
                  >
                    <CIcon icon={cilTrash} size="sm" />
                    Quitar Logotipo
                  </CButton>
                )}

                <div className="mt-3 text-center text-muted small px-2">
                  {selectedFile ? (
                    <span className="text-success fw-bold">✓ Imagen lista para subir al guardar</span>
                  ) : previewLogo ? (
                    <span>Logotipo asignado</span>
                  ) : (
                    <span>Sin logotipo asignado (se mostrará avatar con iniciales)</span>
                  )}
                </div>
              </div>
            </div>
          </CModalBody>
          <CModalFooter>
            <CButton
              color="secondary"
              onClick={() => setModalVisible(false)}
              disabled={subiendoLogo}
            >
              Cancelar
            </CButton>
            <CButton type="submit" color="primary" disabled={subiendoLogo}>
              {subiendoLogo ? (
                <>
                  <CSpinner size="sm" className="me-2" />
                  Guardando...
                </>
              ) : (
                'Guardar'
              )}
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>
    </>
  )
}

export default BilleterasAdmin
