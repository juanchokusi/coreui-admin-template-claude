import React, { useState, useRef, useEffect } from 'react'
import PropTypes from 'prop-types'
import { CButton, CSpinner } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCloudUpload } from '@coreui/icons'
import { storageService } from '../services/storageService'
import AutoDismissAlert from './common/AutoDismissAlert'

const VoucherUpload = ({ onUploadSuccess }) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [previewData, setPreviewData] = useState(null)
  const fileInputRef = useRef(null)

  // Limpiar URL del objeto al desmontar o cambiar previsualización para evitar fugas de memoria
  useEffect(() => {
    return () => {
      if (previewData?.url) {
        URL.revokeObjectURL(previewData.url)
      }
    }
  }, [previewData])

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validar tipo de archivo
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setError('Por favor, selecciona un archivo válido (JPG, PNG, PDF).')
      return
    }

    setError('')
    
    // Crear previsualización local sin subir el archivo aún
    const url = URL.createObjectURL(file)
    setPreviewData({ file, url, type: file.type })
  }

  const handleUpload = async () => {
    if (!previewData?.file) return

    setLoading(true)
    setError('')

    try {
      // Subir a Supabase Storage (bucket 'vouchers')
      const publicUrl = await storageService.uploadVoucher(previewData.file)
      
      // Notificar al componente padre
      onUploadSuccess(publicUrl)
    } catch (err) {
      setError(err.message || 'Error al subir el voucher.')
    } finally {
      setLoading(false)
    }
  }

  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  const handleCancel = () => {
    setPreviewData(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="d-flex flex-column align-items-center mb-3">
      {error && (
        <AutoDismissAlert color="danger" className="w-100 py-2 mb-2" dismissible onClose={() => setError('')}>
          <small>{error}</small>
        </AutoDismissAlert>
      )}

      {previewData ? (
        <div className="w-100 text-center">
          <div className="border rounded bg-light mb-3 p-2 d-flex justify-content-center" style={{ maxHeight: '60vh', overflow: 'hidden' }}>
            {previewData.type === 'application/pdf' ? (
              <iframe 
                src={previewData.url} 
                width="100%" 
                style={{ height: '55vh', border: 'none' }} 
                title="Preview PDF" 
              />
            ) : (
              <img 
                src={previewData.url} 
                alt="Preview" 
                className="img-fluid rounded" 
                style={{ maxHeight: '55vh', objectFit: 'contain' }} 
              />
            )}
          </div>
          {loading ? (
            <div className="text-center">
              <CSpinner color="primary" className="mb-2" />
              <p className="mb-0 small text-muted">Subiendo archivo...</p>
            </div>
          ) : (
            <div className="d-flex justify-content-center gap-3">
              <CButton color="secondary" variant="outline" onClick={handleCancel}>
                Elegir otro archivo
              </CButton>
              <CButton color="success" onClick={handleUpload}>
                <CIcon icon={cilCloudUpload} className="me-2" />
                Confirmar y Subir
              </CButton>
            </div>
          )}
        </div>
      ) : (
        <div className="position-relative d-flex justify-content-center align-items-center p-4 border rounded bg-light w-100" style={{ borderStyle: 'dashed !important' }}>
          <div className="text-center">
            <CButton color="primary" onClick={triggerFileInput}>
              <CIcon icon={cilCloudUpload} className="me-2" />
              Seleccionar Archivo
            </CButton>
            <p className="small text-muted mt-2 mb-0">Formatos: JPG, PNG o PDF.</p>
          </div>
        </div>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*,application/pdf"
        className="d-none"
      />
    </div>
  )
}

VoucherUpload.propTypes = {
  onUploadSuccess: PropTypes.func.isRequired,
}

export default VoucherUpload
