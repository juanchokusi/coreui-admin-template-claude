import React from 'react'
import {
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
} from '@coreui/react'

const TablaRemesasDia = () => {
  // Datos simulados por ahora (luego vendrán de la base de datos)
  const remesasDePrueba = [
    {
      id: 1,
      hora: '10:15',
      remitente: 'Juan Pérez',
      beneficiario: 'María López',
      origen: 'Lima',
      destino: 'Trujillo',
      monto: '500.00',
      comision: '15.00',
      usuario: 'cajero1',
      estado: 'REGISTRADA',
      nroBilletera: '999888777',
      nroCuenta: '-',
      observacion: 'Ninguna',
    },
    {
      id: 2,
      hora: '11:30',
      remitente: 'Carlos Ruiz',
      beneficiario: 'Ana Gómez',
      origen: 'Arequipa',
      destino: 'Lima',
      monto: '1200.00',
      comision: '30.00',
      usuario: 'cajero2',
      estado: 'PAGADA',
      nroBilletera: '-',
      nroCuenta: '191-11111111',
      observacion: 'Urgente',
    },
  ]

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

  return (
    <CTable hover responsive align="middle">
      <CTableHead color="light">
        <CTableRow>
          <CTableHeaderCell>Hora</CTableHeaderCell>
          <CTableHeaderCell>Remitente</CTableHeaderCell>
          <CTableHeaderCell>Beneficiario</CTableHeaderCell>
          <CTableHeaderCell>Origen / Destino</CTableHeaderCell>
          <CTableHeaderCell>Monto</CTableHeaderCell>
          <CTableHeaderCell>Estado</CTableHeaderCell>
          <CTableHeaderCell>Canal Cobro</CTableHeaderCell>
        </CTableRow>
      </CTableHead>
      <CTableBody>
        {/* Aquí iteramos sobre nuestro array de datos */}
        {remesasDePrueba.map((remesa) => (
          <CTableRow key={remesa.id}>
            <CTableDataCell>{remesa.hora}</CTableDataCell>
            <CTableDataCell>{remesa.remitente}</CTableDataCell>
            <CTableDataCell>{remesa.beneficiario}</CTableDataCell>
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
              {remesa.nroBilletera !== '-'
                ? `Bill: ${remesa.nroBilletera}`
                : `Cta: ${remesa.nroCuenta}`}
            </CTableDataCell>
          </CTableRow>
        ))}
      </CTableBody>
    </CTable>
  )
}

export default TablaRemesasDia
