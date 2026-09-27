import React, { useState, useEffect } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CFormInput,
  CRow,
  CCol,
  CCard,
  CCardBody,
  CSpinner
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilBuilding } from '@coreui/icons'
import { authService } from '../../../services/authService'
import { useSession } from '../../../hooks/useSession'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'

const ModalSeleccionSucursal = ({ visible, setVisible, onSelect }) => {
  const [sucursales, setSucursales] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const { token } = useSession()

  useEffect(() => {
    if (visible && token) {
      cargarSucursales()
    }
  }, [visible, token])

  const cargarSucursales = async () => {
    setLoading(true)
    setError('')
    try {
      const branches = await authService.getSucursalesPorToken(token)
      setSucursales(branches || [])
    } catch (err) {
      setError(err.message || 'Error al cargar sucursales')
    } finally {
      setLoading(false)
    }
  }

  const sucursalesFiltradas = sucursales.filter(suc => 
    (suc.nombre && suc.nombre.toLowerCase().includes(busqueda.toLowerCase())) ||
    (suc.direccion && suc.direccion.toLowerCase().includes(busqueda.toLowerCase()))
  )

  const handleSelect = (sucursal) => {
    onSelect(sucursal)
    setVisible(false)
  }

  return (
    <CModal visible={visible} onClose={() => setVisible(false)} alignment="center" size="lg">
      <CModalHeader>
        <CModalTitle>Seleccionar Sucursal de Origen</CModalTitle>
      </CModalHeader>
      <CModalBody>
        <CFormInput
          type="text"
          placeholder="Buscar sucursal por nombre o dirección..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="mb-4"
        />
        {loading ? (
          <div className="text-center my-4"><CSpinner color="primary" /></div>
        ) : error ? (
          <AutoDismissAlert color="danger">{error}</AutoDismissAlert>
        ) : (
          <div style={{ maxHeight: '400px', overflowY: 'auto', overflowX: 'hidden' }}>
            <CRow className="g-3">
              {sucursalesFiltradas.map((suc) => (
                <CCol key={suc.id_sucursal} xs={12} sm={6}>
                  <CCard 
                    onClick={() => handleSelect(suc)}
                    className="h-100"
                    style={{ cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={(e) => e.currentTarget.classList.add('border-primary', 'shadow-sm')}
                    onMouseLeave={(e) => e.currentTarget.classList.remove('border-primary', 'shadow-sm')}
                  >
                    <CCardBody className="d-flex align-items-center">
                      <div className="bg-light p-2 rounded-circle me-3">
                        <CIcon icon={cilBuilding} size="lg" className="text-primary" />
                      </div>
                      <div>
                        <h6 className="mb-0 fw-bold">{suc.nombre}</h6>
                        <small className="text-medium-emphasis">{suc.direccion || 'Sin dirección'}</small>
                      </div>
                    </CCardBody>
                  </CCard>
                </CCol>
              ))}
              {sucursalesFiltradas.length === 0 && !loading && (
                <CCol xs={12}>
                  <p className="text-center text-medium-emphasis my-3">No se encontraron sucursales.</p>
                </CCol>
              )}
            </CRow>
          </div>
        )}
      </CModalBody>
    </CModal>
  )
}

export default ModalSeleccionSucursal
