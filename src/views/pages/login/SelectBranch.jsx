import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { CButton, CCard, CCardBody, CCol, CContainer, CRow, CSpinner, CFormInput } from '@coreui/react'
import { authService } from '../../../services/authService'
import { cajaService } from '../../../services/cajaService'
import { useSession } from '../../../hooks/useSession'
import AutoDismissAlert from '../../../components/common/AutoDismissAlert'

const StoreIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    stroke="currentColor"
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
)

const LocationIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    stroke="currentColor"
    strokeWidth="2"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)

const ArrowLeftIcon = () => (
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
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
)

const SelectBranch = () => {
  const navigate = useNavigate()
  const [sucursales, setSucursales] = useState([])
  const [loading, setLoading] = useState(true)
  const [selecting, setSelecting] = useState(null) // ID of branch being selected
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  // Instanciamos nuestro Hook aquí:
  /*   const { setSucursalSession } = useSession() */
  /*   const token = localStorage.getItem('session_token')
  const nombreEmpresa = localStorage.getItem('session_nombre_empresa') || 'Empresa'
  const nombres = localStorage.getItem('session_nombres') || 'Usuario'
  const apellidos = localStorage.getItem('session_apellidos') || '' */

  // Reemplazamos los localStorage.getItem por desestructuración de useSession()
  const {
    token,
    rol,
    empresa: nombreEmpresa,
    logo_url: logoUrl,
    nombres,
    apellidos,
    setSucursalSession,
  } = useSession()
  const dispatch = useDispatch()

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }

    if (rol === 'ADMIN') {
      navigate('/dashboard')
      return
    }

    const loadBranches = async () => {
      try {
        const branches = await authService.getSucursalesPorToken(token)

        if (branches.length === 0) {
          throw new Error(
            'No tiene sucursales asignadas. Póngase en contacto con el administrador.',
          )
        }

        // Si solo tiene una sucursal, seleccionarla automáticamente
        if (branches.length === 1) {
          handleSelect(branches[0].id_sucursal)
          return
        }

        setSucursales(branches)
      } catch (err) {
        setError(err.message || 'Error al cargar las sucursales.')
      } finally {
        setLoading(false)
      }
    }

    loadBranches()
  }, [token, navigate])

  const handleSelect = async (id_sucursal) => {
    setError('')
    setSelecting(id_sucursal)
    try {
      const res = await authService.seleccionarSucursal(token, id_sucursal)
      console.log('[SelectBranch.jsx] Respuesta de seleccionarSucursal:', res)

      // Guardar información de la sucursal seleccionada
      setSucursalSession(res.id_sucursal, res.nombre_sucursal, res.theme_slug)
      
      // Priorizamos siempre el tema de la sucursal (ignorar overrides viejos si tiene uno)
      console.log(`[SelectBranch.jsx] theme_slug recuperado: ${res.theme_slug}`)
      dispatch({ type: 'set', themeSlug: res.theme_slug || null })

      // RN-LOG-10: Control Estricto de Caja Post-Login
      try {
        const estadoCaja = await cajaService.verificarEstadoCaja(token, id_sucursal)
        if (estadoCaja?.estado_caja === 'PENDIENTE_CIERRE') {
          // Exigir arqueo y cierre de caja pendiente de fecha anterior
          navigate('/caja/cajas')
          return
        }
        if (estadoCaja?.estado_caja === 'SIN_CAJA_HOY') {
          // Exigir apertura de turno (conteo inicial en PEN/USD) antes de operar
          navigate('/caja/apertura')
          return
        }
      } catch (cajaErr) {
        console.warn('Verificación de caja post-login:', cajaErr.message)
      }

      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Error al seleccionar la sucursal.')
      setSelecting(null)
    }
  }

  const handleGoBack = async () => {
    if (token) {
      await authService.logout(token)
    }
    localStorage.clear()
    navigate('/login')
  }

  if (loading) {
    return (
      <div
        className="min-vh-100 d-flex align-items-center justify-content-center"
        style={{
          background:
            'radial-gradient(circle at center, rgba(30, 41, 59, 0.9) 0%, rgba(15, 23, 42, 1) 100%)',
        }}
      >
        <div className="text-center text-white">
          <CSpinner color="primary" size="lg" className="mb-3" />
          <h5>Cargando sucursales asignadas...</h5>
        </div>
      </div>
    )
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
          <CCol xs={12} lg={10} xl={10}>
            <div className="text-center mb-4 text-white">
              <div className="d-flex align-items-center justify-content-center gap-2 mb-1">
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt=""
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                    }}
                  />
                )}
                <h4 className="text-primary fw-bold mb-0">{nombreEmpresa}</h4>
              </div>
              <h2 className="fw-bold">
                Bienvenido, {nombres} {apellidos}
              </h2>
              <p className="text-white-50">Por favor, elija la sucursal en la que trabajará hoy</p>
            </div>

            {error && (
              <AutoDismissAlert
                color="danger"
                className="mb-4 py-2 border-0 rounded-3 text-white"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.2)',
                  borderLeft: '4px solid #ef4444',
                }}
              >
                {error}
              </AutoDismissAlert>
            )}

            <div className="mb-4">
              <CFormInput
                type="text"
                placeholder="Buscar sucursal por nombre o dirección..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="bg-transparent text-white border-secondary"
                style={{ backdropFilter: 'blur(10px)' }}
              />
            </div>

            <CRow className="g-3">
              {sucursales
                .filter(suc => 
                  suc.nombre.toLowerCase().includes(busqueda.toLowerCase()) || 
                  (suc.direccion && suc.direccion.toLowerCase().includes(busqueda.toLowerCase()))
                )
                .map((suc) => {
                const isSelected = selecting === suc.id_sucursal
                return (
                  <CCol key={suc.id_sucursal} xs={12} sm={6} lg={4}>
                    <CCard
                      onClick={() => !selecting && handleSelect(suc.id_sucursal)}
                      className="border-0 shadow-lg"
                      style={{
                        borderRadius: '12px',
                        backgroundColor: isSelected
                          ? 'rgba(37, 99, 235, 0.2)'
                          : 'rgba(255, 255, 255, 0.08)',
                        backdropFilter: 'blur(12px)',
                        border: isSelected
                          ? '1px solid #2563eb'
                          : '1px solid rgba(255, 255, 255, 0.1)',
                        color: '#f8fafc',
                        cursor: selecting ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s ease-in-out',
                        transform: isSelected ? 'scale(1.02)' : 'scale(1)',
                      }}
                      onMouseEnter={(e) => {
                        if (!selecting) {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.15)'
                          e.currentTarget.style.transform = 'translateY(-2px)'
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!selecting) {
                          e.currentTarget.style.backgroundColor = isSelected
                            ? 'rgba(37, 99, 235, 0.2)'
                            : 'rgba(255, 255, 255, 0.08)'
                          e.currentTarget.style.transform = isSelected ? 'scale(1.02)' : 'scale(1)'
                        }
                      }}
                    >
                      <CCardBody className="d-flex align-items-center p-3">
                        <div
                          className="p-2 rounded-circle me-3 text-white"
                          style={{
                            background: isSelected ? '#2563eb' : 'rgba(15, 23, 42, 0.6)',
                            width: '40px',
                            height: '40px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <StoreIcon />
                        </div>
                        <div className="flex-grow-1">
                          <h4 className="mb-1 fw-bold">{suc.nombre}</h4>
                          <div className="d-flex align-items-center text-white-50 small gap-1">
                            <LocationIcon />
                            <span>{suc.direccion || 'Sin dirección registrada'}</span>
                          </div>
                        </div>
                        {isSelected && <CSpinner color="primary" size="sm" />}
                      </CCardBody>
                    </CCard>
                  </CCol>
                )
              })}
            </CRow>

            <div className="text-center mt-4">
              <CButton
                variant="link"
                onClick={handleGoBack}
                className="text-white-50 text-decoration-none d-inline-flex align-items-center gap-1 hover-white"
                style={{ cursor: 'pointer' }}
              >
                <ArrowLeftIcon />
                <span>Volver al Login</span>
              </CButton>
            </div>
          </CCol>
        </CRow>
      </CContainer>

      <style>{`
        .hover-white:hover {
          color: #ffffff !important;
        }
      `}</style>
    </div>
  )
}

export default SelectBranch
