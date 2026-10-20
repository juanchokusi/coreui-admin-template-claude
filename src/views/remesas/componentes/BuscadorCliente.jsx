import React, { useState } from 'react'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'
import {
  buscarCliente, buscarClientesPorNombreYApellido, buscarClienteCompleto } from '../../../services/clientesService'
import {
  CInputGroup,
  CFormInput,
  CButton,
  CFormSelect,
  CSpinner,
  CFormLabel,
  CListGroup,
  CListGroupItem,
  CBadge,
} from '@coreui/react'
import ModalCreacionRapidaClientes from '../../clientes/componentes/ModalCreacionRapidaClientes'
import { useSession } from '../../../hooks/useSession'
import {
  isValidDocumento,
  isValidSearchName,
  isValidPhone,
  isValidCuenta,
  isPartialDocumento,
  isPartialSearchName,
  isPartialPhone,
  isPartialCuenta,
  toUpperCaseText,
} from '../../../utils/validaciones'

const BuscadorCliente = ({
  label,
  onClienteSeleccionado,
  onResultadosObtenidos,
  modoCompleto = false,
  ocultarAlertaInterna = false,
  onCerrarAcordeon,
}) => {
  const [busqueda, setBusqueda] = useState('')
  const [busquedaNombres, setBusquedaNombres] = useState('')
  const [busquedaApellidos, setBusquedaApellidos] = useState('')
  const [mensaje, setMensaje] = useState(null)
  const [modalVisible, setModalVisible] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [clienteEncontrado, setClienteEncontrado] = useState(null)
  const [tipoBusqueda, setTipoBusqueda] = useState('DOCUMENTO')
  const [resultados, setResultados] = useState([])
  const [clienteResaltado, setClienteResaltado] = useState(null)

  // Extraemos el token de la sesión
  const { token } = useSession()

  const tipoDocumentoTexto = (tipo) => {
    if (tipo === 'DOCUMENTO') return 'Documento'
    if (tipo === 'DOCUMENTO') return 'Documento'
    if (tipo === 'NOMBRES_APELLIDOS') return 'Nombres y Apellidos'
    if (tipo === 'TELEFONO') return 'Teléfono'
    if (tipo === 'CUENTA') return 'Cuenta'
    return tipo
  }

  const handleTipoBusquedaChange = (e) => {
    setTipoBusqueda(e.target.value)
    setBusqueda('') // Limpiamos el input al cambiar de tipo
    setBusquedaNombres('')
    setBusquedaApellidos('')
    setMensaje(null)
    setClienteEncontrado(null)
    setResultados([])
    setClienteResaltado(null)
  }

  const handleBusquedaChange = (e) => {
    let val = e.target.value
    // VALIDACIONES EN TIEMPO REAL
    if (tipoBusqueda === 'DOCUMENTO') {
      if (!isPartialDocumento(val)) return
      val = toUpperCaseText(val)
    } else {
      if (tipoBusqueda === 'TELEFONO' && !isPartialPhone(val)) return
      if (tipoBusqueda === 'CUENTA' && !isPartialCuenta(val)) return
    }

    setBusqueda(val)
  }

  const handleBusquedaNombresChange = (e) => {
    const val = e.target.value
    if (!isPartialSearchName(val)) return
    setBusquedaNombres(toUpperCaseText(val))
  }

  const handleBusquedaApellidosChange = (e) => {
    const val = e.target.value
    if (!isPartialSearchName(val)) return
    setBusquedaApellidos(toUpperCaseText(val))
  }

  const handleBuscar = async () => {
    if (tipoBusqueda === 'NOMBRES_APELLIDOS') {
      const nomTrim = busquedaNombres.trim()
      const apeTrim = busquedaApellidos.trim()

      if (!nomTrim && !apeTrim) {
        setMensaje({ tipo: 'warning', texto: 'Falta ingresar el nombre y el apellido.' })
        return
      } else if (!nomTrim) {
        setMensaje({ tipo: 'warning', texto: 'Falta ingresar el nombre.' })
        return
      } else if (!apeTrim) {
        setMensaje({ tipo: 'warning', texto: 'Falta ingresar el apellido.' })
        return
      }

      if (!isValidSearchName(nomTrim) || !isValidSearchName(apeTrim)) {
        setMensaje({ tipo: 'danger', texto: 'El nombre y el apellido deben tener al menos 2 caracteres cada uno.' })
        return
      }
    } else {
      if (!busqueda) return // No buscar si está vacío
      // VALIDACIONES ANTES DE BUSCAR
      if (tipoBusqueda === 'DOCUMENTO' && !isValidDocumento(busqueda)) {
        setMensaje({ tipo: 'danger', texto: 'El documento debe tener entre 8 y 15 caracteres.' })
        return
      }
      if (tipoBusqueda === 'TELEFONO' && !isValidPhone(busqueda)) {
        setMensaje({ tipo: 'danger', texto: 'El teléfono debe tener entre 9 y 12 dígitos.' })
        return
      }
      if (tipoBusqueda === 'CUENTA' && !isValidCuenta(busqueda)) {
        setMensaje({ tipo: 'danger', texto: 'El número de cuenta contiene caracteres inválidos.' })
        return
      }
    }

    setCargando(true)
    setMensaje(null)
    setClienteEncontrado(null)

    // Llamamos a Supabase enviando también el token
    let resultado = null
    if (modoCompleto) {
      resultado = await buscarClienteCompleto(busqueda, tipoBusqueda, busquedaNombres, busquedaApellidos, token)
    } else {
      if (tipoBusqueda === 'NOMBRES_APELLIDOS') {
        resultado = await buscarClientesPorNombreYApellido(busquedaNombres, busquedaApellidos, token)
      } else {
        resultado = await buscarCliente(busqueda, tipoBusqueda, token)
      }
    }

    if (resultado && (!Array.isArray(resultado) || resultado.length > 0)) {
      const esArreglo = Array.isArray(resultado)
      
      // Si la función onResultadosObtenidos existe, pasamos todos los resultados
      if (onResultadosObtenidos) {
        onResultadosObtenidos(esArreglo ? resultado : [resultado])
        setMensaje({
          tipo: 'success',
          texto: `Se encontraron ${esArreglo ? resultado.length : 1} clientes.`,
        })
      } else {
        if (tipoBusqueda === 'NOMBRES_APELLIDOS' && esArreglo && resultado.length > 1) {
          const limitados = resultado.slice(0, 100)
          setResultados(limitados)
          setMensaje({
            tipo: 'success',
            texto: `Se encontraron ${resultado.length > 100 ? '+100' : resultado.length} coincidencia(s). Haga doble click para seleccionar uno de la lista.`,
          })
        } else {
          // Modo Remesas (Seleccionar uno) o si solo hubo 1 resultado
          const primerCliente = esArreglo ? resultado[0] : resultado
          
          if (primerCliente.estado_empresa === 'BLOQUEADO') {
            setMensaje({
              tipo: 'danger',
              texto: `Cliente BLOQUEADO para operar en esta empresa. Motivo: ${primerCliente.observaciones_empresa || 'Consulte con administración'}.`,
            })
            setCargando(false)
            return
          }

          setClienteEncontrado(primerCliente)
          const esObservado = primerCliente.estado_empresa === 'OBSERVADO'
          setMensaje({
            tipo: esObservado ? 'warning' : 'success',
            texto: esObservado
              ? `Cliente OBSERVADO en esta empresa: ${primerCliente.observaciones_empresa || 'Verificar documentación antes de continuar'}`
              : 'Cliente encontrado',
            nombre: primerCliente.razon_social || `${primerCliente.nombres} ${primerCliente.apellidos}`,
            documento: primerCliente.numero_documento,
            estado_empresa: primerCliente.estado_empresa || 'ACTIVO',
            observaciones_empresa: primerCliente.observaciones_empresa
          })

          if (onClienteSeleccionado) {
            onClienteSeleccionado(primerCliente)
          }

          if (onCerrarAcordeon) {
            onCerrarAcordeon()
          }
        }
      }
    } else {
      setMensaje({ tipo: 'warning', texto: 'Cliente no encontrado.' })
      if (onResultadosObtenidos) onResultadosObtenidos([]) // Limpiar tabla si es que se usaba
    }

    setCargando(false)
  }

  const getCuentaDetalle = () => null
  const getBilleteraDetalle = () => null

  return (
    <div className="mb-1">
      <span className="small d-block fw-semibold mb-1">{label}</span>
      <CInputGroup size="sm">
        {/* Selector de Tipo de Búsqueda */}
        <CFormSelect
          className="flex-grow-0 w-auto"
          value={tipoBusqueda}
          onChange={handleTipoBusquedaChange}
        >
          <option value="DOCUMENTO">Documento (DNI/CE/RUC)</option>
          <option value="NOMBRES_APELLIDOS">Nombres y Apellidos</option>
          <option value="TELEFONO">Teléfono (Billetera)</option>
          <option value="CUENTA">Nro. Cuenta</option>
        </CFormSelect>

        {tipoBusqueda === 'NOMBRES_APELLIDOS' ? (
          <>
            <CFormInput
              placeholder="Nombres..."
              value={busquedaNombres}
              onChange={handleBusquedaNombresChange}
              onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
            />
            <CFormInput
              placeholder="Apellidos..."
              value={busquedaApellidos}
              onChange={handleBusquedaApellidosChange}
              onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
            />
          </>
        ) : (
          <CFormInput
            placeholder="Escriba aquí..."
            value={busqueda}
            onChange={handleBusquedaChange}
            onKeyDown={(e) => e.key === 'Enter' && handleBuscar()}
          />
        )}
        <CButton type="button" color="secondary" size="sm" onClick={handleBuscar} disabled={cargando}>
          {cargando ? <CSpinner size="sm" /> : 'Buscar'}
        </CButton>
      </CInputGroup>

      {/* Si hay un mensaje, lo mostramos debajo del input */}
      {mensaje && (
        <div className="mt-1">
          {mensaje.tipo === 'success' ? (
            !ocultarAlertaInterna && (
              <AutoDismissAlert color="success" className="p-2 mb-0 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small text-muted">Cliente seleccionado:</span>
                  <CBadge color="success" size="sm">ACTIVO</CBadge>
                </div>
                <span className="fw-bold fs-6 text-dark">{mensaje.nombre}</span>
                <span className="small text-muted mb-1">{tipoDocumentoTexto(tipoBusqueda)}: {mensaje.documento}</span>
                {getCuentaDetalle() && (
                  <span className="small fw-bold text-primary">{getCuentaDetalle()}</span>
                )}
                {getBilleteraDetalle() && (
                  <span className="small fw-bold text-primary">{getBilleteraDetalle()}</span>
                )}
              </AutoDismissAlert>
            )
          ) : mensaje.tipo === 'danger' ? (
            <div className="d-flex align-items-center gap-2">
              <AutoDismissAlert color="danger" className="p-1 px-2 mb-0 flex-grow-1 small fw-semibold">
                ⚠️ {mensaje.texto}
              </AutoDismissAlert>
            </div>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <AutoDismissAlert color="warning" className="p-1 px-2 mb-0 flex-grow-1 small">
                {mensaje.texto}
              </AutoDismissAlert>
              <CButton color="primary" size="sm" onClick={() => setModalVisible(true)}>
                + Crear Nuevo
              </CButton>
            </div>
          )}
        </div>
      )}

      {!clienteEncontrado && resultados.length > 0 && (
        <CListGroup className="mt-2 mb-1" style={{ maxHeight: '300px', overflowY: 'auto' }}>
          {resultados.map((cliente) => {
            const estado = cliente.estado_empresa || 'ACTIVO'
            const esBloqueado = estado === 'BLOQUEADO'
            const colorBadge = esBloqueado ? 'danger' : estado === 'OBSERVADO' ? 'warning' : 'success'

            return (
              <CListGroupItem 
                key={cliente.id_cliente} 
                component="button"
                active={clienteResaltado?.id_cliente === cliente.id_cliente}
                className={`d-flex justify-content-between align-items-center ${esBloqueado ? 'border-danger' : ''}`}
                onClick={() => setClienteResaltado(cliente)}
                onDoubleClick={() => {
                  if (esBloqueado) {
                    setMensaje({
                      tipo: 'danger',
                      texto: `Cliente BLOQUEADO en esta empresa. Motivo: ${cliente.observaciones_empresa || 'Sin observaciones'}. No se permite su selección.`,
                    })
                    return
                  }
                  setClienteEncontrado(cliente)
                  setResultados([])
                  const esObs = estado === 'OBSERVADO'
                  setMensaje({
                    tipo: esObs ? 'warning' : 'success',
                    texto: esObs 
                      ? `Cliente OBSERVADO en esta empresa: ${cliente.observaciones_empresa || 'Verificar documentación'}` 
                      : 'Cliente encontrado',
                    nombre: cliente.razon_social || `${cliente.nombres} ${cliente.apellidos}`,
                    documento: cliente.numero_documento,
                    estado_empresa: estado,
                    observaciones_empresa: cliente.observaciones_empresa
                  })
                  if (onClienteSeleccionado) onClienteSeleccionado(cliente)
                  if (onCerrarAcordeon) onCerrarAcordeon()
                }}
              >
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <strong>{cliente.razon_social || `${cliente.nombres} ${cliente.apellidos}`}</strong>
                    <CBadge color={colorBadge} size="sm">{estado}</CBadge>
                  </div>
                  <div className={`small ${clienteResaltado?.id_cliente === cliente.id_cliente ? 'text-white' : 'text-muted'}`}>
                    {cliente.tipo_documento}: {cliente.numero_documento}
                    {cliente.observaciones_empresa && (
                      <span className="ms-2 fst-italic">({cliente.observaciones_empresa})</span>
                    )}
                  </div>
                </div>
              </CListGroupItem>
            )
          })}
        </CListGroup>
      )}

      {/* El modal que aparece cuando se hace clic en "Crear Nuevo" o "Agregar Cuenta/Billetera" */}
      <ModalCreacionRapidaClientes
        visible={modalVisible}
        setVisible={setModalVisible}
        clienteExistente={clienteEncontrado}
        onGuardar={(nuevoCliente) => {
          // 1. Seteamos al cliente como "encontrado" para que aparezcan los Selects de cuentas/billeteras
          setClienteEncontrado(nuevoCliente)

          // 2. Actualizamos los inputs de búsqueda visualmente
          setBusqueda(nuevoCliente.numero_documento)
          setTipoBusqueda(nuevoCliente.tipo_documento === 'RUC' ? 'DNI' : 'DNI') // Mantenemos DNI/CE como genérico

          // 3. Mostramos el mensaje de éxito
          const nombreAMostrar =
            nuevoCliente.razon_social || `${nuevoCliente.nombres} ${nuevoCliente.apellidos}`
          setMensaje({ 
            tipo: 'success', 
            texto: 'Cliente creado',
            nombre: nombreAMostrar,
            documento: nuevoCliente.numero_documento 
          })

          if (onClienteSeleccionado) onClienteSeleccionado(nuevoCliente)

          if (onCerrarAcordeon) {
            onCerrarAcordeon()
          }
        }}
      />
    </div>
  )
}

export default BuscadorCliente
