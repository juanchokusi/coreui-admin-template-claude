import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CFormInput,
  CAlert,
  CRow,
  CCol,
  CBadge,
  CSpinner,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilSave, cilCalendar, cilCheckCircle, cilWarning } from '@coreui/icons'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { gerencialService } from '../../services/gerencialService'

const MESES = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' },
]

/**
 * Celda de entrada editable para la meta de movimientos de cada agente.
 * Mantiene foco y estado local para escritura fluida sin recargas de fila.
 */
const InputMetaAgente = ({ idAgente, initialValue, onSaveValue }) => {
  const [val, setVal] = useState(initialValue ?? '')

  useEffect(() => {
    setVal(initialValue ?? '')
  }, [initialValue])

  const handleChange = (e) => {
    const raw = e.target.value
    setVal(raw)
    onSaveValue(idAgente, raw)
  }

  return (
    <CFormInput
      type="number"
      size="sm"
      min={0}
      step={1}
      className="text-end fw-bold"
      value={val}
      onChange={handleChange}
      placeholder="0"
      style={{ maxWidth: '140px', marginLeft: 'auto' }}
    />
  )
}

export const ModalConfigurarMetasAgente = ({
  visible,
  onClose,
  token,
  onMetasGuardadas,
}) => {
  const hoy = new Date()
  const [anio, setAnio] = useState(hoy.getFullYear())
  const [mes, setMes] = useState(hoy.getMonth() + 1)
  const [agentes, setAgentes] = useState([])
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState(null)

  // Referencia mutable para almacenar los valores de metas sin causar re-renderizados
  // de las columnas ni pérdida de foco al escribir en el input.
  const metasRef = useRef({})
  // Referencia para registrar los valores originales y detectar solo los cambios
  const metasOriginalesRef = useRef({})

  // Cargar lista de agentes y sus metas vigentes para el año/mes
  useEffect(() => {
    if (!visible || !token) return
    const cargar = async () => {
      try {
        setCargando(true)
        setMensaje(null)
        const res = await gerencialService.listarMetasAgente(token, anio, mes)
        if (res?.exito) {
          const lista = res.datos || []
          setAgentes(lista)
          const obj = {}
          const objOrig = {}
          lista.forEach((a) => {
            const val = a.meta ?? 0
            obj[a.id_agente] = val
            objOrig[a.id_agente] = val
          })
          metasRef.current = obj
          metasOriginalesRef.current = objOrig
        } else {
          setMensaje({ tipo: 'danger', texto: res?.mensaje || 'Error al obtener metas.' })
        }
      } catch (err) {
        console.error('Error cargando metas de agentes:', err)
        setMensaje({ tipo: 'danger', texto: err.message || 'Error al cargar metas.' })
      } finally {
        setCargando(false)
      }
    }
    cargar()
  }, [visible, token, anio, mes])

  // Actualización mutable de metas por ID de agente
  const handleMetaChange = useCallback((idAgente, valor) => {
    metasRef.current[idAgente] = valor
  }, [])

  // Definición de columnas para DataTableGenerico
  const columns = useMemo(
    () => [
      {
        name: 'Banco',
        selector: (row) => row.banco,
        sortable: true,
        minWidth: '170px',
        cell: (row) => (
          <CBadge color="primary" className="fw-semibold px-2 py-1 text-wrap text-start">
            {row.banco}
          </CBadge>
        ),
      },
      {
        name: 'Agente Corresponsal',
        selector: (row) => row.nombre_agente,
        sortable: true,
        minWidth: '190px',
        cell: (row) => <span className="fw-bold text-body">{row.nombre_agente}</span>,
      },
      {
        name: 'Nro. Cuenta',
        selector: (row) => row.numero_cuenta,
        sortable: true,
        minWidth: '160px',
        cell: (row) => (
          <code className="text-body-secondary font-monospace small">
            {row.numero_cuenta || '—'}
          </code>
        ),
      },
      {
        name: 'Meta (Movimientos)',
        selector: (row) => Number(metasRef.current[row.id_agente] ?? row.meta ?? 0),
        sortable: true,
        right: true,
        width: '180px',
        cell: (row) => (
          <InputMetaAgente
            idAgente={row.id_agente}
            initialValue={metasRef.current[row.id_agente] ?? row.meta ?? 0}
            onSaveValue={handleMetaChange}
          />
        ),
      },
    ],
    [handleMetaChange],
  )

  const handleGuardar = async () => {
    if (!token) return
    try {
      setGuardando(true)
      setMensaje(null)

      // Detectar únicamente las filas cuyo valor haya cambiado respecto al original
      const agentesModificados = agentes.filter((agente) => {
        const rawVal = metasRef.current[agente.id_agente]
        const nuevoValor =
          rawVal === '' || rawVal === undefined
            ? 0
            : Math.max(0, parseInt(rawVal, 10) || 0)
        const valorOriginal = metasOriginalesRef.current[agente.id_agente] ?? 0
        return nuevoValor !== valorOriginal
      })

      // Si no hubo ningún cambio, no se hacen llamadas innecesarias al backend
      if (agentesModificados.length === 0) {
        setMensaje({ tipo: 'info', texto: 'No se detectaron cambios en las metas.' })
        setTimeout(() => {
          onClose()
        }, 800)
        return
      }

      // Guardar únicamente las metas de los agentes modificados en paralelo
      await Promise.all(
        agentesModificados.map((agente) => {
          const rawVal = metasRef.current[agente.id_agente]
          const metaVal =
            rawVal === '' || rawVal === undefined
              ? 0
              : Math.max(0, parseInt(rawVal, 10) || 0)
          metasOriginalesRef.current[agente.id_agente] = metaVal
          return gerencialService.guardarMetaAgente(token, agente.id_agente, anio, mes, metaVal)
        }),
      )

      const cant = agentesModificados.length
      setMensaje({
        tipo: 'success',
        texto: `¡Se ${cant === 1 ? 'actualizó 1 meta' : `actualizaron ${cant} metas`} correctamente!`,
      })
      if (onMetasGuardadas) onMetasGuardadas()
      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (err) {
      console.error('Error guardando metas:', err)
      setMensaje({ tipo: 'danger', texto: err.message || 'Error al guardar metas.' })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <CModal visible={visible} onClose={onClose} size="lg" alignment="center">
      <CModalHeader closeButton>
        <CModalTitle className="fw-bold d-flex align-items-center gap-2">
          <CIcon icon={cilCalendar} className="text-primary" />
          Configuración de Metas Mensuales de Agentes
        </CModalTitle>
      </CModalHeader>

      <CModalBody>
        {mensaje && (
          <CAlert color={mensaje.tipo} className="d-flex align-items-center gap-2 mb-3">
            <CIcon icon={mensaje.tipo === 'success' ? cilCheckCircle : cilWarning} />
            <span>{mensaje.texto}</span>
          </CAlert>
        )}

        {/* Filtros de Año y Mes */}
        <CRow className="g-3 align-items-end mb-3">
          <CCol xs={6} md={3}>
            <label className="form-label small fw-semibold text-body-secondary mb-1">
              Año
            </label>
            <CFormInput
              type="number"
              size="sm"
              value={anio}
              min={2020}
              max={2035}
              onChange={(e) => setAnio(parseInt(e.target.value, 10) || hoy.getFullYear())}
            />
          </CCol>

          <CCol xs={6} md={3}>
            <label className="form-label small fw-semibold text-body-secondary mb-1">
              Mes
            </label>
            <select
              className="form-select form-select-sm"
              value={mes}
              onChange={(e) => setMes(parseInt(e.target.value, 10))}
            >
              {MESES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </CCol>

          <CCol xs={12} md={6} className="text-md-end text-muted small">
            Define la cuota mensual de transacciones para evaluar el indicador de cumplimiento.
          </CCol>
        </CRow>

        {/* Tabla Generica con Buscador Integrado */}
        <div className="border rounded p-2">
          <DataTableGenerico
            columns={columns}
            data={agentes}
            cargando={cargando}
            buscador={true}
            pagination={true}
            paginationPerPage={10}
            paginationRowsPerPageOptions={[5, 10, 20, 50]}
            noDataText="No se encontraron agentes activos registrados en la empresa."
          />
        </div>
      </CModalBody>

      <CModalFooter>
        <CButton
          color="secondary"
          variant="ghost"
          size="sm"
          onClick={onClose}
          disabled={guardando}
        >
          Cancelar
        </CButton>
        <CButton
          color="primary"
          size="sm"
          className="d-flex align-items-center gap-1 text-white fw-semibold px-3"
          onClick={handleGuardar}
          disabled={guardando || cargando}
        >
          {guardando ? (
            <>
              <CSpinner size="sm" />
              <span>Guardando...</span>
            </>
          ) : (
            <>
              <CIcon icon={cilSave} />
              <span>Guardar Metas</span>
            </>
          )}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default ModalConfigurarMetasAgente
