import React from 'react'
import PropTypes from 'prop-types'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  CCloseButton,
  COffcanvasBody,
} from '@coreui/react'
import TablaSeleccionAgente from './TablaSeleccionAgente'
import FormularioMovimientoAgente from './FormularioMovimientoAgente'

const PanelOperacionesAgente = ({
  visible,
  setVisible,
  agentes,
  agenteSeleccionado,
  onSelectAgente,
  tiposTransaccion,
  token,
  onGuardadoExitoso,
  loadingAgentes,
  onAperturarTurno,
}) => {
  return (
    <COffcanvas
      placement="end"
      visible={visible}
      onHide={() => setVisible(false)}
      className="w-50"
      style={{ minWidth: '420px', maxWidth: '640px' }}
    >
      <COffcanvasHeader className="border-bottom">
        <COffcanvasTitle className="h5 mb-0 fw-bold text-primary">
          Operaciones Agente Bancario
        </COffcanvasTitle>
        <CCloseButton className="text-reset" onClick={() => setVisible(false)} />
      </COffcanvasHeader>

      <COffcanvasBody className="p-3">
        {/* SECCIÓN 1: Selección de Agente Asignado a Sucursal */}
        <div className="mb-4">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="mb-0 fw-bold text-body">
              1. Seleccione un Agente Bancario
            </h6>
            <span className="badge bg-body-secondary text-body border">
              Paso 1
            </span>
          </div>
          <TablaSeleccionAgente
            agentes={agentes}
            agenteSeleccionado={agenteSeleccionado}
            onSelectAgente={onSelectAgente}
            loading={loadingAgentes}
          />
        </div>

        <hr className="my-3 text-muted" />

        {/* SECCIÓN 2: Formulario de Operación / Movimiento */}
        <div>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="mb-0 fw-bold text-body">
              2. Generar Movimiento sobre el Agente
            </h6>
            <span className="badge bg-body-secondary text-body border">
              Paso 2
            </span>
          </div>
          <FormularioMovimientoAgente
            key={agenteSeleccionado?.id_agente || 'sin-agente'}
            agenteSeleccionado={agenteSeleccionado}
            tiposTransaccion={tiposTransaccion}
            token={token}
            onGuardadoExitoso={onGuardadoExitoso}
            onAperturarTurno={onAperturarTurno}
          />
        </div>
      </COffcanvasBody>
    </COffcanvas>
  )
}

PanelOperacionesAgente.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  agentes: PropTypes.array.isRequired,
  agenteSeleccionado: PropTypes.object,
  onSelectAgente: PropTypes.func.isRequired,
  tiposTransaccion: PropTypes.array.isRequired,
  token: PropTypes.string.isRequired,
  onGuardadoExitoso: PropTypes.func.isRequired,
  loadingAgentes: PropTypes.bool,
  onAperturarTurno: PropTypes.func,
}

export default PanelOperacionesAgente
