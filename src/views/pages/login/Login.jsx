import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import {
  CButton,
  CCard,
  CCardBody,
  CCol,
  CContainer,
  CForm,
  CFormInput,
  CInputGroup,
  CInputGroupText,
  CRow,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilUser, cilFingerprint, cilShieldAlt, cilCreditCard } from '@coreui/icons'
import { authService } from '../../../services/authService'
import { useSession } from '../../../hooks/useSession'
import { isValidDNI, isValidEmployeeCode } from '../../../utils/validaciones'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'

const BuildingIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    stroke="currentColor"
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
    <path d="M9 22v-4h6v4" />
    <path d="M8 6h.01" />
    <path d="M16 6h.01" />
    <path d="M12 6h.01" />
    <path d="M12 10h.01" />
    <path d="M12 14h.01" />
    <path d="M16 10h.01" />
    <path d="M16 14h.01" />
    <path d="M8 10h.01" />
    <path d="M8 14h.01" />
  </svg>
)

const ChevronDownIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    stroke="currentColor"
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
)

const EyeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    stroke="currentColor"
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const EyeOffIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="18"
    height="18"
    stroke="currentColor"
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
)

const Login = () => {
  const navigate = useNavigate()
  const [metodo, setMetodo] = useState('CODIGO')
  const [identificador, setIdentificador] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [showLiberar, setShowLiberar] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // Estados de empresas para selección previa (RN-LOG-01, RN-LOG-02)
  const [empresas, setEmpresas] = useState([])
  const [selectedEmpresa, setSelectedEmpresa] = useState('')
  const [selectedEmpresaObj, setSelectedEmpresaObj] = useState(null)
  const [loadingEmpresas, setLoadingEmpresas] = useState(true)
  const [showEmpresaDropdown, setShowEmpresaDropdown] = useState(false)
  const dropdownRef = useRef(null)

  const { loginSession, setSucursalSession, getLastSelectedEmpresa, setLastSelectedEmpresa } = useSession()
  const dispatch = useDispatch()

  // Carga inicial de empresas activas y persistencia de estación
  useEffect(() => {
    const loadEmpresas = async () => {
      try {
        setLoadingEmpresas(true)
        const lista = await authService.getEmpresasActivas()
        setEmpresas(lista || [])

        if (lista && lista.length > 0) {
          const saved = getLastSelectedEmpresa()
          const matched = saved ? lista.find((e) => Number(e.id_empresa) === Number(saved.id_empresa)) : null

          if (matched) {
            setSelectedEmpresa(matched.id_empresa)
            setSelectedEmpresaObj(matched)
          } else {
            // Preseleccionar la primera por defecto y guardar en memoria del equipo
            setSelectedEmpresa(lista[0].id_empresa)
            setSelectedEmpresaObj(lista[0])
            setLastSelectedEmpresa({
              id_empresa: lista[0].id_empresa,
              razon_social: lista[0].razon_social,
              ruc: lista[0].ruc,
              logo_url: lista[0].logo_url || null,
            })
          }
        }
      } catch (err) {
        console.error('Error al cargar empresas activas:', err)
        setError('No se pudieron cargar las empresas activas.')
      } finally {
        setLoadingEmpresas(false)
      }
    }

    loadEmpresas()
  }, [])

  // Cerrar dropdown al hacer clic fuera del componente
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowEmpresaDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Seleccionar empresa y persistir en la estación de trabajo
  const handleSelectEmpresa = (emp) => {
    setSelectedEmpresa(emp.id_empresa)
    setSelectedEmpresaObj(emp)
    setShowEmpresaDropdown(false)
    setLastSelectedEmpresa({
      id_empresa: emp.id_empresa,
      razon_social: emp.razon_social,
      ruc: emp.ruc,
      logo_url: emp.logo_url || null,
    })
    setError('')
  }

  // Nueva función para cambiar el método de login y limpiar campos
  const handleMetodoChange = (nuevoMetodo) => {
    setMetodo(nuevoMetodo)
    setIdentificador('')
    setPassword('')
    setError('')
    setSuccess('')
    setShowLiberar(false)
    setShowPassword(false)
  }

  // Controla y filtra los caracteres permitidos según el método de login en tiempo real
  const handleIdentificadorChange = (valor) => {
    let valorFiltrado = valor

    if (metodo === 'DNI') {
      valorFiltrado = valor.replace(/[^0-9]/g, '').slice(0, 8)
    } else if (metodo === 'CODIGO') {
      valorFiltrado = valor.replace(/[^a-zA-Z0-9]/g, '')
    }

    setIdentificador(valorFiltrado)
  }

  const handleLogin = async (e) => {
    if (e) e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      if (!selectedEmpresa) {
        throw new Error('Por favor, seleccione una empresa antes de iniciar sesión.')
      }
      if (!identificador.trim()) {
        throw new Error('Por favor, ingrese el identificador de acceso.')
      }
      // Validar DNI (8 dígitos numéricos)
      if (metodo === 'DNI' && !isValidDNI(identificador.trim())) {
        throw new Error('El DNI debe tener exactamente 8 caracteres y ser únicamente numérico.')
      }
      // Validar Código de Empleado (Alfanumérico sin espacios ni caracteres especiales)
      if (metodo === 'CODIGO' && !isValidEmployeeCode(identificador.trim())) {
        throw new Error(
          'El código de empleado debe contener solo letras y números, sin espacios ni caracteres especiales.',
        )
      }
      if (metodo !== 'HUELLA' && !password) {
        throw new Error('Por favor, ingrese la contraseña.')
      }

      // Enviar id_empresa junto a credenciales (RN-LOG-01, RN-LOG-03)
      const res = await authService.login(selectedEmpresa, identificador, metodo, password)

      // Guardar datos iniciales en sesión
      loginSession({
        ...res,
        logo_url: res.logo_url || selectedEmpresaObj?.logo_url || null,
      })

      // Si es ADMIN, saltar selección de sucursal
      if (res.rol === 'ADMIN') {
        setSucursalSession(0, 'Todas')
        
        // Cargar el tema manual del ADMIN si lo tiene configurado en su perfil
        const userOverride = localStorage.getItem(`theme_override_${res.id_empleado}`)
        dispatch({ type: 'set', themeSlug: userOverride || null })
        
        navigate('/dashboard')
      } else {
        // Redirigir a selección de sucursal
        navigate('/select-branch')
      }
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión.')
      if (err.message && err.message.includes('sesión activa')) {
        setShowLiberar(true)
      }
    } finally {
      setLoading(false)
    }
  }

  // Simula el escaneo de la huella digital
  const handleSimulatedScan = () => {
    if (!identificador.trim()) {
      setError(
        'Por favor, ingrese un ID de Huella para simular el escaneo (ej. HUELLA_ADM001, HUELLA_SUP001).',
      )
      return
    }
    setError('')
    setScanning(true)

    // Simular el retraso del escáner físico de 2 segundos
    setTimeout(() => {
      setScanning(false)
      // Ejecutar login
      handleLogin()
    }, 2000)
  }

  // Libera la sesión de forma forzada para facilitar el testeo
  const handleLiberarSesion = async () => {
    setError('')
    setSuccess('')
    try {
      const result = await authService.forzarLiberarSesion(identificador)
      if (result) {
        setSuccess('Sesión previa liberada con éxito en la base de datos. Ya puede ingresar.')
        setShowLiberar(false)
      } else {
        setError(
          'No se encontró un empleado con el identificador ingresado para liberar la sesión.',
        )
      }
    } catch (err) {
      setError('Error al intentar liberar la sesión.')
    }
  }

  return (
    <div
      className="bg-body-tertiary min-vh-100 d-flex flex-row align-items-center"
      style={{
        background:
          'radial-gradient(circle at center, rgba(30, 41, 59, 0.9) 0%, rgba(15, 23, 42, 1) 100%)',
      }}
    >
      <CContainer>
        <CRow className="justify-content-center">
          <CCol md={6} lg={5}>
            <CCard
              className="p-4 shadow-lg border-0"
              style={{
                borderRadius: '16px',
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                backdropFilter: 'blur(12px)',
                boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#f8fafc',
              }}
            >
              <CCardBody>
                <div className="text-center mb-4">
                  <div
                    className="d-inline-block p-3 rounded-circle mb-3"
                    style={{
                      background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                      boxShadow: '0 4px 20px rgba(59, 130, 246, 0.5)',
                    }}
                  >
                    <CIcon icon={cilShieldAlt} size="xxl" className="text-white" />
                  </div>
                  <h2 className="fw-bold">Bienvenido</h2>
                  <p className="text-white-50">Seleccione su empresa e identificación</p>
                </div>

                {/* Selector Visual de Empresa (RN-LOG-01, RN-LOG-02) */}
                <div className="mb-3" ref={dropdownRef}>
                  <label className="text-white-50 small fw-semibold mb-2 d-flex align-items-center justify-content-between">
                    <span>EMPRESA / TENANT</span>
                    {selectedEmpresaObj?.ruc && (
                      <span
                        className="badge bg-primary bg-opacity-25 text-primary border border-primary border-opacity-25"
                        style={{ fontSize: '0.72rem' }}
                      >
                        RUC: {selectedEmpresaObj.ruc}
                      </span>
                    )}
                  </label>

                  {loadingEmpresas ? (
                    <div
                      className="d-flex align-items-center gap-2 p-2 px-3 rounded-3 text-white-50"
                      style={{ background: 'rgba(15, 23, 42, 0.5)' }}
                    >
                      <CSpinner size="sm" color="primary" />
                      <span className="small">Cargando empresas activas...</span>
                    </div>
                  ) : (
                    <div className="position-relative">
                      <button
                        type="button"
                        onClick={() => setShowEmpresaDropdown(!showEmpresaDropdown)}
                        disabled={loading || scanning}
                        className="w-100 d-flex align-items-center justify-content-between p-2 px-3 rounded-3 text-start text-white shadow-sm"
                        style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.6)',
                          border: showEmpresaDropdown
                            ? '1px solid #3b82f6'
                            : '1px solid rgba(255, 255, 255, 0.15)',
                          backdropFilter: 'blur(8px)',
                          cursor: loading || scanning ? 'not-allowed' : 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <div className="d-flex align-items-center gap-2 overflow-hidden">
                          <div
                            className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                            style={{
                              width: '34px',
                              height: '34px',
                              background: selectedEmpresaObj
                                ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
                                : 'rgba(255, 255, 255, 0.1)',
                              color: '#fff',
                            }}
                          >
                            {selectedEmpresaObj?.logo_url ? (
                              <img
                                src={selectedEmpresaObj.logo_url}
                                alt=""
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  borderRadius: '50%',
                                  objectFit: 'cover',
                                }}
                              />
                            ) : (
                              <BuildingIcon />
                            )}
                          </div>
                          <div className="text-truncate">
                            <div className="fw-bold" style={{ fontSize: '0.9rem', lineHeight: '1.2' }}>
                              {selectedEmpresaObj
                                ? selectedEmpresaObj.razon_social
                                : 'Seleccione una Empresa...'}
                            </div>
                            <div className="text-white-50" style={{ fontSize: '0.74rem' }}>
                              {selectedEmpresaObj ? 'Estación de trabajo activa' : 'Haga clic para elegir empresa'}
                            </div>
                          </div>
                        </div>
                        <div
                          className="text-white-50 flex-shrink-0 ms-2 transition-all"
                          style={{
                            transform: showEmpresaDropdown ? 'rotate(180deg)' : 'rotate(0deg)',
                          }}
                        >
                          <ChevronDownIcon />
                        </div>
                      </button>

                      {/* Dropdown de Empresas Disponibles */}
                      {showEmpresaDropdown && (
                        <div
                          className="position-absolute w-100 mt-1 py-1 rounded-3 shadow-lg"
                          style={{
                            backgroundColor: 'rgba(15, 23, 42, 0.96)',
                            border: '1px solid rgba(255, 255, 255, 0.2)',
                            backdropFilter: 'blur(16px)',
                            maxHeight: '220px',
                            overflowY: 'auto',
                            zIndex: 1050,
                          }}
                        >
                          {empresas.map((emp) => {
                            const isSelected = selectedEmpresa === emp.id_empresa
                            return (
                              <div
                                key={emp.id_empresa}
                                onClick={() => handleSelectEmpresa(emp)}
                                className="d-flex align-items-center justify-content-between p-2 px-3"
                                style={{
                                  cursor: 'pointer',
                                  backgroundColor: isSelected
                                    ? 'rgba(37, 99, 235, 0.3)'
                                    : 'transparent',
                                  borderLeft: isSelected
                                    ? '3px solid #3b82f6'
                                    : '3px solid transparent',
                                  transition: 'background 0.15s ease',
                                }}
                                onMouseEnter={(e) => {
                                  if (!isSelected) {
                                    e.currentTarget.style.backgroundColor =
                                      'rgba(255, 255, 255, 0.08)'
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  if (!isSelected) {
                                    e.currentTarget.style.backgroundColor = 'transparent'
                                  }
                                }}
                              >
                                <div className="d-flex align-items-center gap-2 overflow-hidden">
                                  <div
                                    className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                    style={{
                                      width: '28px',
                                      height: '28px',
                                      background: isSelected
                                        ? '#2563eb'
                                        : 'rgba(255, 255, 255, 0.1)',
                                      color: '#fff',
                                    }}
                                  >
                                    {emp.logo_url ? (
                                      <img
                                        src={emp.logo_url}
                                        alt=""
                                        style={{
                                          width: '100%',
                                          height: '100%',
                                          borderRadius: '50%',
                                          objectFit: 'cover',
                                        }}
                                      />
                                    ) : (
                                      <BuildingIcon />
                                    )}
                                  </div>
                                  <div className="text-truncate">
                                    <div
                                      className="fw-semibold text-white"
                                      style={{ fontSize: '0.86rem' }}
                                    >
                                      {emp.razon_social}
                                    </div>
                                    <div className="text-white-50" style={{ fontSize: '0.72rem' }}>
                                      RUC: {emp.ruc}
                                    </div>
                                  </div>
                                </div>
                                {isSelected && (
                                  <span className="text-primary small fw-bold">✓</span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Selectores de Métodos de Login */}
                <div className="d-flex justify-content-between mb-4 gap-2">
                  {[
                    { id: 'CODIGO', label: 'Código', icon: cilUser },
                    { id: 'DNI', label: 'DNI', icon: cilCreditCard },
                    { id: 'HUELLA', label: 'Huella', icon: cilFingerprint },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMetodoChange(m.id)}
                      className={`flex-fill d-flex flex-column align-items-center py-2 px-3 border-0 rounded-3 transition-all ${
                        metodo === m.id
                          ? 'bg-primary text-white shadow'
                          : 'bg-dark text-white-50 opacity-75'
                      }`}
                      style={{
                        backgroundColor: metodo === m.id ? '#2563eb' : 'rgba(15, 23, 42, 0.6)',
                        transition: 'all 0.2s ease-in-out',
                        transform: metodo === m.id ? 'scale(1.05)' : 'scale(1)',
                        cursor: 'pointer',
                      }}
                    >
                      <CIcon icon={m.icon} size="lg" className="mb-1" />
                      <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>{m.label}</span>
                    </button>
                  ))}
                </div>

                {error && (
                  <AutoDismissAlert
                    color="danger"
                    className="py-2 border-0 rounded-3 text-white"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.2)',
                      borderLeft: '4px solid #ef4444',
                    }}
                  >
                    {error}
                  </AutoDismissAlert>
                )}

                {success && (
                  <AutoDismissAlert
                    color="success"
                    className="py-2 border-0 rounded-3 text-white"
                    style={{
                      backgroundColor: 'rgba(34, 197, 94, 0.2)',
                      borderLeft: '4px solid #22c55e',
                    }}
                  >
                    {success}
                  </AutoDismissAlert>
                )}

                <CForm onSubmit={handleLogin}>
                  {/* Identificador Input */}
                  <CInputGroup className="mb-3">
                    <CInputGroupText className="bg-dark text-white-50 border-0">
                      <CIcon
                        icon={
                          metodo === 'CODIGO'
                            ? cilUser
                            : metodo === 'DNI'
                              ? cilCreditCard
                              : cilFingerprint
                        }
                      />
                    </CInputGroupText>
                    <CFormInput
                      placeholder={
                        metodo === 'CODIGO'
                          ? 'Código de empleado (Ej. SBACA)'
                          : metodo === 'DNI'
                            ? 'Número de DNI (Ej. 10000001)'
                            : 'ID de Huella (Ej. HUELLA_ADM001)'
                      }
                      value={identificador}
                      onChange={(e) => handleIdentificadorChange(e.target.value)} // <-- Cambiado aquí
                      disabled={loading || scanning}
                      className="bg-dark border-0 text-white placeholder-white-50"
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.4) !important',
                        color: '#f8fafc',
                      }}
                    />
                  </CInputGroup>

                  {/* Password Input (Solo Código y DNI) */}
                  {metodo !== 'HUELLA' && (
                    <CInputGroup className="mb-4">
                      <CInputGroupText className="bg-dark text-white-50 border-0">
                        <CIcon icon={cilLockLocked} />
                      </CInputGroupText>
                      <CFormInput
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Contraseña (Ej. Password123)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={loading || scanning}
                        className="bg-dark border-0 text-white placeholder-white-50"
                      />
                      {/* Botón para alternar visibilidad */}
                      {/* Botón para ver contraseña al mantener pulsado */}
                      <CButton
                        type="button"
                        color="dark"
                        onMouseDown={() => setShowPassword(true)}
                        onMouseUp={() => setShowPassword(false)}
                        onMouseLeave={() => setShowPassword(false)}
                        onTouchStart={() => setShowPassword(true)}
                        onTouchEnd={() => setShowPassword(false)}
                        className="border-0 text-white-50"
                        style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.4)',
                          userSelect: 'none', // Evita que se seleccione texto o icono al mantener presionado
                        }}
                      >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                      </CButton>
                    </CInputGroup>
                  )}

                  {/* Huella Simulator (Solo Huella) */}
                  {metodo === 'HUELLA' && (
                    <div
                      className="text-center mb-4 p-3 rounded-3"
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.4)',
                        border: '1px dashed rgba(255, 255, 255, 0.2)',
                      }}
                    >
                      <div
                        className="position-relative d-inline-block my-2"
                        style={{ width: '80px', height: '80px' }}
                      >
                        {/* Fingerprint SVG */}
                        <svg
                          viewBox="0 0 100 100"
                          className={`w-100 h-100 ${scanning ? 'text-primary' : 'text-white-50'}`}
                          style={{
                            fill: 'none',
                            stroke: scanning ? '#3b82f6' : 'rgba(255, 255, 255, 0.4)',
                            strokeWidth: '4',
                            strokeLinecap: 'round',
                          }}
                        >
                          <path d="M 50 15 A 35 35 0 0 1 85 50" />
                          <path d="M 15 50 A 35 35 0 0 1 50 15" />
                          <path d="M 50 25 A 25 25 0 0 1 75 50" />
                          <path d="M 25 50 A 25 25 0 0 1 50 25" />
                          <path d="M 50 35 A 15 15 0 0 1 65 50" />
                          <path d="M 35 50 A 15 15 0 0 1 50 35" />
                          <path d="M 50 45 A 5 5 0 0 1 55 50" />
                          <path d="M 45 50 A 5 5 0 0 1 50 45" />
                          <path d="M 50 50 L 50 85" />
                          <path d="M 40 60 A 10 10 0 0 0 60 60" />
                          <path d="M 30 70 A 20 20 0 0 0 70 70" />
                        </svg>

                        {/* Scanner Laser Animation */}
                        {scanning && (
                          <div
                            className="position-absolute w-100"
                            style={{
                              height: '3px',
                              background:
                                'linear-gradient(to right, transparent, #3b82f6, transparent)',
                              boxShadow: '0 0 8px #3b82f6',
                              top: '0',
                              animation: 'scan 1.5s infinite ease-in-out',
                            }}
                          />
                        )}
                      </div>

                      <p className="small text-white-50 mt-2">
                        {scanning
                          ? 'Escaneando huella dactilar...'
                          : 'Haga clic en el botón inferior para simular el escaneo biométrico.'}
                      </p>

                      <style>{`
                        @keyframes scan {
                          0% { top: 10%; }
                          50% { top: 90%; }
                          100% { top: 10%; }
                        }
                        .transition-all {
                          transition: all 0.2s ease-in-out;
                        }
                      `}</style>
                    </div>
                  )}

                  {/* Acciones principales */}
                  <div className="d-grid gap-2">
                    {metodo === 'HUELLA' ? (
                      <CButton
                        type="button"
                        color="primary"
                        onClick={handleSimulatedScan}
                        disabled={loading || scanning}
                        className="py-2 text-uppercase fw-bold"
                        style={{
                          background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                          border: 'none',
                        }}
                      >
                        {scanning ? (
                          <CSpinner size="sm" className="me-2" />
                        ) : (
                          <CIcon icon={cilFingerprint} className="me-2" />
                        )}
                        {scanning ? 'Procesando...' : 'Escanear Huella'}
                      </CButton>
                    ) : (
                      <CButton
                        type="submit"
                        color="primary"
                        disabled={loading}
                        className="py-2 text-uppercase fw-bold"
                        style={{
                          background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                          border: 'none',
                        }}
                      >
                        {loading && <CSpinner size="sm" className="me-2" />}
                        Ingresar al Sistema
                      </CButton>
                    )}

                    {/* Botón de liberación rápida en caso de sesión activa */}
                    {showLiberar && (
                      <CButton
                        type="button"
                        color="warning"
                        variant="outline"
                        onClick={handleLiberarSesion}
                        className="mt-2 text-white border-warning"
                        style={{ backgroundColor: 'rgba(245, 158, 11, 0.1)' }}
                      >
                        Liberar Sesión Activa (Simulación)
                      </CButton>
                    )}
                  </div>
                </CForm>
              </CCardBody>
            </CCard>
          </CCol>
        </CRow>
      </CContainer>
    </div>
  )
}

export default Login
