import {
  buildDgiiQrUrl,
  extractCodigoSeguridad,
  generateEphemeralTestCert,
  signDgiiXml,
  validateXmlAgainstDgiiXsd,
  verifyXmlSignature,
} from "../index";

async function main() {
  const cert = generateEphemeralTestCert("131000001", "EMPRESA EJEMPLO SRL");
  const sampleXml = `<?xml version="1.0" encoding="utf-8"?>
<ECF>
  <Encabezado>
    <Version>1.0</Version>
    <IdDoc>
      <TipoeCF>31</TipoeCF>
      <eNCF>E310000000001</eNCF>
      <FechaVencimientoSecuencia>31-12-2027</FechaVencimientoSecuencia>
      <IndicadorMontoGravado>0</IndicadorMontoGravado>
      <TipoIngresos>01</TipoIngresos>
      <TipoPago>1</TipoPago>
      <TablaFormasPago>
        <FormaDePago>
          <FormaPago>1</FormaPago>
          <MontoPago>1180.00</MontoPago>
        </FormaDePago>
      </TablaFormasPago>
    </IdDoc>
    <Emisor>
      <RNCEmisor>131000001</RNCEmisor>
      <RazonSocialEmisor>EMPRESA EJEMPLO SRL</RazonSocialEmisor>
      <DireccionEmisor>Av. Winston Churchill 100, Santo Domingo</DireccionEmisor>
      <Municipio>010100</Municipio>
      <Provincia>010000</Provincia>
      <FechaEmision>25-11-2026</FechaEmision>
    </Emisor>
    <Comprador>
      <RNCComprador>101010101</RNCComprador>
      <RazonSocialComprador>CLIENTE EJEMPLO SRL</RazonSocialComprador>
    </Comprador>
    <Totales>
      <MontoGravadoTotal>1000.00</MontoGravadoTotal>
      <MontoGravadoI1>1000.00</MontoGravadoI1>
      <ITBIS1>18</ITBIS1>
      <TotalITBIS>180.00</TotalITBIS>
      <TotalITBIS1>180.00</TotalITBIS1>
      <MontoTotal>1180.00</MontoTotal>
    </Totales>
  </Encabezado>
  <DetallesItems>
    <Item>
      <NumeroLinea>1</NumeroLinea>
      <IndicadorFacturacion>1</IndicadorFacturacion>
      <NombreItem>Servicio de Consultoria Tecnica</NombreItem>
      <IndicadorBienoServicio>2</IndicadorBienoServicio>
      <CantidadItem>1.00</CantidadItem>
      <UnidadMedida>43</UnidadMedida>
      <PrecioUnitarioItem>1000.0000</PrecioUnitarioItem>
      <MontoItem>1000.00</MontoItem>
    </Item>
  </DetallesItems>
  <FechaHoraFirma>25-11-2026 14:30:05</FechaHoraFirma>
</ECF>`;

  const signedXml = signDgiiXml(sampleXml, cert, "ECF");
  const sigCheck = verifyXmlSignature(signedXml);
  const xsdCheck = await validateXmlAgainstDgiiXsd(signedXml, "31");
  const codigoSeguridad = extractCodigoSeguridad(signedXml);
  const qrUrl = buildDgiiQrUrl({
    env: "testecf",
    rncEmisor: "131000001",
    rncComprador: "101010101",
    eNCF: "E310000000001",
    fechaEmision: "25-11-2026",
    montoTotal: 1180,
    fechaFirma: "25-11-2026 14:30:05",
    codigoSeguridad,
  });

  console.log("Firma XMLDSig W3C C14N + RSA-SHA256:", sigCheck.valid ? "✅ VÁLIDA" : `❌ ${sigCheck.reason}`);
  console.log("Validación XSD oficial (e-CF 31)     :", xsdCheck.valid ? "✅ VÁLIDA" : `❌ ${xsdCheck.errors.join("; ")}`);
  console.log("CodigoSeguridad (6 chars)           :", codigoSeguridad);
  console.log("URL QR DGII (FechaFirma con : lit.) :", qrUrl);

  if (!sigCheck.valid || !xsdCheck.valid) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Error en sign-demo:", err?.message || err);
  process.exit(1);
});
