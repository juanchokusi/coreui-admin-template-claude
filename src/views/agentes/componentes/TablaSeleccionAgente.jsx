import React, { useMemo } from 'react'
import PropTypes from 'prop-types'
import { CBadge } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilCheckCircle, cilLockLocked } from '@coreui/icons'
import DataTableGenerico from '../../../components/common/DataTableGenerico'
import LogoEntidad from '../../../components/common/LogoEntidad'
import { formatMoneySoles, formatMoneyDivisa } from '../../../utils/validaciones'

const TablaSeleccionAgente = ({ agentes, agenteSeleccionado, onSelectAgente, loading }) => {
  // Definición de Columnas para DataTableGenerico
  const columns = useMemo(() => [
    {
      name: 'Agente / Banco',
      selector: (row) => `${row.nombre_agente || ''} ${row.banco_abreviatura || row.banco_nombre || ''} ${row.numero_cuenta || ''}`,
      sortable: true,
      grow: 2,
      cell: (row) => (
        <div className="d-flex align-items-center py-1">
          <LogoEntidad
            tipo="banco"
            nombre={row.banco_abreviatura || row.banco_nombre || ''}
            src={row.banco_logo_url}
            size={28}
            shape="circle"
            className="me-2 flex-shrink-0"
          />
          <div className="text-truncate" style={{ maxWidth: '170px' }}>
            <strong className="d-block text-truncate text-body" title={row.nombre_agente}>
              {row.nombre_agente}
            </strong>
            <div className="text-body-secondary small font-monospace">
              {row.banco_abreviatura || row.banco_nombre} • {row.numero_cuenta}
            </div>
          </div>
        </div>
      ),
    },
    {
      name: 'Turno',
      selector: (row) => row.estado_turno,
      center: true,
      width: '105px',
      sortable: true,
      cell: (row) => {
        const tieneTurnoAbierto = row.estado_turno === 'ABIERTA'
        return tieneTurnoAbierto ? (
          <CBadge color="success" className="d-inline-flex align-items-center gap-1">
            <CIcon icon={cilCheckCircle} size="sm" /> Abierto
          </CBadge>
        ) : (
          <CBadge color="warning" className="d-inline-flex align-items-center gap-1">
            <CIcon icon={cilLockLocked} size="sm" /> Sin Turno
          </CBadge>
        )
      },
    },
    {
      name: 'Saldo Cuenta',
      selector: (row) => Number(row.saldo_cuenta_actual || 0),
      right: true,
      width: '125px',
      sortable: true,
      cell: (row) => {
        const saldo = Number(row.saldo_cuenta_actual || 0)
        return (
          <strong className={`font-monospace small ${saldo < 0 ? 'text-danger' : 'text-primary'}`}>
            {row.moneda === 'USD' ? formatMoneyDivisa(saldo, 'USD') : formatMoneySoles(saldo)}
          </strong>
        )
      },
    },
    {
      name: 'Saldo Efectivo',
      selector: (row) => Number(row.saldo_efectivo_actual || 0),
      right: true,
      width: '125px',
      sortable: true,
      cell: (row) => {
        const saldo = Number(row.saldo_efectivo_actual || 0)
        return (
          <strong className={`font-monospace small ${saldo < 0 ? 'text-danger' : 'text-success'}`}>
            {row.moneda === 'USD' ? formatMoneyDivisa(saldo, 'USD') : formatMoneySoles(saldo)}
          </strong>
        )
      },
    },
  ], [])

  // Estilo condicional para resaltar el agente actualmente seleccionado
  const conditionalRowStyles = useMemo(() => [
    {
      when: (row) => Boolean(agenteSeleccionado && agenteSeleccionado.id_agente === row.id_agente),
      style: {
        backgroundColor: 'var(--cui-primary-bg-subtle, rgba(50, 31, 219, 0.12))',
        fontWeight: 'bold',
        borderLeft: '4px solid var(--cui-primary, #321fdb)',
      },
    },
  ], [agenteSeleccionado])

  return (
    <div className="tabla-seleccion-agente">
      <DataTableGenerico
        columns={columns}
        data={agentes || []}
        cargando={loading}
        pagination={false}
        buscador={true}
        exportar={false}
        conditionalRowStyles={conditionalRowStyles}
        onRowClicked={(row) => onSelectAgente(row)}
        onRowDoubleClicked={(row) => onSelectAgente(row)}
        highlightOnHover
        pointerOnHover
        dense
        fixedHeader
        fixedHeaderScrollHeight="250px"
        noDataText="No se encontraron agentes activos para esta sucursal."
      />
      <div className="d-flex justify-content-between align-items-center mt-2 px-1">
        <small className="text-body-secondary fst-italic">
          * Haga clic para cargar el agente en el formulario de operaciones.
        </small>
        <small className="text-body-secondary">
          Total: {agentes?.length || 0} agente(s)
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
