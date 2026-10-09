import React, { useState, useEffect } from 'react'
import {
  CCardBody,
  CCardHeader,
  CCol,
  CRow,
  CButton,
  CBadge,
  CSpinner,
} from '@coreui/react'
import CardGenerico from '../../components/common/CardGenerico'
import DataTableGenerico from '../../components/common/DataTableGenerico'
import { useSession } from '../../hooks/useSession'
import { supabase } from '../../services/supabase'

const PanelAperturaDiferida = () => {
  const { token, id_empleado, id_sucursal } = useSession()
  const [agentes, setAgentes] = useState([])
  const [cuentas, setCuentas] = useState([])
  const [cargando, setCargando] = useState(true)

  const cargarDatos = async () => {
    try {
      setCargando(true)
      
      // 1. Cargar Agentes asignados a la sucursal actual
      const { data: dataAgentes, error: errorAgentes } = await supabase
        .from('asignacion_agentes_sucursales')
        .select(
          id_agente,
          agentes_bancarios (
            nombre_agente,
            numero_cuenta,
            bancos (nombre)
          )
        )
        .eq('id_sucursal', id_sucursal)
        .eq('estado', 'ACTIVO')

      if (errorAgentes) throw errorAgentes

      // Por cada agente, consultamos su último saldo final usando nuestra función SQL
      const agentesConSaldo = await Promise.all(
        dataAgentes.map(async (asig) => {
          const { data: saldoAnterior } = await supabase.rpc('fn_obtener_ultimo_saldo_agente', {
            p_token: token,
            p_id_agente: asig.id_agente
          })
          
          return {
            id_agente: asig.id_agente,
            nombre: asig.agentes_bancarios.nombre_agente,
            banco: asig.agentes_bancarios.bancos.nombre,
            cuenta: asig.agentes_bancarios.numero_cuenta,
            saldo_anterior: saldoAnterior || 0,
            abierto_hoy: false // TODO: Validar si ya hay un turno activo hoy
          }
        })
      )
      setAgentes(agentesConSaldo)

      // 2. Cargar Cuentas de Empresa asignadas al empleado
      const { data: dataCuentas, error: errorCuentas } = await supabase
        .from('asignacion_cuenta_empleado')
        .select(
          id_cuenta_empresa,
          cuentas_empresa (
            alias_cuenta,
            numero_cuenta,
            moneda,
            bancos (nombre)
          )
        )
        .eq('id_empleado', id_empleado)
        .eq('estado', 'ACTIVO')

      if (errorCuentas) throw errorCuentas

      const cuentasConSaldo = await Promise.all(
        dataCuentas.map(async (asig) => {
          const { data: saldoAnterior } = await supabase.rpc('fn_obtener_ultimo_saldo_cuenta', {
            p_token: token,
            p_id_cuenta_empresa: asig.id_cuenta_empresa
          })
          
          return {
            id_cuenta_empresa: asig.id_cuenta_empresa,
            alias: asig.cuentas_empresa.alias_cuenta,
            banco: asig.cuentas_empresa.bancos.nombre,
            cuenta: asig.cuentas_empresa.numero_cuenta,
            moneda: asig.cuentas_empresa.moneda,
            saldo_anterior: saldoAnterior || 0,
            abierto_hoy: false
          }
        })
      )
      setCuentas(cuentasConSaldo)

    } catch (error) {
      console.error('Error al cargar datos diferidos:', error)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    if (token) cargarDatos()
  }, [token])

  const handleAbrirAgente = async (id_agente, saldo) => {
    try {
      const { data, error } = await supabase.rpc('sp_aperturar_turno_agente', {
        p_token: token,
        p_id_agente: id_agente,
        p_saldo_inicial: saldo
      })
      if (error) throw error
      if (data.exito) {
        setAgentes(prev => prev.map(a => a.id_agente === id_agente ? { ...a, abierto_hoy: true } : a))
      } else {
        alert(data.mensaje)
      }
    } catch (error) {
      console.error('Error abriendo agente:', error)
      alert('Hubo un error al aperturar el Agente')
    }
  }

  const handleAbrirCuenta = async (id_cuenta_empresa, saldo) => {
    try {
      const { data, error } = await supabase.rpc('sp_aperturar_saldo_cuenta', {
        p_token: token,
        p_id_cuenta_empresa: id_cuenta_empresa,
        p_saldo_inicial: saldo
      })
      if (error) throw error
      if (data.exito) {
        setCuentas(prev => prev.map(c => c.id_cuenta_empresa === id_cuenta_empresa ? { ...c, abierto_hoy: true } : c))
      } else {
        alert(data.mensaje)
      }
    } catch (error) {
      console.error('Error abriendo cuenta:', error)
      alert('Hubo un error al aperturar la Cuenta')
    }
  }

  const columnasAgentes = [
    {
      name: 'Agente / Banco',
      selector: row => row.nombre,
      cell: row => (
        <div>
          <div><strong>{row.nombre}</strong></div>
          <div className="small text-medium-emphasis">{row.banco} - {row.cuenta}</div>
        </div>
      )
    },
    {
      name: 'Saldo Anterior',
      selector: row => row.saldo_anterior,
      cell: row => <span className="fw-bold">S/ {row.saldo_anterior.toFixed(2)}</span>
    },
    {
      name: 'Acción',
      cell: row => row.abierto_hoy ? (
        <CBadge color="success">Operativo</CBadge>
      ) : (
        <CButton color="outline-primary" size="sm" onClick={() => handleAbrirAgente(row.id_agente, row.saldo_anterior)}>
          Confirmar y Abrir
        </CButton>
      ),
      width: '180px'
    }
  ]

  const columnasCuentas = [
    {
      name: 'Cuenta / Banco',
      selector: row => row.alias || row.banco,
      cell: row => (
        <div>
          <div><strong>{row.alias || row.banco}</strong></div>
          <div className="small text-medium-emphasis">{row.cuenta}</div>
        </div>
      )
    },
    {
      name: 'Saldo Anterior',
      selector: row => row.saldo_anterior,
      cell: row => <span className="fw-bold">{row.moneda === 'USD' ? '$' : 'S/'} {row.saldo_anterior.toFixed(2)}</span>
    },
    {
      name: 'Acción',
      cell: row => row.abierto_hoy ? (
        <CBadge color="success">Operativo</CBadge>
      ) : (
        <CButton color="outline-info" size="sm" onClick={() => handleAbrirCuenta(row.id_cuenta_empresa, row.saldo_anterior)}>
          Confirmar y Abrir
        </CButton>
      ),
      width: '180px'
    }
  ]

  if (cargando) return <div className="text-center p-4"><CSpinner /></div>

  return (
    <CRow>
      {/* Panel de Agentes Bancarios */}
      <CCol md={6}>
        <CardGenerico className="mb-4">
          <CCardHeader className="bg-primary text-white">
            <strong>Apertura Diferida: Agentes Bancarios</strong>
          </CCardHeader>
          <CCardBody>
            <DataTableGenerico 
              columns={columnasAgentes} 
              data={agentes} 
              noDataText="No hay agentes asignados a esta sucursal."
            />
          </CCardBody>
        </CardGenerico>
      </CCol>

      {/* Panel de Cuentas de Empresa */}
      <CCol md={6}>
        <CardGenerico className="mb-4">
          <CCardHeader className="bg-info text-white">
            <strong>Apertura Diferida: Cuentas Corporativas</strong>
          </CCardHeader>
          <CCardBody>
            <DataTableGenerico 
              columns={columnasCuentas} 
              data={cuentas} 
              noDataText="No hay cuentas asignadas a tu usuario."
            />
          </CCardBody>
        </CardGenerico>
      </CCol>
    </CRow>
  )
}

export default PanelAperturaDiferida
