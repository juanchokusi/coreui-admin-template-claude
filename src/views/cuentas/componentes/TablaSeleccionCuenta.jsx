import React, { useState, useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  CFormInput,
  CTable,
  CTableHead,
  CTableRow,
  CTableHeaderCell,
  CTableBody,
  CTableDataCell,
  CBadge,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilSearch } from '@coreui/icons'
import LogoEntidad from '../../../components/common/LogoEntidad'

const TablaSeleccionCuenta = ({ cuentas, cuentaSeleccionada, onSelectCuenta, loading }) => {
  const [busqueda, setBusqueda] = useState('')

  const cuentasFiltradas = useMemo(() => {
    if (!busqueda.trim()) return cuentas
    const term = busqueda.toLowerCase().trim()
    return cuentas.filter((c) => {
      const numCuenta = (c.numero_cuenta || '').toLowerCase()
      const banco = (c.banco_nombre || c.banco_abreviatura || '').toLowerCase()
      const empleado = (c.empleado_asignado_nombre || '').toLowerCase()
      const alias = (c.alias_cuenta || '').toLowerCase()
      return (
        numCuenta.includes(term) ||
        banco.includes(term) ||
        empleado.includes(term) ||
        alias.includes(term)
      )
    })
  }, [cuentas, busqueda])

  const formatMonto = (monto, moneda) => {
    const num = Number(monto) || 0
    const simbolo = moneda === 'USD' ? '$' : 'S/.'
    return `${simbolo} ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  return (
    <div className="tabla-seleccion-cuenta">
      <div className="mb-2">
        <div className="input-group input-group-sm">
          <span className="input-group-text bg-body-secondary">
            <CIcon icon={cilSearch} size="sm" />
          </span>
          <CFormInput
            size="sm"
            placeholder="Buscar por nro. cuenta, banco, empleado..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
      </div>

      <div className="table-responsive border rounded" style={{ maxHeight: '250px', overflowY: 'auto' }}>
        <CTable hover small className="mb-0 align-middle">
          <CTableHead className="sticky-top">
            <CTableRow style={{ fontSize: '0.8rem' }}>
              <CTableHeaderCell>Banco / Cuenta</CTableHeaderCell>
              <CTableHeaderCell>Empleado Asignado</CTableHeaderCell>
              <CTableHeaderCell className="text-end">Saldo Actual</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody style={{ fontSize: '0.82rem' }}>
            {loading ? (
              <CTableRow>
                <CTableDataCell colSpan={3} className="text-center py-4">
                  <CSpinner size="sm" color="primary" /> Cargando cuentas...
                </CTableDataCell>
              </CTableRow>
            ) : cuentasFiltradas.length === 0 ? (
              <CTableRow>
                <CTableDataCell colSpan={3} className="text-center py-3 text-muted">
                  No se encontraron cuentas activas
                </CTableDataCell>
              </CTableRow>
            ) : (
              cuentasFiltradas.map((cuenta) => {
                const isSelected =
                  cuentaSeleccionada &&
                  cuentaSeleccionada.id_cuenta_empresa === cuenta.id_cuenta_empresa
                const saldoNum = Number(cuenta.saldo_actual) || 0

                return (
                  <CTableRow
                    key={cuenta.id_cuenta_empresa}
                    active={isSelected}
                    onClick={() => onSelectCuenta(cuenta)}
                    onDoubleClick={() => onSelectCuenta(cuenta)}
                    style={{ cursor: 'pointer' }}
                    className={`user-select-none ${isSelected ? 'table-primary border-primary' : ''}`}
                    title="Haga clic o doble clic para seleccionar esta cuenta"
                  >
                    <CTableDataCell>
                      <div className="d-flex align-items-center">
                        <LogoEntidad
                          tipo="banco"
                          nombre={cuenta.banco_abreviatura || cuenta.banco_nombre || ''}
                          size={24}
                          className="me-2 flex-shrink-0"
                        />
                        <div>
                          <strong>{cuenta.banco_abreviatura || cuenta.banco_nombre}</strong>
                          <div className="text-muted small font-monospace">
                            {cuenta.numero_cuenta}
                          </div>
                        </div>
                      </div>
                    </CTableDataCell>
                    <CTableDataCell>
                      {cuenta.empleado_asignado_nombre ? (
                        <span>{cuenta.empleado_asignado_nombre}</span>
                      ) : (
                        <span className="badge bg-secondary">Sin asignar</span>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      <strong className={saldoNum < 0 ? 'text-danger' : 'text-success'}>
                        {formatMonto(saldoNum, cuenta.moneda)}
                      </strong>
                      <div>
                        <CBadge color={cuenta.moneda === 'USD' ? 'info' : 'secondary'} className="small">
                          {cuenta.moneda}
                        </CBadge>
                      </div>
                    </CTableDataCell>
                  </CTableRow>
                )
              })
            )}
          </CTableBody>
        </CTable>
      </div>
      <div className="d-flex justify-content-between align-items-center mt-1 px-1">
        <small className="text-muted fst-italic">
          * Haga clic en una fila para cargar la cuenta en el formulario.
        </small>
        <small className="text-muted">
          Total: {cuentasFiltradas.length} cuenta(s)
        </small>
      </div>
    </div>
  )
}

TablaSeleccionCuenta.propTypes = {
  cuentas: PropTypes.array.isRequired,
  cuentaSeleccionada: PropTypes.object,
  onSelectCuenta: PropTypes.func.isRequired,
  loading: PropTypes.bool,
}

export default TablaSeleccionCuenta
