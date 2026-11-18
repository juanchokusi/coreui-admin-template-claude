import React, { useState, useMemo, useEffect, useRef } from 'react'
import DataTable from 'react-data-table-component'
import { CFormInput, CSpinner, CButton, CImage } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilSearch, cilCloudDownload, cilFile } from '@coreui/icons'
import GrupoBotonesAccion from './GrupoBotonesAccion'

/**
 * Función auxiliar para exportar los datos de la tabla a CSV.
 */
const exportarCSV = (data, columns, filename = 'exportacion.csv') => {
  if (!data || !data.length) return

  // Excluimos columnas sin nombre o netamente visuales como Acciones y Voucher
  const colsAExportar = columns.filter(c => c.name && c.name !== 'Acciones' && c.name !== 'Voucher' && c.name !== '#')

  const head = colsAExportar.map(c => c.name).join(';') + '\n'
  const rows = data.map(row => {
    return colsAExportar.map(col => {
      let val = ''
      if (typeof col.selector === 'function') {
        val = col.selector(row, 0)
      } else if (typeof col.selector === 'string') {
        val = row[col.selector]
      }
      
      if (val === null || val === undefined) val = ''
      
      // Sanitizar texto para CSV (reemplazar comillas dobles y saltos de línea)
      val = String(val).replace(/"/g, '""').replace(/\n/g, ' ')
      return `"${val}"`
    }).join(';')
  }).join('\n')

  const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + head + rows
  const encodedUri = encodeURI(csvContent)
  const link = document.createElement("a")
  link.setAttribute("href", encodedUri)
  link.setAttribute("download", filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/**
 * Hook para detectar si el tema oscuro está activo.
 */
const useIsDarkTheme = () => {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const checkTheme = () => {
      setIsDark(document.documentElement.getAttribute('data-coreui-theme') === 'dark')
    }

    checkTheme()

    const observer = new MutationObserver(() => checkTheme())
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-coreui-theme'] })

    return () => observer.disconnect()
  }, [])

  return isDark
}

/**
 * Componente DataTableGenerico
 * 
 * Envoltura estandarizada para todas las tablas del proyecto usando react-data-table-component.
 */
const DataTableGenerico = ({
  columns = [],
  data = [],
  cargando = false,
  loading = false, // Alias compatible con loading
  
  // Opciones Adicionales
  mostrarNumeracion = false,
  accionesFila = null, // Arreglo de objetos de acción para GrupoBotonesAccion
  maxColumnasAcciones = 2,
  posicionAcciones = 'final', // 'final' | 'antesDeObservaciones'
  buscador = false,
  exportar = false,
  nombreExportacion = 'datos_tabla',
  
  // Props heredados para expandir funcionalidad de react-data-table-component
  expandableRows = false,
  expandableRowsComponent,
  conditionalRowStyles = [],
  noDataText = "No se encontraron registros.",
  emptyText = null, // Alias compatible con emptyText
  pagination = true,
  paginationPerPage = 15,
  ...props
}) => {
  const [filterText, setFilterText] = useState('')
  const isDark = useIsDarkTheme()
  const lastDblClickRef = useRef({ time: 0, rowKey: null })

  // 1. Búsqueda Genérica: Filtra en todos los valores (strings/números) del objeto
  const filteredData = useMemo(() => {
    if (!filterText) return data
    
    return data.filter(item => {
      return Object.values(item).some(val => 
        val && String(val).toLowerCase().includes(filterText.toLowerCase())
      )
    })
  }, [filterText, data])

  // 2. Construcción dinámica de columnas
  const finalColumns = useMemo(() => {
    let cols = columns.map(rawCol => {
      // Normalizar columna para soportar { name, cell, selector } y { label, render, key }
      const col = {
        ...rawCol,
        name: rawCol.name ?? rawCol.label ?? '',
        cell: rawCol.cell ?? rawCol.render,
        selector: rawCol.selector ?? (rawCol.key ? (row => row[rawCol.key]) : undefined),
      }

      if (col.name === 'Acciones' || col.button || col.ignoreRowClick) {
        return col
      }
      if (col.cell) {
        const origCell = col.cell
        return {
          ...col,
          cell: (row, index, column, id) => (
            <div data-tag="allowRowEvents" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center' }}>
              {origCell(row, index, column, id)}
            </div>
          )
        }
      }
      return col
    })

    if (mostrarNumeracion) {
      cols.unshift({
        name: '#',
        selector: (row, index) => index + 1,
        width: '60px',
        center: true,
      })
    }

    if (accionesFila && accionesFila.length > 0) {
      const colAcciones = {
        name: 'Acciones',
        cell: (row) => (
          <GrupoBotonesAccion 
            acciones={accionesFila} 
            rowData={row} 
            maxColumnas={maxColumnasAcciones} 
            data-interactive="true"
          />
        ),
        width: accionesFila.length > 2 ? '150px' : '100px',
        center: true,
      }

      // Si existe una columna de Observaciones o se solicitó colocarla antes
      const idxObservaciones = cols.findIndex(c => c.name && c.name.toLowerCase().includes('observacion'))
      if (idxObservaciones !== -1 && posicionAcciones === 'antesDeObservaciones') {
        cols.splice(idxObservaciones, 0, colAcciones)
      } else {
        cols.push(colAcciones)
      }
    }

    return cols
  }, [columns, mostrarNumeracion, accionesFila, maxColumnasAcciones, posicionAcciones])

  const customStyles = {
    table: {
      style: {
        backgroundColor: 'transparent',
        color: 'var(--cui-body-color)',
      },
    },
    headRow: {
      style: {
        backgroundColor: 'var(--cui-secondary-bg, #f8f9fa)',
        color: 'var(--cui-body-color, #768192)',
        fontWeight: '600',
        borderBottomColor: 'var(--cui-border-color)',
      },
    },
    headCells: {
      style: {
        color: 'var(--cui-body-color)',
      },
    },
    rows: {
      style: {
        backgroundColor: 'var(--cui-body-bg, #fff)',
        color: 'var(--cui-body-color, #333)',
        borderBottomColor: 'var(--cui-border-color)',
      },
      // highlightOnHoverStyle is now handled via global CSS in style.scss to bypass library overrides
      stripedStyle: {
        backgroundColor: 'rgba(var(--cui-body-color-rgb), 0.03)',
        color: 'var(--cui-body-color)',
      },
    },
    pagination: {
      style: {
        backgroundColor: 'var(--cui-body-bg)',
        color: 'var(--cui-body-color)',
        borderTopColor: 'var(--cui-border-color)',
      },
      pageButtonsStyle: {
        fill: isDark ? '#ffffff' : 'var(--cui-body-color)',
        backgroundColor: 'transparent',
        '&:disabled': {
          fill: isDark ? 'rgba(255, 255, 255, 0.3)' : 'var(--cui-disabled-color)',
        },
        '&:hover:not(:disabled)': {
          backgroundColor: 'var(--cui-secondary-bg)',
        },
        '&:focus': {
          outline: 'none',
          backgroundColor: 'var(--cui-secondary-bg)',
        },
      },
    },
    cells: {
      style: {
        paddingTop: '8px',
        paddingBottom: '8px',
      },
    },
    expanderRow: {
      style: {
        backgroundColor: 'var(--cui-body-bg)',
        color: 'var(--cui-body-color)',
      },
    },
    expanderButton: {
      style: {
        fill: isDark ? '#ffffff' : 'var(--cui-body-color)',
        '&:hover:not(:disabled)': {
          backgroundColor: 'var(--cui-secondary-bg)',
        },
      },
    },
    noData: {
      style: {
        backgroundColor: 'var(--cui-body-bg)',
        color: 'var(--cui-body-color)',
      },
    },
    progress: {
      style: {
        backgroundColor: 'var(--cui-body-bg)',
        color: 'var(--cui-body-color)',
      },
    },
  }

  // Render cabecera: Buscador y Exportación
  const HeaderComponent = useMemo(() => {
    if (!buscador && !exportar) return null

    return (
      <div className="d-flex flex-wrap justify-content-between align-items-center w-100 mb-3 gap-3">
        {buscador ? (
          <div className="position-relative" style={{ maxWidth: '400px', flex: 1 }}>
            <CIcon icon={cilSearch} className="position-absolute" style={{ left: '10px', top: '10px', color: '#6c757d' }} />
            <CFormInput
              type="text"
              placeholder="Buscar en todos los campos..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              style={{ paddingLeft: '35px' }}
            />
          </div>
        ) : <div />}
        
        {exportar && (
          <CButton 
            color="secondary" 
            variant="outline"
            onClick={() => exportarCSV(filteredData, finalColumns, `${nombreExportacion}.csv`)}
          >
            <CIcon icon={cilCloudDownload} className="me-2" />
            Exportar a CSV
          </CButton>
        )}
      </div>
    )
  }, [buscador, exportar, filterText, filteredData, finalColumns, nombreExportacion])

  const handleContainerDoubleClick = (e) => {
    if (!props.onRowDoubleClicked) return
    if (e.target.closest('button, a, input, select, textarea, .btn, [role="button"], [data-interactive="true"]')) {
      return
    }

    const rowEl = e.target.closest('.rdt_TableRow')
    if (!rowEl) return

    const rowIdAttr = rowEl.getAttribute('data-row-id') || rowEl.id?.replace(/^row-/, '')
    if (rowIdAttr !== null && rowIdAttr !== undefined) {
      const key = props.keyField
      let row = null
      if (key) {
        row = filteredData.find(item => String(item[key]) === String(rowIdAttr))
      }
      if (!row) {
        const num = Number(rowIdAttr)
        if (!isNaN(num) && filteredData[num]) {
          row = filteredData[num]
        }
      }
      if (row) {
        const now = Date.now()
        const uniqueKey = (key && row[key]) || row.id || row.id_agente || row.id_cuenta_empresa || rowIdAttr
        if (lastDblClickRef.current.rowKey === uniqueKey && now - lastDblClickRef.current.time < 350) {
          return
        }
        lastDblClickRef.current = { time: now, rowKey: uniqueKey }
        props.onRowDoubleClicked(row, e)
      }
    }
  }

  return (
    <div className="border rounded bg-body p-3" onDoubleClick={handleContainerDoubleClick}>
      {HeaderComponent}
      <DataTable
        columns={finalColumns}
        data={filteredData}
        pagination={pagination}
        paginationPerPage={paginationPerPage}
        paginationRowsPerPageOptions={[10, 15, 30, 50, 100]}
        paginationComponentOptions={{
          rowsPerPageText: 'Filas por página:',
          rangeSeparatorText: 'de',
          selectAllRowsItem: true,
          selectAllRowsItemText: 'Todos',
        }}
        customStyles={customStyles}
        striped
        highlightOnHover
        pointerOnHover
        responsive
        expandableRows={expandableRows}
        expandableRowsComponent={expandableRowsComponent}
        conditionalRowStyles={conditionalRowStyles}
        noDataComponent={
          <div className="p-4 text-center text-muted">
            {filterText ? 'No se encontraron resultados para la búsqueda.' : (emptyText || noDataText)}
          </div>
        }
        progressPending={cargando || loading}
        progressComponent={
          <div className="my-4 text-center text-muted">
            <CSpinner color="primary" size="sm" className="me-2" />
            {data && data.length > 0 ? 'Actualizando datos...' : 'Cargando datos...'}
          </div>
        }
        theme={isDark ? 'dark' : 'default'}
        {...props}
      />
    </div>
  )
}

/**
 * Celda prefabricada para renderizar un Avatar, Imagen o PDF (Voucher)
 * Se usa directamente en la definición de `columns` de la vista.
 * 
 * Uso en columns:
 * {
 *   name: 'Voucher',
 *   cell: (row) => <RenderCeldaMedia url={row.voucher_url} onClick={() => verVoucher(row)} />
 * }
 */
export const RenderCeldaMedia = ({ url, onClick, placeholderText = "Sin archivo" }) => {
  if (!url || url === '-') {
    return <span className="text-muted small">{placeholderText}</span>
  }

  const isPdf = url.toLowerCase().endsWith('.pdf')

  return (
    <div
      style={{ cursor: 'pointer', padding: '4px 0' }}
      onClick={onClick}
      title="Ver archivo"
    >
      {isPdf ? (
        <div className="d-flex flex-column align-items-center justify-content-center border rounded bg-light" style={{ width: 45, height: 45 }}>
          <CIcon icon={cilFile} size="lg" className="text-danger" />
          <span style={{ fontSize: '9px' }} className="fw-bold mt-1">PDF</span>
        </div>
      ) : (
        <CImage
          src={url}
          alt="Archivo"
          width={45}
          height={45}
          className="object-fit-cover border rounded"
        />
      )}
    </div>
  )
}

export default DataTableGenerico
