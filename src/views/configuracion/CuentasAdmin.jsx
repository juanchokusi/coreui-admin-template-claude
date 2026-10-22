import React, { useState, useEffect } from 'react'
import SelectGenerico from '../../components/common/SelectGenerico'
import {
  CCard,
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CBadge,
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CForm,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CFormSwitch,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus, cilPencil, cilUser, cilBank, cilBan } from '@coreui/icons'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import LogoEntidad from '../../components/common/LogoEntidad'
import { useSession } from '../../hooks/useSession'
import { cuentasEmpresaService } from '../../services/cuentasEmpresaService'
import { bancoService } from '../../services/bancoServices'
import { employeeService } from '../../services/employeeService'
import AutoDismissAlert from '../../components/common/AutoDismissAlert'
import { toUpperCaseText } from '../../utils/validaciones'

const CuentasAdmin = () => {
  const { token, id_empresa, rol } = useSession()

  // 1. Estados reactivos
  const [cuentas, setCuentas] = useState([])
  const [bancos, setBancos] = useState([])
  const [empleados, setEmpleados] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [modalAsignacionVisible, setModalAsignacionVisible] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Estado para el formulario de Cuenta
  const [formData, setFormData] = useState({
    id_cuenta_empresa: null,
    id_banco: '',
    numero_cuenta: '',
    moneda: 'PEN',
    tipo_cuenta: 'AHORROS',
    cci: '',
    alias_cuenta: '',
    saldo_inicial: 0,
    activo: true,
  })

  const [cuentaSeleccionada, setCuentaSeleccionada] = useState(null)
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState('')

  const misAcciones = [
    {
      id: 'editar',
      icono: cilPencil,
      color: 'info',
      title: 'Editar datos',
      onClick: (row) => handleEditar(row)
    },
    {
      id: 'asignar',
      icono: cilUser,
      color: 'success',
      title: 'Asignar a empleado',
      onClick: (row) => handleAbrirAsignacion(row),
      show: () => rol === 'ADMIN' || rol === 'SUPERVISOR'
    }
  ]

  // 2. Cargar datos iniciales
  const cargarCuentas = async () => {
    if (!token) return
    try {
      setLoading(true)
      setError('')
      const data = await cuentasEmpresaService.listarCuentasEmpresa(token, id_empresa)
      setCuentas(data)
    } catch (err) {
      setError(err.message || 'Error al cargar cuentas.')
    } finally {
      setLoading(false)
    }
  }

  const cargarDependencias = async () => {
    if (!token) return
    try {
      const banks = await bancoService.listarBancosActivos(token)
      setBancos(banks)
      const emps = await employeeService.listarEmpleados(token)
      setEmpleados(emps.filter(e => e.activo))
    } catch (err) {
      console.error("Error al cargar dependencias:", err)
    }
  }

  useEffect(() => {
    cargarDependencias()
    cargarCuentas()
  }, [token, id_empresa])

  // 3. Preparar formulario para nueva cuenta
  const handleNuevo = () => {
    setError('')
    setSuccess('')
    setFormData({
      id_cuenta_empresa: null,
      id_banco: '',
      numero_cuenta: '',
      moneda: 'PEN',
      tipo_cuenta: 'AHORROS',
      cci: '',
      alias_cuenta: '',
      saldo_inicial: 0,
      activo: true,
    })
    setModalVisible(true)
  }

  // 4. Preparar formulario para editar
  const handleEditar = (cuenta) => {
    setError('')
    setSuccess('')
    setFormData({
      id_cuenta_empresa: cuenta.id_cuenta_empresa,
      id_banco: cuenta.id_banco,
      numero_cuenta: cuenta.numero_cuenta,
      moneda: cuenta.moneda,
      tipo_cuenta: cuenta.tipo_cuenta,
      cci: cuenta.cci || '',
      alias_cuenta: cuenta.alias_cuenta || '',
      saldo_inicial: cuenta.saldo_actual,
      activo: cuenta.activo,
    })
    setModalVisible(true)
  }

  // 5. Guardar Cuenta
  const handleGuardar = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!formData.id_banco || !formData.numero_cuenta) {
      setError('El banco y el número de cuenta son obligatorios.')
      return
    }

    try {
      if (formData.id_cuenta_empresa) {
        // Actualizar
        await cuentasEmpresaService.actualizarCuentaEmpresa(token, formData)
        setSuccess('Cuenta actualizada correctamente.')
      } else {
        // Crear
        await cuentasEmpresaService.crearCuentaEmpresa(token, { ...formData, id_empresa })
        setSuccess('Cuenta creada correctamente.')
      }
      setModalVisible(false)
      cargarCuentas()
    } catch (err) {
      setError(err.message || 'Error al guardar la cuenta.')
    }
  }

  // 6. Asignar a Empleado
  const handleAbrirAsignacion = (cuenta) => {
    setCuentaSeleccionada(cuenta)
    setEmpleadoSeleccionado(cuenta.empleado_asignado_id || '')
    setModalAsignacionVisible(true)
  }

  const handleGuardarAsignacion = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      await cuentasEmpresaService.asignarCuentaEmpleado(
        token, 
        cuentaSeleccionada.id_cuenta_empresa, 
        empleadoSeleccionado === '' ? null : parseInt(empleadoSeleccionado)
      )
      setSuccess('Asignación actualizada con éxito.')
      setModalAsignacionVisible(false)
      cargarCuentas()
    } catch (err) {
      setError(err.message || 'Error al actualizar asignación.')
    }
  }

  // Configuración de la tabla
  const columnas = [
    { name: 'Alias', selector: row => row.alias_cuenta, sortable: true },
    { 
      name: 'Nro. Cuenta', 
      selector: row => row.numero_cuenta, 
      sortable: true,
      minWidth: '180px',
      cell: row => <strong>{row.numero_cuenta || '-'}</strong>
    },
    { 
      name: 'CCI', 
      selector: row => row.cci, 
      sortable: true,
      cell: row => <span className="text-muted small">{row.cci || '-'}</span>
    },
    { 
      name: 'Banco', 
      selector: row => row.banco_abreviatura, 
      sortable: true,
      minWidth: '130px',
      cell: (row) => {
        const bancoInfo = bancos.find((b) => b.id_banco === row.id_banco)
        const logoSrc = row.banco_logo_url || bancoInfo?.logo_url || null

        return (
          <div className="d-flex align-items-center gap-2">
            <LogoEntidad
              tipo="banco"
              src={logoSrc}
              nombre={row.banco_abreviatura || row.banco_nombre}
              size={28}
              shape="circle"
            />
            <span className="fw-semibold">{row.banco_abreviatura}</span>
          </div>
        )
      }
    },
    { name: 'Tipo', selector: row => row.tipo_cuenta, sortable: true },
    { name: 'Moneda', selector: row => row.moneda, sortable: true },
    { 
      name: 'Saldo Actual', 
      selector: row => row.saldo_actual, 
      sortable: true,
      right: true,
      cell: row => {
        const symbol = row.moneda === 'USD' ? '$' : 'S/'
        return (
          <div className="text-end text-nowrap">
            <span className="fw-bold text-success">{symbol} {Number(row.saldo_actual || 0).toFixed(2)}</span>
          </div>
        )
      }
    },
    { 
      name: 'Asignado a', 
      selector: row => row.empleado_asignado_nombre, 
      sortable: true, 
      cell: row => row.empleado_asignado_nombre || <span className="text-muted">No asignado</span> 
    },
    { 
      name: 'Estado (Uso)', 
      selector: row => row.estado, 
      sortable: true,
      cell: row => (
        <CBadge color={row.estado === 'ENUSO' ? 'success' : row.estado === 'INACTIVO' ? 'danger' : 'info'}>
          {row.estado}
        </CBadge>
      )
    },
    { 
      name: 'Activo', 
      selector: row => row.activo, 
      cell: row => (
        <CBadge color={row.activo ? 'success' : 'danger'}>
          {row.activo ? 'Sí' : 'No'}
        </CBadge>
      )
    },
  ]

  return (
    <CRow>
      <CCol xs={12}>
        <CCard className="mb-4">
          <CCardHeader className="d-flex justify-content-between align-items-center">
            <strong>
              <CIcon icon={cilBank} className="me-2" />
              Administración de Cuentas Empresa
            </strong>
            <CButton color="primary" size="sm" onClick={handleNuevo}>
              <CIcon icon={cilPlus} className="me-1" />
              Nueva Cuenta
            </CButton>
          </CCardHeader>
          <CCardBody>
            {error && <AutoDismissAlert color="danger" message={error} onClose={() => setError('')} />}
            {success && <AutoDismissAlert color="success" message={success} onClose={() => setSuccess('')} />}

            <DataTableGenerico
              data={cuentas}
              columns={columnas}
              cargando={loading}
              accionesFila={misAcciones}
              buscador={true}
              exportar={true}
              nombreExportacion="cuentas_empresa"
            />
          </CCardBody>
        </CCard>
      </CCol>

      {/* Modal Crear/Editar Cuenta */}
      <CModal visible={modalVisible} onClose={() => setModalVisible(false)} backdrop="static" size="lg">
        <CForm onSubmit={handleGuardar}>
          <CModalHeader onClose={() => setModalVisible(false)}>
            <CModalTitle>{formData.id_cuenta_empresa ? 'Editar Cuenta' : 'Nueva Cuenta'}</CModalTitle>
          </CModalHeader>
          <CModalBody>
            <CRow className="mb-3">
              <CCol md={6}>
                <CFormLabel>Banco *</CFormLabel>
                <SelectGenerico
                  value={bancos.map(b => ({ value: b.id_banco, label: `${b.nombre} (${b.abreviatura})` })).find(opt => opt.value === formData.id_banco) || null}
                  onChange={(option) => setFormData({ ...formData, id_banco: option ? option.value : '' })}
                  options={bancos.map(b => ({ value: b.id_banco, label: `${b.nombre} (${b.abreviatura})` }))}
                  placeholder="Seleccione un banco..."
                  isClearable
                  required
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel>Número de Cuenta *</CFormLabel>
                <CFormInput
                  type="text"
                  value={formData.numero_cuenta}
                  onChange={(e) => setFormData({ ...formData, numero_cuenta: e.target.value.replace(/[^0-9-]/g, '') })}
                  required
                  placeholder="Ej. 191-12345678-0-12"
                />
              </CCol>
            </CRow>
            <CRow className="mb-3">
              <CCol md={6}>
                <CFormLabel>Moneda *</CFormLabel>
                <SelectGenerico
                  value={[{value: 'PEN', label: 'Soles (PEN)'}, {value: 'USD', label: 'Dólares (USD)'}].find(opt => opt.value === formData.moneda) || null}
                  onChange={(option) => setFormData({ ...formData, moneda: option ? option.value : 'PEN' })}
                  options={[{value: 'PEN', label: 'Soles (PEN)'}, {value: 'USD', label: 'Dólares (USD)'}]}
                  placeholder="Seleccione..."
                  required
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel>Tipo de Cuenta *</CFormLabel>
                <SelectGenerico
                  value={[{value: 'AHORROS', label: 'Ahorros'}, {value: 'CORRIENTE', label: 'Corriente'}, {value: 'MAESTRA', label: 'Maestra'}].find(opt => opt.value === formData.tipo_cuenta) || null}
                  onChange={(option) => setFormData({ ...formData, tipo_cuenta: option ? option.value : 'AHORROS' })}
                  options={[{value: 'AHORROS', label: 'Ahorros'}, {value: 'CORRIENTE', label: 'Corriente'}, {value: 'MAESTRA', label: 'Maestra'}]}
                  placeholder="Seleccione..."
                  required
                />
              </CCol>
            </CRow>
            <CRow className="mb-3">
              <CCol md={6}>
                <CFormLabel>Alias de la Cuenta (Opcional)</CFormLabel>
                <CFormInput
                  type="text"
                  value={formData.alias_cuenta}
                  onChange={(e) => setFormData({ ...formData, alias_cuenta: toUpperCaseText(e.target.value) })}
                  placeholder="Ej. BCP Ahorros Soles - Principal"
                />
              </CCol>
              <CCol md={6}>
                <CFormLabel>CCI (Opcional)</CFormLabel>
                <CFormInput
                  type="text"
                  value={formData.cci}
                  onChange={(e) => setFormData({ ...formData, cci: e.target.value.replace(/[^0-9]/g, '') })}
                  maxLength={30}
                />
              </CCol>
            </CRow>
            {!formData.id_cuenta_empresa && (
              <CRow className="mb-3">
                <CCol md={6}>
                  <CFormLabel>Saldo Inicial</CFormLabel>
                  <CFormInput
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.saldo_inicial}
                    onChange={(e) => setFormData({ ...formData, saldo_inicial: parseFloat(e.target.value) || 0 })}
                  />
                </CCol>
              </CRow>
            )}
            <CRow className="mb-3">
              <CCol md={12}>
                <CFormSwitch
                  label="Cuenta Activa (Disponible para operaciones)"
                  id="activoSwitch"
                  checked={formData.activo}
                  onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                />
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalVisible(false)}>
              Cancelar
            </CButton>
            <CButton type="submit" color="primary">
              Guardar Cuenta
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

      {/* Modal Asignar Empleado */}
      <CModal visible={modalAsignacionVisible} onClose={() => setModalAsignacionVisible(false)} backdrop="static">
        <CForm onSubmit={handleGuardarAsignacion}>
          <CModalHeader onClose={() => setModalAsignacionVisible(false)}>
            <CModalTitle>Asignar Cuenta: {cuentaSeleccionada?.alias_cuenta || cuentaSeleccionada?.numero_cuenta}</CModalTitle>
          </CModalHeader>
          <CModalBody>
            <CRow className="mb-3">
              <CCol md={12}>
                <CFormLabel>Asignar al Empleado</CFormLabel>
                <SelectGenerico
                  value={empleados.map(emp => ({ value: emp.id_empleado, label: `${emp.nombres} ${emp.apellidos} (${emp.codigo_empleado})` })).find(opt => opt.value === empleadoSeleccionado) || null}
                  onChange={(option) => setEmpleadoSeleccionado(option ? option.value : '')}
                  options={empleados.map(emp => ({ value: emp.id_empleado, label: `${emp.nombres} ${emp.apellidos} (${emp.codigo_empleado})` }))}
                  placeholder="-- Sin asignar (Desasignar) --"
                  isClearable
                />
                <div className="form-text text-muted">
                  Si la cuenta ya estaba asignada a otro empleado, este perderá la asignación automáticamente.
                </div>
              </CCol>
            </CRow>
          </CModalBody>
          <CModalFooter>
            <CButton color="secondary" onClick={() => setModalAsignacionVisible(false)}>
              Cancelar
            </CButton>
            <CButton type="submit" color="success" className="text-white">
              Guardar Asignación
            </CButton>
          </CModalFooter>
        </CForm>
      </CModal>

    </CRow>
  )
}

export default CuentasAdmin
