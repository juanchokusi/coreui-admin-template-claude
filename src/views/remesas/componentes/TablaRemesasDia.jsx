import React, { useState, useEffect } from 'react'
import {
  CBadge,
  CSpinner,
  CFormInput,
  CRow,
  CCol,
} from '@coreui/react'
import DataTable from 'react-data-table-component'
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
      (remesa.remitente_dni || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_nombre || '').toLowerCase().includes(termino) ||
      (remesa.beneficiario_dni || '').toLowerCase().includes(termino) ||
      (remesa.codigo_remesa || '').toLowerCase().includes(termino) ||
      (remesa.estado || '').toLowerCase().includes(termino) ||
      (remesa.monto || '').toString().includes(termino)
    )
  })

  const customStyles = {
    headRow: {
      style: {
        backgroundColor: '#f8f9fa',
        color: '#768192',
        fontWeight: '600',
      },
    },
    cells: {
      style: {
        paddingTop: '8px',
        paddingBottom: '8px',
      },
    },
  }

  const ExpandedComponent = ({ data }) => (
    <div className="p-3 bg-light border-bottom">
      <CRow>
        <CCol md={6}>
          <p className="mb-1">
            <strong>ID Remesa:</strong> {data.id_remesa || 'No especificado'}
          </p>
          <p className="mb-1">
            <strong>Agencia Origen:</strong> {data.agencia_origen_id || 'No especificada'}
          </p>
          <p className="mb-1">
            <strong>Agencia Destino:</strong> {data.agencia_destino_id || 'No especificada'}
          </p>
        </CCol>
        <CCol md={6}>
          <p className="mb-1">
            <strong>Comisión:</strong> S/ {data.comision || '0.00'}
          </p>
          <p className="mb-1">
            <strong>Total Pagado:</strong> S/ {data.total_pagado || data.monto}
          </p>
        </CCol>
      </CRow>
    </div>
  )

  const columns = [
    {
      name: 'Hora',
      selector: (row) => row.hora,
      sortable: true,
      width: '75px',
      compact: true,
    },
    {
      name: 'Código',
      selector: (row) => row.codigo_remesa,
      sortable: true,
      width: '110px',
      compact: true,
      cell: (row) => <strong>{row.codigo_remesa || '-'}</strong>,
    },
    {
      name: 'Remitente',
      selector: (row) => row.remitente_nombre,
      sortable: true,
      cell: (row) => (
        <div>
          <div>{row.remitente_nombre}</div>
          {row.remitente_dni && <div className="small text-muted">DNI: {row.remitente_dni}</div>}
        </div>
      ),
      wrap: true,
    },
    {
      name: 'Beneficiario',
      selector: (row) => row.beneficiario_nombre,
      sortable: true,
      cell: (row) => (
        <div>
          <div>{row.beneficiario_nombre}</div>
          {row.beneficiario_dni && <div className="small text-muted">DNI: {row.beneficiario_dni}</div>}
        </div>
      ),
      wrap: true,
    },
    {
      name: 'Origen / Destino',
      cell: (row) => (
        <div className="py-2">
          <div><strong>Orig:</strong> {row.origen}</div>
          <div><strong>Dest:</strong> {row.destino}</div>
        </div>
      ),
      minWidth: '160px',
      wrap: true,
    },
    {
      name: 'Importes',
      selector: (row) => row.monto,
      sortable: true,
      right: true,
      cell: (row) => (
        <div className="text-end text-nowrap">
          <div>Monto: S/ {row.monto}</div>
          <div>Com.: S/ {row.comision}</div>
          <div className="text-success fw-bold">Total: S/ {(Number(row.monto) + Number(row.comision)).toFixed(2)}</div>
        </div>
      ),
    },
    {
      name: 'Estado',
      selector: (row) => row.estado,
      sortable: true,
      cell: (row) => <CBadge color={getBadgeColor(row.estado)}>{row.estado}</CBadge>,
    },
    {
      name: 'Canal Cobro',
      cell: (row) => (
        <span className="small">
          {row.numero_billetera !== '-'
            ? `Bill: ${row.numero_billetera}`
            : row.numero_cuenta !== '-'
              ? `Cta: ${row.numero_cuenta}`
              : 'Efectivo'}
        </span>
      ),
    },
  ]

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
      <div className="border rounded">
        <DataTable
          columns={columns}
          data={remesasFiltradas}
          pagination
          paginationPerPage={15}
          paginationRowsPerPageOptions={[10, 15, 30, 50, 100]}
          paginationComponentOptions={{
            rowsPerPageText: 'Filas por página:',
            rangeSeparatorText: 'de',
            selectAllRowsItem: true,
            selectAllRowsItemText: 'Todos',
          }}
          customStyles={customStyles}
          highlightOnHover
          pointerOnHover
          expandableRows
          expandableRowsComponent={ExpandedComponent}
          noDataComponent={<div className="p-4 text-center text-muted">{busqueda ? 'No se encontraron remesas con ese término.' : 'No hay remesas registradas hoy para esta sucursal.'}</div>}
          responsive
        />
      </div>
    </>
  )
}

export default TablaRemesasDia
