import React, { useState, useEffect } from 'react'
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
  const { loginSession, setSucursalSession } = useSession()
  const dispatch = useDispatch()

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
      // 1. Solo permite dígitos numéricos
      // 2. Limita la longitud a exactamente 8 caracteres
      valorFiltrado = valor.replace(/[^0-9]/g, '').slice(0, 8)
    } else if (metodo === 'CODIGO') {
      // Solo permite letras (mayúsculas/minúsculas) y números (sin espacios ni símbolos)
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

      const res = await authService.login(identificador, metodo, password)

      // Guardar datos iniciales en localStorage
      loginSession(res)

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
      if (err.message.includes('sesión activa')) {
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
                  <p className="text-white-50">Seleccione su método de autenticación</p>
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
