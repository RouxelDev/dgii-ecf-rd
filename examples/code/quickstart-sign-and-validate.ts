/**
 * Ejemplo rápido autocontenido: firma XMLDSig W3C C14N + validación XSD oficial + generación de URL QR DGII.
 * Ejecutar desde la raíz del repo con:
 *   npx tsx examples/code/quickstart-sign-and-validate.ts
 */
import {
  buildDgiiQrUrl,
  extractCodigoSeguridad,
  generateEphemeralTestCert,
  signDgiiXml,
  validateDominicanTaxId,
  validateXmlAgainstDgiiXsd,
  verifyXmlSignature,
} from "../../src";

async function run() {
  // 1. Validar RNCs matemáticamente (Módulo 11 DGII / Luhn JCE)
  console.log("RNC Emisor:", validateDominicanTaxId("131000002"));
  console.log("RNC Comprador:", validateDominicanTaxId("101010101"));

  // 2. Generar certificado efímero para pruebas locales (en TESTECF/CERTECF/PROD usa tu .p12 de INDOTEL)
  const cert = generateEphemeralTestCert("131000001", "EMPRESA EJEMPLO SRL");

  // 3. Construir e-CF Tipo 31 (Crédito Fiscal) respetando el orden estricto de etiquetas del XSD
  const unsignedEcf31 = `<?xml version="1.0" encoding="utf-8"?>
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
      <NombreItem>Consultoria Tecnica</NombreItem>
      <IndicadorBienoServicio>2</IndicadorBienoServicio>
      <CantidadItem>1.00</CantidadItem>
      <UnidadMedida>43</UnidadMedida>
      <PrecioUnitarioItem>1000.0000</PrecioUnitarioItem>
      <MontoItem>1000.00</MontoItem>
    </Item>
  </DetallesItems>
  <FechaHoraFirma>25-11-2026 14:30:05</FechaHoraFirma>
</ECF>`;

  // 4. Firmar con XMLDSig C14N Inclusivo + RSA-SHA256
  const signedXml = signDgiiXml(unsignedEcf31, cert, "ECF");
  console.log("Firma criptográfica:", verifyXmlSignature(signedXml));

  // 5. Validar contra e-CF 31 v.1.0.xsd usando libxml2-wasm
  const xsdResult = await validateXmlAgainstDgiiXsd(signedXml, "31");
  console.log("Validación XSD:", xsdResult);

  // 6. Construir URL QR oficial (con ":" literales en FechaFirma)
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
  console.log("URL QR DGII:", qrUrl);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
