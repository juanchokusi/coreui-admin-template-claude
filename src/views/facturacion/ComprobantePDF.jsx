import React from 'react'
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer'
import { ticketStyles } from '../../components/common/tickets/styles/ticketStyles'
import { TicketHeader, TicketFooter } from '../../components/common/tickets/TicketBase'
import { numeroALetras } from '../../utils/numeroALetras'

const a4Styles = StyleSheet.create({
  page: {
    padding: 32,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    color: '#1f2937',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  companyCol: {
    width: '58%',
    paddingRight: 12,
  },
  logoA4: {
    maxHeight: 56,
    maxWidth: 160,
    objectFit: 'contain',
    marginBottom: 6,
  },
  companyName: {
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  companyMeta: {
    fontSize: 8.5,
    color: '#4b5563',
    marginBottom: 2,
  },
  rucBox: {
    width: '40%',
    borderWidth: 1.5,
    borderColor: '#111827',
    borderRadius: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  rucBoxLine: {
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  docTitleBox: {
    backgroundColor: '#111827',
    color: '#ffffff',
    paddingVertical: 4,
    paddingHorizontal: 6,
    fontSize: 10,
    fontWeight: 'bold',
    marginVertical: 4,
  },
  correlativoBoxLine: {
    fontSize: 12,
    fontWeight: 'bold',
    marginTop: 4,
  },
  anuladoBanner: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#dc2626',
    color: '#991b1b',
    padding: 6,
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 10,
    marginBottom: 10,
  },
  customerBox: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 4,
    padding: 10,
    marginBottom: 14,
    backgroundColor: '#f9fafb',
  },
  customerGridRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  customerColLeft: {
    width: '62%',
    flexDirection: 'row',
  },
  customerColRight: {
    width: '38%',
    flexDirection: 'row',
  },
  fieldLabel: {
    width: 82,
    fontWeight: 'bold',
    fontSize: 8.5,
    color: '#374151',
  },
  fieldValue: {
    flex: 1,
    fontSize: 8.5,
    color: '#111827',
  },
  table: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 3,
    marginBottom: 14,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#111827',
    color: '#ffffff',
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontWeight: 'bold',
    fontSize: 8.5,
  },
  tableRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingVertical: 7,
    paddingHorizontal: 6,
    fontSize: 8.5,
  },
  colCant: { width: '10%', textAlign: 'center' },
  colUm: { width: '10%', textAlign: 'center' },
  colDesc: { width: '44%', paddingRight: 6 },
  colVUnit: { width: '12%', textAlign: 'right' },
  colIgv: { width: '12%', textAlign: 'right' },
  colTotal: { width: '12%', textAlign: 'right', fontWeight: 'bold' },
  letrasBar: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#f3f4f6',
    paddingVertical: 5,
    paddingHorizontal: 8,
    fontSize: 8.5,
    fontWeight: 'bold',
    marginBottom: 14,
  },
  bottomSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  qrLegalBox: {
    width: '56%',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 4,
    padding: 8,
  },
  qrImageA4: {
    width: 78,
    height: 78,
    marginRight: 10,
  },
  legalTextCol: {
    flex: 1,
    fontSize: 7.5,
    color: '#4b5563',
  },
  totalsBox: {
    width: '40%',
    borderWidth: 1,
    borderColor: '#111827',
    borderRadius: 4,
    padding: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    fontSize: 9,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#111827',
    paddingTop: 5,
    marginTop: 3,
    fontSize: 10.5,
    fontWeight: 'bold',
  },
})

const obtenerTituloComprobante = (codigoSunat, nombreTipo, esFiscal) => {
  const code = String(codigoSunat || '00').trim()
  if (code === '01') return 'FACTURA ELECTRÓNICA'
  if (code === '03') return 'BOLETA DE VENTA ELECTRÓNICA'
  if (code === '07') return 'NOTA DE CRÉDITO ELECTRÓNICA'
  if (code === '08') return 'NOTA DE DÉBITO ELECTRÓNICA'
  if (!esFiscal || code === '00') return (nombreTipo || 'NOTA DE VENTA INTERNA').toUpperCase()
  return (nombreTipo || 'COMPROBANTE DE PAGO').toUpperCase()
}

