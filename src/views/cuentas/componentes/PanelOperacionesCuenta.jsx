import React from 'react'
import PropTypes from 'prop-types'
import {
  COffcanvas,
  COffcanvasHeader,
  COffcanvasTitle,
  CCloseButton,
  COffcanvasBody,
} from '@coreui/react'
import TablaSeleccionCuenta from './TablaSeleccionCuenta'
import FormularioMovimientoCuenta from './FormularioMovimientoCuenta'

const PanelOperacionesCuenta = ({
  visible,
  setVisible,
  cuentas,
  cuentaSeleccionada,
  onSelectCuenta,
  tiposTransaccion,
  token,
  onGuardadoExitoso,
  loadingCuentas,
}) => {
  return (
    <COffcanvas
      placement="end"
      visible={visible}
      onHide={() => setVisible(false)}
      className="w-50"
      style={{ minWidth: '420px', maxWidth: '620px' }}
    >
      <COffcanvasHeader className="border-bottom">
        <COffcanvasTitle className="h5 mb-0 fw-bold text-primary">
          Operaciones Cuentas/Empresa
        </COffcanvasTitle>
        <CCloseButton className="text-reset" onClick={() => setVisible(false)} />
      </COffcanvasHeader>

      <COffcanvasBody className="p-3">
        {/* SECCIÓN 1: Selector de Cuenta */}
        <div className="mb-4">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="mb-0 fw-bold text-dark">
              1. Seleccione una Cuenta Empresa
            </h6>
            <span className="badge bg-light text-dark border">
              Paso 1
            </span>
          </div>
          <TablaSeleccionCuenta
            cuentas={cuentas}
            cuentaSeleccionada={cuentaSeleccionada}
            onSelectCuenta={onSelectCuenta}
            loading={loadingCuentas}
          />
        </div>

        <hr className="my-3 text-muted" />

        {/* SECCIÓN 2: Formulario de Registro de Movimiento */}
        <div>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="mb-0 fw-bold text-dark">
              2. Generar Movimiento sobre la Cuenta
            </h6>
            <span className="badge bg-light text-dark border">
              Paso 2
            </span>
          </div>
          <FormularioMovimientoCuenta
            key={cuentaSeleccionada?.id_cuenta_empresa || 'sin-cuenta'}
            cuentaSeleccionada={cuentaSeleccionada}
            tiposTransaccion={tiposTransaccion}
            token={token}
            onGuardadoExitoso={onGuardadoExitoso}
          />
        </div>
      </COffcanvasBody>
    </COffcanvas>
  )
}

PanelOperacionesCuenta.propTypes = {
  visible: PropTypes.bool.isRequired,
  setVisible: PropTypes.func.isRequired,
  cuentas: PropTypes.array.isRequired,
  cuentaSeleccionada: PropTypes.object,
  onSelectCuenta: PropTypes.func.isRequired,
  tiposTransaccion: PropTypes.array.isRequired,
  token: PropTypes.string.isRequired,
  onGuardadoExitoso: PropTypes.func.isRequired,
  loadingCuentas: PropTypes.bool,
}

export default PanelOperacionesCuenta
