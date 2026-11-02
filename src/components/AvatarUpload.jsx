import React, { useState, useRef } from 'react'
import PropTypes from 'prop-types'
import { CAvatar, CButton, CSpinner, CAlert } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCamera, cilWarning } from '@coreui/icons'
import { storageService } from '../services/storageService'

const AvatarUpload = ({ value, onUploadSuccess }) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef(null)

  // Función para procesar y recortar la imagen al centro (128x128 px)
  const resizeAndCropImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (event) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          canvas.width = 128
          canvas.height = 128
          const ctx = canvas.getContext('2d')

          if (!ctx) {
            reject(new Error('No se pudo obtener el contexto del canvas.'))
            return
          }

          // Calcular el recorte cuadrado del centro de la imagen (mantener aspect ratio)
          const size = Math.min(img.width, img.height)
          const xOffset = (img.width - size) / 2
          const yOffset = (img.height - size) / 2

          ctx.drawImage(img, xOffset, yOffset, size, size, 0, 0, 128, 128)

          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob)
              } else {
                reject(new Error('Error al procesar la imagen.'))
              }
            },
            'image/jpeg',
            0.85,
          ) // JPEG con 85% de calidad para balance óptimo de peso y nitidez
        }
        img.onerror = () => reject(new Error('Error al cargar el archivo de imagen.'))
        img.src = event.target.result
      }
      reader.onerror = () => reject(new Error('Error al leer el archivo.'))
      reader.readAsDataURL(file)
    })
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validar tipo de archivo
    if (!file.type.startsWith('image/')) {
      setError('Por favor, selecciona un archivo de imagen válido (JPG, PNG).')
      return
    }

    setLoading(true)
    setError('')

    try {
      // 1. Redimensionar y recortar en el cliente a 128x128
      const processedBlob = await resizeAndCropImage(file)

      // 2. Subir a Supabase Storage
      const publicUrl = await storageService.uploadAvatar(processedBlob)

      // 3. Notificar al componente padre
      onUploadSuccess(publicUrl)
    } catch (err) {
      setError(err.message || 'Error al procesar o subir la foto.')
    } finally {
      setLoading(false)
      // Resetear input file para permitir seleccionar la misma imagen
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="d-flex flex-column align-items-center mb-3">
      {error && (
        <CAlert color="danger" className="w-100 py-2 mb-2 small d-flex align-items-center shadow-sm" dismissible onClose={() => setError('')}>
          <CIcon icon={cilWarning} className="me-2 flex-shrink-0" />
          <div>{error}</div>
        </CAlert>
      )}

      <div className="position-relative" style={{ width: '128px', height: '128px' }}>
        {loading ? (
          <div
            className="d-flex align-items-center justify-content-center rounded-circle border bg-light position-absolute top-0 start-0 w-100 h-100"
            style={{ zIndex: 2 }}
          >
            <CSpinner color="primary" size="sm" />
          </div>
        ) : null}

        <CAvatar
          src={
            value ||
            'https://dplrcyictawagreaubjq.supabase.co/storage/v1/object/public/avatars/default-avatar.png'
          }
          style={{ width: '128px', height: '128px', objectFit: 'cover' }}
          className="border shadow-sm"
        />

        <CButton
          color="dark"
          size="sm"
          className="position-absolute bottom-0 end-0 rounded-circle p-2 d-flex align-items-center justify-content-center border border-white"
          style={{ width: '36px', height: '36px', opacity: 0.95 }}
          onClick={triggerFileInput}
          title="Subir foto de perfil"
          disabled={loading}
          type="button"
        >
          <CIcon icon={cilCamera} size="sm" className="text-white" />
        </CButton>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="d-none"
      />
      <small className="text-muted mt-2">Formatos: JPG o PNG. Se ajustará a 128x128 px.</small>
    </div>
  )
}

AvatarUpload.propTypes = {
  value: PropTypes.string,
  onUploadSuccess: PropTypes.func.isRequired,
}

export default AvatarUpload