const ComprobantePDF = ({
  comprobante,
  detalles = [],
  empresa = {},
  configTicket = {},
  qrBase64 = null,
  formato = 'ticket80',
}) => {
  if (!comprobante) return null

  const codigoSunat = String(comprobante.codigo_sunat || '00').trim()
  const esFiscal = Boolean(comprobante.es_fiscal) && codigoSunat !== '00'
  const titulo = obtenerTituloComprobante(
    codigoSunat,
    comprobante.tipo_comprobante_nombre,
    esFiscal,
  )
  const serieCorrelativo =
    comprobante.numero_completo || `${comprobante.serie}-${comprobante.correlativo}`
  const rucEmpresa = empresa?.ruc || ''
  const moneda = String(comprobante.moneda || 'PEN').toUpperCase()
  const simbolo = moneda === 'USD' ? '$' : 'S/'
  const nombreMonedaLetras = moneda === 'USD' ? 'DOLARES AMERICANOS' : 'SOLES'

  const montoGravado = Number(comprobante.monto_gravado || 0)
  const montoExonerado = Number(comprobante.monto_exonerado || 0)
  const montoInafecto = Number(comprobante.monto_inafecto || 0)
  const totalIgv = Number(comprobante.total_igv || 0)
  const montoTotal = Number(comprobante.monto_total || 0)
  const porcentajeIgv = Number(comprobante.porcentaje_igv ?? 18)

  const fechaHoraTexto = `${comprobante.fecha_emision || ''} ${comprobante.hora_emision || ''}`.trim()
  const items =
    Array.isArray(detalles) && detalles.length > 0
      ? detalles
      : [
          {
            cantidad: 1,
            unidad_medida: 'ZZ',
            descripcion: `SERVICIO DE ENVIO DE REMESA${comprobante.codigo_remesa ? ` - CODIGO ${comprobante.codigo_remesa}` : ''}`,
            valor_unitario: esFiscal && montoGravado > 0 ? montoGravado : montoTotal,
            precio_unitario: montoTotal,
            monto_igv: totalIgv,
            subtotal: esFiscal && montoGravado > 0 ? montoGravado : montoTotal,
          },
        ]

  // ============================================================================
  // FORMATO A4 CORPORATIVO (RN-FAC-25)
  // ============================================================================
  if (formato === 'a4') {
    const logoUrl = configTicket?.logo_1_url || empresa?.logo_url || null
    return (
      <Document>
        <Page size="A4" style={a4Styles.page}>
          <View style={a4Styles.headerRow}>
            <View style={a4Styles.companyCol}>
              {logoUrl ? <Image src={logoUrl} style={a4Styles.logoA4} /> : null}
              <Text style={a4Styles.companyName}>
                {empresa?.razon_social || configTicket?.empresa_nombre || 'EMPRESA DE REMESAS'}
              </Text>
              {comprobante.sucursal_nombre ? (
                <Text style={a4Styles.companyMeta}>
                  Sucursal: {comprobante.sucursal_nombre}
                  {comprobante.sucursal_direccion ? ` — ${comprobante.sucursal_direccion}` : ''}
                </Text>
              ) : null}
              {empresa?.direccion ? (
                <Text style={a4Styles.companyMeta}>Domicilio Fiscal: {empresa.direccion}</Text>
              ) : null}
              {empresa?.telefono || empresa?.email ? (
                <Text style={a4Styles.companyMeta}>
                  {empresa?.telefono ? `Telf: ${empresa.telefono} ` : ''}
                  {empresa?.email ? `| Email: ${empresa.email}` : ''}
                </Text>
              ) : null}
            </View>

            <View style={a4Styles.rucBox}>
              {rucEmpresa ? <Text style={a4Styles.rucBoxLine}>R.U.C. {rucEmpresa}</Text> : null}
              <View style={a4Styles.docTitleBox}>
                <Text>{titulo}</Text>
              </View>
              <Text style={a4Styles.correlativoBoxLine}>{serieCorrelativo}</Text>
            </View>
          </View>

          {comprobante.estado === 'ANULADO' && (
            <View style={a4Styles.anuladoBanner}>
              <Text>
                DOCUMENTO ANULADO
                {comprobante.motivo_anulacion ? ` — MOTIVO: ${comprobante.motivo_anulacion}` : ''}
              </Text>
            </View>
          )}

          {/* Datos del Cliente y de la Operación */}
          <View style={a4Styles.customerBox}>
            <View style={a4Styles.customerGridRow}>
              <View style={a4Styles.customerColLeft}>
                <Text style={a4Styles.fieldLabel}>Cliente / Razón:</Text>
                <Text style={a4Styles.fieldValue}>
                  {comprobante.cliente_denominacion || 'CLIENTE IDENTIFICADO'}
                </Text>
              </View>
              <View style={a4Styles.customerColRight}>
                <Text style={a4Styles.fieldLabel}>Fecha Emisión:</Text>
                <Text style={a4Styles.fieldValue}>{fechaHoraTexto}</Text>
              </View>
            </View>

            <View style={a4Styles.customerGridRow}>
              <View style={a4Styles.customerColLeft}>
                <Text style={a4Styles.fieldLabel}>
                  {comprobante.cliente_tipo_documento || 'Doc. Identidad'}:
                </Text>
                <Text style={a4Styles.fieldValue}>
                  {comprobante.cliente_numero_documento || '-'}
                </Text>
              </View>
              <View style={a4Styles.customerColRight}>
                <Text style={a4Styles.fieldLabel}>Moneda / Pago:</Text>
                <Text style={a4Styles.fieldValue}>
                  {moneda} — {comprobante.forma_pago || 'CONTADO'}
                  {moneda === 'USD' && comprobante.tipo_cambio
                    ? ` (T.C. ${Number(comprobante.tipo_cambio).toFixed(4)})`
                    : ''}
                </Text>
              </View>
            </View>

            <View style={a4Styles.customerGridRow}>
              <View style={a4Styles.customerColLeft}>
                <Text style={a4Styles.fieldLabel}>Dirección:</Text>
                <Text style={a4Styles.fieldValue}>{comprobante.cliente_direccion || '-'}</Text>
              </View>
              <View style={a4Styles.customerColRight}>
                <Text style={a4Styles.fieldLabel}>Cód. Remesa:</Text>
                <Text style={a4Styles.fieldValue}>{comprobante.codigo_remesa || '-'}</Text>
              </View>
            </View>

            {comprobante.comprobante_referencia_numero && (
              <View style={a4Styles.customerGridRow}>
                <View style={a4Styles.customerColLeft}>
                  <Text style={a4Styles.fieldLabel}>Doc. Referencia:</Text>
                  <Text style={a4Styles.fieldValue}>
                    {comprobante.comprobante_referencia_numero}
                    {comprobante.comprobante_referencia_fecha
                      ? ` (${comprobante.comprobante_referencia_fecha})`
                      : ''}
                  </Text>
                </View>
                <View style={a4Styles.customerColRight}>
                  <Text style={a4Styles.fieldLabel}>Motivo Nota:</Text>
                  <Text style={a4Styles.fieldValue}>{comprobante.motivo_anulacion || '-'}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Tabla de ítems */}
          <View style={a4Styles.table}>
            <View style={a4Styles.tableHeader}>
              <Text style={a4Styles.colCant}>Cant.</Text>
              <Text style={a4Styles.colUm}>U.M.</Text>
              <Text style={a4Styles.colDesc}>Descripción del Servicio</Text>
              <Text style={a4Styles.colVUnit}>V. Unitario</Text>
              <Text style={a4Styles.colIgv}>I.G.V.</Text>
              <Text style={a4Styles.colTotal}>Importe</Text>
            </View>
            {items.map((item, idx) => (
              <View key={idx} style={a4Styles.tableRow}>
                <Text style={a4Styles.colCant}>{Number(item.cantidad || 1).toFixed(2)}</Text>
                <Text style={a4Styles.colUm}>{item.unidad_medida || 'ZZ'}</Text>
                <Text style={a4Styles.colDesc}>{item.descripcion}</Text>
                <Text style={a4Styles.colVUnit}>
                  {simbolo} {Number(item.valor_unitario || 0).toFixed(2)}
                </Text>
                <Text style={a4Styles.colIgv}>
                  {simbolo} {Number(item.monto_igv || 0).toFixed(2)}
                </Text>
                <Text style={a4Styles.colTotal}>
                  {simbolo} {Number(item.precio_unitario || montoTotal).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>

          {/* Importe en letras */}
          <View style={a4Styles.letrasBar}>
            <Text>SON: {numeroALetras(montoTotal, nombreMonedaLetras)}</Text>
          </View>

          {/* Pie A4: QR + Totales */}
          <View style={a4Styles.bottomSection}>
            <View style={a4Styles.qrLegalBox}>
              {esFiscal && qrBase64 ? (
                <Image src={qrBase64} style={a4Styles.qrImageA4} />
              ) : null}
              <View style={a4Styles.legalTextCol}>
                {esFiscal ? (
                  <>
                    <Text style={{ fontWeight: 'bold', marginBottom: 3 }}>
                      Representación impresa de la {titulo}
                    </Text>
                    <Text style={{ marginBottom: 2 }}>
                      Estado SUNAT: {comprobante.estado_sunat || 'PENDIENTE'}
                    </Text>
                    {comprobante.hash_cpe ? (
                      <Text style={{ marginBottom: 2 }}>Resumen / Hash: {comprobante.hash_cpe}</Text>
                    ) : null}
                  </>
                ) : (
                  <Text style={{ fontWeight: 'bold', marginBottom: 3 }}>
                    Documento de control interno no fiscal.
                  </Text>
                )}
                <Text>Atendido por: {comprobante.emitido_por_nombre || 'OPERADOR'}</Text>
              </View>
            </View>

            <View style={a4Styles.totalsBox}>
              {esFiscal ? (
                <>
                  <View style={a4Styles.totalRow}>
                    <Text>Op. Gravada:</Text>
                    <Text>
                      {simbolo} {montoGravado.toFixed(2)}
                    </Text>
                  </View>
                  {montoExonerado > 0 && (
                    <View style={a4Styles.totalRow}>
                      <Text>Op. Exonerada:</Text>
                      <Text>
                        {simbolo} {montoExonerado.toFixed(2)}
                      </Text>
                    </View>
                  )}
                  {montoInafecto > 0 && (
                    <View style={a4Styles.totalRow}>
                      <Text>Op. Inafecta:</Text>
                      <Text>
                        {simbolo} {montoInafecto.toFixed(2)}
                      </Text>
                    </View>
                  )}
                  <View style={a4Styles.totalRow}>
                    <Text>I.G.V. ({porcentajeIgv.toFixed(2)}%):</Text>
                    <Text>
                      {simbolo} {totalIgv.toFixed(2)}
                    </Text>
                  </View>
                </>
              ) : null}
              <View style={a4Styles.grandTotalRow}>
                <Text>IMPORTE TOTAL:</Text>
                <Text>
                  {simbolo} {montoTotal.toFixed(2)}
                </Text>
              </View>
            </View>
          </View>
        </Page>
      </Document>
    )
  }

  // ============================================================================
  // FORMATO TICKET TÉRMICO 80 MM (RN-FAC-25)
  // ============================================================================
  return (
    <Document>
      <Page size={[226.77, 'auto']} style={ticketStyles.page}>
        <TicketHeader
          config={configTicket}
          titulo={titulo}
          serieCorrelativo={serieCorrelativo}
          rucEmpresa={rucEmpresa}
        />

        {comprobante.estado === 'ANULADO' && (
          <View
            style={{
              borderWidth: 1,
              borderColor: '#000',
              padding: 3,
              marginBottom: 4,
              textAlign: 'center',
            }}
          >
            <Text style={{ fontWeight: 'bold', fontSize: 9 }}>*** COMPROBANTE ANULADO ***</Text>
            {comprobante.motivo_anulacion ? (
              <Text style={{ fontSize: 7.5 }}>Motivo: {comprobante.motivo_anulacion}</Text>
            ) : null}
          </View>
        )}

        <View style={ticketStyles.subtituloSeccion}>
          <Text>DATOS DEL ADQUIRIENTE</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>
            {comprobante.cliente_tipo_documento || 'Doc.'}
          </Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{comprobante.cliente_numero_documento || '-'}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Cliente</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{comprobante.cliente_denominacion || '-'}</Text>
        </View>
        {comprobante.cliente_direccion ? (
          <View style={ticketStyles.rowDatos}>
            <Text style={ticketStyles.labelDatos}>Dirección</Text>
            <Text style={ticketStyles.colonDatos}>:</Text>
            <Text style={ticketStyles.valorDatos}>{comprobante.cliente_direccion}</Text>
          </View>
        ) : null}
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Emisión</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>{fechaHoraTexto}</Text>
        </View>
        <View style={ticketStyles.rowDatos}>
          <Text style={ticketStyles.labelDatos}>Moneda</Text>
          <Text style={ticketStyles.colonDatos}>:</Text>
          <Text style={ticketStyles.valorDatos}>
            {moneda} — {comprobante.forma_pago || 'CONTADO'}
            {moneda === 'USD' && comprobante.tipo_cambio
              ? ` (T.C. ${Number(comprobante.tipo_cambio).toFixed(4)})`
              : ''}
          </Text>
        </View>
        {comprobante.codigo_remesa ? (
          <View style={ticketStyles.rowDatos}>
            <Text style={ticketStyles.labelDatos}>Remesa</Text>
            <Text style={ticketStyles.colonDatos}>:</Text>
            <Text style={ticketStyles.valorDatos}>{comprobante.codigo_remesa}</Text>
          </View>
        ) : null}
        {comprobante.comprobante_referencia_numero ? (
          <View style={ticketStyles.rowDatos}>
            <Text style={ticketStyles.labelDatos}>Doc. Ref.</Text>
            <Text style={ticketStyles.colonDatos}>:</Text>
            <Text style={ticketStyles.valorDatos}>{comprobante.comprobante_referencia_numero}</Text>
          </View>
        ) : null}

        {/* Detalle de ítems */}
        <View style={ticketStyles.tablaHeader}>
          <Text style={ticketStyles.tablaColCant}>Cant</Text>
          <Text style={ticketStyles.tablaColDesc}>Descripción</Text>
          <Text style={ticketStyles.tablaColTotal}>Total</Text>
        </View>
        {items.map((item, idx) => (
          <View key={idx} style={ticketStyles.tablaFila}>
            <Text style={ticketStyles.tablaFilaCant}>{Number(item.cantidad || 1).toFixed(2)}</Text>
            <Text style={ticketStyles.tablaFilaDesc}>{item.descripcion}</Text>
            <Text style={ticketStyles.tablaFilaTotal}>
              {simbolo} {Number(item.precio_unitario || montoTotal).toFixed(2)}
            </Text>
          </View>
        ))}

        {/* Desglose tributario (RN-FAC-12 a RN-FAC-14) */}
        <View style={ticketStyles.section5_Importes}>
          {esFiscal ? (
            <>
              {montoGravado > 0 && (
                <View style={ticketStyles.rowImporte}>
                  <Text style={ticketStyles.labelImporte}>Op. Gravada:</Text>
                  <Text style={ticketStyles.valorImporte}>
                    {simbolo} {montoGravado.toFixed(2)}
                  </Text>
                </View>
              )}
              {montoExonerado > 0 && (
                <View style={ticketStyles.rowImporte}>
                  <Text style={ticketStyles.labelImporte}>Op. Exonerada:</Text>
                  <Text style={ticketStyles.valorImporte}>
                    {simbolo} {montoExonerado.toFixed(2)}
                  </Text>
                </View>
              )}
              {montoInafecto > 0 && (
                <View style={ticketStyles.rowImporte}>
                  <Text style={ticketStyles.labelImporte}>Op. Inafecta:</Text>
                  <Text style={ticketStyles.valorImporte}>
                    {simbolo} {montoInafecto.toFixed(2)}
                  </Text>
                </View>
              )}
              <View style={ticketStyles.rowImporte}>
                <Text style={ticketStyles.labelImporte}>
                  I.G.V. ({porcentajeIgv.toFixed(0)}%):
                </Text>
                <Text style={ticketStyles.valorImporte}>
                  {simbolo} {totalIgv.toFixed(2)}
                </Text>
              </View>
            </>
          ) : null}
          <View style={ticketStyles.rowImporte}>
            <Text style={ticketStyles.labelImporteTotal}>Importe Total:</Text>
            <Text style={ticketStyles.valorImporteTotal}>
              {simbolo} {montoTotal.toFixed(2)}
            </Text>
          </View>
        </View>

        <View style={ticketStyles.section6_TotalesLetras}>
          <Text style={ticketStyles.letrasSon}>
            Son: {numeroALetras(montoTotal, nombreMonedaLetras)}
          </Text>
          <TicketFooter
            config={configTicket}
            usuario={comprobante.emitido_por_nombre || 'OPERADOR'}
            fecha={fechaHoraTexto}
          />
        </View>

        {esFiscal && (
          <View style={ticketStyles.seccionFiscalSunat}>
            <View style={ticketStyles.qrContainer}>
              {qrBase64 ? (
                <Image src={qrBase64} style={ticketStyles.qrImage} />
              ) : (
                <View style={ticketStyles.qrPlaceholder}>
                  <Text style={ticketStyles.textoHuella}>QR SUNAT</Text>
                </View>
              )}
            </View>
            {comprobante.hash_cpe ? (
              <Text style={ticketStyles.hashText}>Hash CPE: {comprobante.hash_cpe}</Text>
            ) : null}
            <Text style={ticketStyles.leyendaSunat}>
              Representación impresa de la {titulo}.
            </Text>
          </View>
        )}
      </Page>
    </Document>
  )
}

export default ComprobantePDF

