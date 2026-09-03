import React, { useState, useEffect } from 'react'
import {
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
  CSpinner,
  CFormInput,
} from '@coreui/react'
import { remesasService } from '../../../services/remesasService'
import { useSession } from '../../../hooks/useSession'

const TablaRemesasDia = ({ refreshKey }) => {
  const [remesas, setRemesas] = useState([])
  const [cargando, setCargando] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const { token } = useSession()

  useEffect(() => {
    const cargarRemesas = async () => {
      try {
        setCargando(true)
        const data = await remesasService.listarRemesasDelDia(token)
        setRemesas(data || [])
      } catch (error) {
        console.error('Error cargando remesas:', error)
      } finally {
        setCargando(false)
      }
    }

    if (token) {
      cargarRemesas()
    }
  }, [token, refreshKey])

  // Función auxiliar para pintar el badge de estado
  const getBadgeColor = (estado) => {
    switch (estado) {
      case 'REGISTRADA':
        return 'warning'
      case 'PAGADA':
        return 'success'
      case 'EN_TRANSITO':
        return 'info'
      default:
        return 'primary'
    }
  }

  if (cargando && remesas.length === 0) {
    return (
      <div className="text-center my-4">
        <CSpinner color="primary" />
      </div>
    )
  }

  const remesasFiltradas = remesas.filter((remesa) => {
    const termino = busqueda.toLowerCase()
    return (
      (remesa.remitente_nombre || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_nombre || '').toLowerCase().includes(termino) ||
      (remesa.codigo_remesa || '').toLowerCase().includes(termino) ||
      (remesa.estado || '').toLowerCase().includes(termino) ||
      (remesa.monto || '').toString().includes(termino)
    )
  })

  return (
    <>
      <div className="mb-3">
        <CFormInput
          type="text"
          placeholder="Buscar por remitente, beneficiario, estado o monto..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>
      <CTable hover responsive align="middle">
        <CTableHead>
          <CTableRow>
            <CTableHeaderCell>Hora</CTableHeaderCell>
            <CTableHeaderCell>Código</CTableHeaderCell>
            <CTableHeaderCell>Remitente</CTableHeaderCell>
            <CTableHeaderCell>Beneficiario</CTableHeaderCell>
            <CTableHeaderCell>Origen / Destino</CTableHeaderCell>
            <CTableHeaderCell>Monto</CTableHeaderCell>
            <CTableHeaderCell>Estado</CTableHeaderCell>
            <CTableHeaderCell>Canal Cobro</CTableHeaderCell>
          </CTableRow>
        </CTableHead>
        <CTableBody>
          {remesasFiltradas.length === 0 && (
            <CTableRow>
              <CTableDataCell colSpan="8" className="text-center text-muted">
                {busqueda
                  ? 'No se encontraron remesas con ese término.'
                  : 'No hay remesas registradas hoy para esta sucursal.'}
              </CTableDataCell>
            </CTableRow>
          )}
          {/* Aquí iteramos sobre nuestro array de datos reales */}
          {remesasFiltradas.map((remesa) => (
            <CTableRow key={remesa.id_remesa}>
              <CTableDataCell>{remesa.hora}</CTableDataCell>
              <CTableDataCell>
                <strong>{remesa.codigo_remesa || '-'}</strong>
              </CTableDataCell>
              <CTableDataCell>{remesa.remitente_nombre}</CTableDataCell>
              <CTableDataCell>{remesa.beneficiario_nombre}</CTableDataCell>
              <CTableDataCell>
                <div>
                  <strong>Orig:</strong> {remesa.origen}
                </div>
                <div>
                  <strong>Dest:</strong> {remesa.destino}
                </div>
              </CTableDataCell>
              <CTableDataCell>S/ {remesa.monto}</CTableDataCell>
              <CTableDataCell>
                <CBadge color={getBadgeColor(remesa.estado)}>{remesa.estado}</CBadge>
              </CTableDataCell>
              <CTableDataCell className="small">
                {remesa.numero_billetera !== '-'
                  ? `Bill: ${remesa.numero_billetera}`
                  : remesa.numero_cuenta !== '-'
                    ? `Cta: ${remesa.numero_cuenta}`
                    : 'Efectivo'}
              </CTableDataCell>
            </CTableRow>
          ))}
        </CTableBody>
      </CTable>
    </>
  )
}

export default TablaRemesasDia
