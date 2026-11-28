# 12. Errores Comunes y Trampas Reales de la DGII (Lecciones de Producción)

Este catálogo reúne los **fallos reales más costosos** descubiertos auditando los 18 PDFs oficiales, los 15 XSD y sistemas e-CF en producción en República Dominicana. **Úsalo como checklist obligatorio antes de certificar o pasar a Producción.**

---

## 1. Firma Digital y Autenticación

| # | Trampa / Error | Qué ocurre realmente | Solución exacta |
| :---: | :--- | :--- | :--- |
| **1** | **Bug `<Comprador/>` en canonicalización XML** | Algunas librerías wrappers re-serializan con `@xmldom` tras firmar o modificar nodos, transformando `<Comprador></Comprador>` en `<Comprador/>` o reordenando `xmlns`. DGII rechaza por firma/digest inválido en `E32`, `RFCE` y `Semilla`. | Elimina únicamente nodos texto solo-espacios antes de pasar al objeto `SignedXml` (`xml-crypto`) y firma con **C14N Inclusivo** (`REC-xml-c14n-20010315`). Ver [`../src/xmlSigner.ts`](../src/xmlSigner.ts). |
| **2** | **Elegir `certBags[0]` al leer `.p12`** | Si la cadena trae CA/Intermedio primero, terminas firmando con el certificado equivocado o rechazado. | Empareja buscando el certificado cuyo **módulo RSA `n`** coincida exactamente con la llave privada y prioriza `!isCaCert`. |
| **3** | **Confundir Cédula de Delegado con `RNCEmisor` o `telephoneNumber`** | Un delegado firma con su Cédula personal (`OID 2.5.4.5`, a veces con guiones) para una empresa de 9 dígitos, o el certificado trae `2.5.4.20` (`telephoneNumber`). | Extrae solo `2.5.4.5` validando `^\d{9}$\|^\d{11}$`, nunca sobrescribas `RNCEmisor`, y en receptores B2B rechaza delegados salvo opt-in/pinning explícito. |
| **4** | **`Authorization: bearer` y campo `XML` mayúsculas en B2B** | Hay software en RD que manda `authorization: bearer xxx` en minúsculas o campo multipart `XML` en mayúsculas y BOM UTF-8. | Normaliza header con regex `/^bearer\s+/i`, acepta `xml`/`XML` y limpia `^\uFEFF`. |
| **5** | **`Accept: application/xml` en Auth y `mensaje`/`mensajes` en `ACECF`** | Algunos clientes B2B esperan `<RespuestaAutenticacion>` XML si envían `Accept: application/xml`, y en `ACECF` leen tanto `mensaje` como `mensajes`. | Soporta negociación XML/JSON en Auth y devuelve `mensaje: []` + `mensajes: []` en `ACECF` HTTP 200. |
| **20** | **`POST /validacioncertificado` falla en `checking_certificate_chain` (`HTTP 400 BadRequest` en portal DGII)** | `GET /semilla` responde `200` y XMLDSig pasa, pero PHP/OpenSSL/Node/.NET rechazan el certificado de prueba DGII (o uno INDOTEL válido) al validarlo contra el CA store genérico del SO. | En `PROD` valida contra el bundle PEM extraído de la TSL oficial de INDOTEL (`npm run sync-indotel-cas -- --out indotel-cas.pem`); en `CERTECF`/`TESTECF` permite el cert de certificación DGII tras verificar XMLDSig + semilla + vigencia. Ver [`05-receptor-b2b-arecf-acecf.md`](05-receptor-b2b-arecf-acecf.md#21-trampa-mortal-en-feautenticacionapivalidacioncertificado-checking_certificate_chain-http-400-badrequest). |
| **21** | **Ingerir `<ServiceHistoryInstance>`, `<ds:Signature>` u hojas TSA (`cA: false`) desde la TSL de INDOTEL** | `https://applin.indotel.gob.do/tsl/tsl.xml` usa prefijo `<ns0:...>` con `<ns0:ServiceStatus>Granted</ns0:ServiceStatus>` (literal sin URI), mezcla certificados de firma del propio XML, sellos TSA e historial `<ServiceHistory>` `withdrawn` dentro de un `<TSPService>` activo. | Descarta `<Signature>`, acota el parser exclusivamente a `<ServiceInformation>` (ignorando `<ServiceHistory>`), exige `/(?:^\|\/)(granted\|accorded\|active)$/i` en `ServiceStatus`, `basicConstraints.cA === true` y `notAfter > now`. Ver [`../src/tslIndotel.ts`](../src/tslIndotel.ts). |
| **22** | **`statusecf.dgii.gov.do` responde `HTTP 401 Unauthorized`** | El servicio Swagger *Estatus Servicios* de la DGII no es público anónimo ni tiene botón de clave en OFV; exige header `Authorization: Apikey`. | Solicita la clave a `facturacionelectronica@dgii.gov.do`. Mientras tanto, usa `GET https://ecf.dgii.gov.do/{slug}/autenticacion/api/Autenticacion/Semilla` como sonda pública de salud sin API Key ([`01-arquitectura-y-ambientes.md`](01-arquitectura-y-ambientes.md)). |

---

## 2. Reglas de Comprobantes y XML

| # | Trampa / Error | Qué ocurre realmente | Solución exacta |
| :---: | :--- | :--- | :--- |
| **6** | **`CERTECF` devuelve `404` en auxiliares** | En `CERTECF`, DGII **deshabilita** `ConsultaEstado`, `ConsultaTrackIds`, `ConsultaDirectorio` y `AnulacionRangos`. | Condiciona las llamadas de tu cliente por capacidades del ambiente (`env !== "CERTECF"`). |
| **7** | **Usar `<RFCE>` para reemplazar `B02 < RD$250k`** | `RFCE 32 v.1.0.xsd` **no contiene `<InformacionReferencia>`**. No puedes reportar `<CodigoModificacion>4</CodigoModificacion>` ni `<NCFModificado>B02...</NCFModificado>` en un RFCE. | Excluye `codigoModificacion === "4"` del flujo RFCE y envía **`<ECF>` completo** al endpoint `/recepcion/api/FacturasElectronicas`. |
| **8** | **Poner fecha de vencimiento en `B02` (Serie B)** | Las facturas de consumo Serie B (`B02`) nunca caducan; asignarles fecha de vencimiento viola el formato oficial. | Fuerza `vencimiento = null` para `B02` (obligatorio en `B01`, `B14`, `B15`). |
| **9** | **Exigir `RNCComprador` obligatorio en `E44`** | En `e-CF 44 v.1.0.xsd`, `<RNCComprador>` es `minOccurs="0"`, solo `<RazonSocialComprador>` es obligatorio (`minOccurs="1"`). | Exige `RazonSocialComprador`, permite `RNCComprador` opcional si no se provee (a diferencia de `E31` y `E45` donde `RNCComprador` es obligatorio). |
| **10** | **Marcar `E46` (Exportaciones) como Exento (`4`)** | En Exportaciones, los bienes gravados exportados deben llevar tasa cero, no exento (`MontoExento`). | Usa **`IndicadorFacturacion = "3"`** (`ITBIS3 = 0`) en ítems exportados de `E46`. |
| **11** | **`E34` > 30 días devolviendo ITBIS** | Después de 30 días de emisión, no procede reverso fiscal de ITBIS ante la DGII. | Fija `<IndicadorNotaCredito>1</IndicadorNotaCredito>` y pasa ítems a `IndicadorFacturacion = "4"` por el monto neto. |
| **12** | **Emitir `<Comprador/>` vacío en `E33`/`E34`/`E47`** | Provoca errores de esquema o discrepancias de hash XMLDSig. | Omite por completo la etiqueta `<Comprador>` cuando no haya datos que reportar (y nunca en `E47`). |
| **13** | **Confundir `ANECF` con `E34`** | Anular con `ANECF` una factura ya entregada al cliente o usar `E34` para folios que nunca se emitieron des cuadra tu libro fiscal. | Factura emitida al cliente = **`E34`**. Folio en blanco/salto no emitido = **`ANECF`**. |

---

## 3. Representación Impresa (RI), QR y Contingencia

| # | Trampa / Error | Qué ocurre realmente | Solución exacta |
| :---: | :--- | :--- | :--- |
| **14** | **`%3A` en `FechaFirma` del Código QR** | `encodeURIComponent("25-11-2026 14:30:05")` convierte `:` en `%3A` y rompe la verificación de consulta DGII en escáners. | Reemplaza `.replace(/%3A/gi, ":")` **solo** en `FechaFirma` (manteniendo `%2B`, `%2F`, `%3D` codificados en `CodigoSeguridad`). |
| **15** | **Imprimir QR solo en la página 1 o última página** | En facturas Carta/PDF multipágina, el reglamento exige visibilidad del timbre digital completo por hoja. | Dibuja el QR + `Código de Seguridad` + `Fecha Firma` en **todas las páginas `1..N`** y mide alturas de fila para no pisarlo. |
| **16** | **Mandar `IndicadorEnvioDiferido=1` en Contingencia Modo 1** | Ese indicador es para POS móviles en ruta autorizados (24h), no para fallas de conectividad en caja (72h). | Omite `IndicadorEnvioDiferido` en Modo 1; imprime la leyenda oficial *"a partir de las setenta y dos (72) horas"*. |
| **17** | **Entregar reemplazos `CodigoModificacion=4` al comprador B2B** | En contingencia Modo 2 el cliente ya recibió su factura impresa Serie B; re-enviarle el e-CF de reemplazo por buzón B2B duplica facturas en su sistema contable. | Los reemplazos `CodigoModificacion = "4"` se transmiten **únicamente a la DGII** (`autoDeliverToBuyer = false`). |
| **18** | **Ignorar devoluciones/anulaciones hechas mientras Serie B estuvo abierta** | Si vendes `B02`, la anulas mientras Modo 2 sigue abierta, y al cerrar emites solo el reemplazo `E32`, declaraste un ingreso fantasma ante DGII sin su `E34`. | Tras emitir cada reemplazo `Exx` al cierre de Modo 2, reconcilia y emite automáticamente las `E34` pendientes de ventas anuladas o devueltas durante la ventana. |
| **19** | **Bugs en los `.xsd` oficiales de DGII (`e-CF 31`, `ACECF`, `RFCE 32`)** | Validadores estrictos W3C (`libxml2`, Java, Python `lxml`) rechazan los propios `.xsd` descargados de DGII porque `e-CF 31 v.1.0.xsd` referencia `IndicadorServicioTodoIncluidoType` sin declararlo, y `ACECF`/`RFCE 32` usan `(?:...)` y `\-` estilo PCRE/.NET inválidos en XML Schema 1.0. | Conserva los `.xsd` originales intactos y normaliza **en memoria** antes de compilar: inyecta la definición `IndicadorServicioTodoIncluidoType` de `e-CF 32` en `31` y convierte `(?:` en `(` / `\-` en `-` dentro de `<xs:pattern>`. Ver [`../src/xsdValidator.ts`](../src/xsdValidator.ts). |
