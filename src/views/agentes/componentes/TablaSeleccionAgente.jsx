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
import { cilSearch, cilCheckCircle, cilLockLocked } from '@coreui/icons'
import LogoEntidad from '../../../components/common/LogoEntidad'

const TablaSeleccionAgente = ({ agentes, agenteSeleccionado, onSelectAgente, loading }) => {
  const [busqueda, setBusqueda] = useState('')

  const agentesFiltrados = useMemo(() => {
    if (!busqueda.trim()) return agentes
    const term = busqueda.toLowerCase().trim()
    return agentes.filter((a) => {
      const nomAgente = (a.nombre_agente || '').toLowerCase()
      const banco = (a.banco_nombre || a.banco_abreviatura || '').toLowerCase()
      const numCuenta = (a.numero_cuenta || '').toLowerCase()
      return nomAgente.includes(term) || banco.includes(term) || numCuenta.includes(term)
    })
  }, [agentes, busqueda])

  const formatMonto = (monto, moneda = 'PEN') => {
    const num = Number(monto) || 0
    const simbolo = moneda === 'USD' ? '$' : 'S/.'
    return `${simbolo} ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  return (
    <div className="tabla-seleccion-agente">
      <div className="mb-2">
        <div className="input-group input-group-sm">
          <span className="input-group-text bg-light">
            <CIcon icon={cilSearch} size="sm" />
          </span>
          <CFormInput
            size="sm"
            placeholder="Buscar por nombre de agente, banco, nro. cuenta..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
      </div>

      <div className="table-responsive border rounded" style={{ maxHeight: '250px', overflowY: 'auto' }}>
        <CTable hover small className="mb-0 align-middle">
          <CTableHead color="light" className="sticky-top">
            <CTableRow style={{ fontSize: '0.78rem' }}>
              <CTableHeaderCell>Agente / Banco</CTableHeaderCell>
              <CTableHeaderCell className="text-center" style={{ width: '85px' }}>Turno</CTableHeaderCell>
              <CTableHeaderCell className="text-end" style={{ width: '105px' }}>Saldo Cuenta</CTableHeaderCell>
              <CTableHeaderCell className="text-end" style={{ width: '105px' }}>Saldo Efectivo</CTableHeaderCell>
            </CTableRow>
          </CTableHead>
          <CTableBody style={{ fontSize: '0.80rem' }}>
            {loading ? (
              <CTableRow>
                <CTableDataCell colSpan={4} className="text-center py-4">
                  <CSpinner size="sm" color="primary" /> Cargando agentes de la sucursal...
                </CTableDataCell>
              </CTableRow>
            ) : agentesFiltrados.length === 0 ? (
              <CTableRow>
                <CTableDataCell colSpan={4} className="text-center py-3 text-muted">
                  No se encontraron agentes activos para esta sucursal
                </CTableDataCell>
              </CTableRow>
            ) : (
              agentesFiltrados.map((agente) => {
                const isSelected =
                  agenteSeleccionado &&
                  agenteSeleccionado.id_agente === agente.id_agente
                const saldoCuenta = Number(agente.saldo_cuenta_actual) || 0
                const saldoEfectivo = Number(agente.saldo_efectivo_actual) || 0
                const tieneTurnoAbierto = agente.estado_turno === 'ABIERTA'

                return (
                  <CTableRow
                    key={agente.id_agente}
                    active={isSelected}
                    onClick={() => onSelectAgente(agente)}
                    onDoubleClick={() => onSelectAgente(agente)}
                    style={{ cursor: 'pointer' }}
                    className={`user-select-none ${isSelected ? 'table-primary border-primary' : ''}`}
                    title="Haga clic para seleccionar este agente"
                  >
                    <CTableDataCell>
                      <div className="d-flex align-items-center">
                        <LogoEntidad
                          tipo="banco"
                          nombre={agente.banco_abreviatura || agente.banco_nombre || ''}
                          size={28}
                          className="me-2 flex-shrink-0"
                        />
                        <div className="text-truncate" style={{ maxWidth: '160px' }}>
                          <strong className="d-block text-truncate" title={agente.nombre_agente}>
                            {agente.nombre_agente}
                          </strong>
                          <div className="text-muted small font-monospace">
                            {agente.banco_abreviatura || agente.banco_nombre} • {agente.numero_cuenta}
                          </div>
                        </div>
                      </div>
                    </CTableDataCell>
                    <CTableDataCell className="text-center">
                      {tieneTurnoAbierto ? (
                        <CBadge color="success" className="d-inline-flex align-items-center gap-1">
                          <CIcon icon={cilCheckCircle} size="sm" /> Abierto
                        </CBadge>
                      ) : (
                        <CBadge color="warning" className="d-inline-flex align-items-center gap-1">
                          <CIcon icon={cilLockLocked} size="sm" /> Sin Turno
                        </CBadge>
                      )}
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      <strong className={saldoCuenta < 0 ? 'text-danger' : 'text-primary'}>
                        {formatMonto(saldoCuenta, agente.moneda)}
                      </strong>
                    </CTableDataCell>
                    <CTableDataCell className="text-end">
                      <strong className={saldoEfectivo < 0 ? 'text-danger' : 'text-success'}>
                        {formatMonto(saldoEfectivo, agente.moneda)}
                      </strong>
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
          * Haga clic para cargar el agente en el formulario de operaciones.
        </small>
        <small className="text-muted">
          Total: {agentesFiltrados.length} agente(s)
        </small>
      </div>
    </div>
  )
}

TablaSeleccionAgente.propTypes = {
  agentes: PropTypes.array.isRequired,
  agenteSeleccionado: PropTypes.object,
  onSelectAgente: PropTypes.func.isRequired,
  loading: PropTypes.bool,
}

export default TablaSeleccionAgente
