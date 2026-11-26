# 02. Autenticación (Semilla) y Firma Digital XMLDSig W3C C14N

> [!CAUTION]
> El **80% de los rechazos iniciales** ante la DGII (`Error de Firma Digital` o `DigestValue mismatch`) no ocurren por el certificado `.p12`, sino por **bugs de canonicalización XML (C14N)** al usar librerías que re-serializan el DOM antes de calcular el hash.

---

## 1. Requisitos del Certificado Digital (`.p12` / `.pfx`)

1. **Emisor autorizado INDOTEL:** En `TESTECF`, `CERTECF` y `PROD` la DGII rechaza cualquier certificado autofirmado o emitido por entidades no acreditadas ante INDOTEL.
2. **Vigencia estricta:** Valida `notBefore` y `notAfter` del certificado hoja **antes** de subirlo y en cada firma en runtime (`UTC-4` / hora local RD).
3. **Emparejamiento por Módulo RSA (`n`), no por orden del array:** Un archivo `.p12` suele traer la cadena completa (Certificado Hoja + Intermedio + Raíz). Nunca tomes `certBags[0]` ciegamente. Compara el **módulo RSA (`privateKey.n === publicKey.n`)** y prioriza `!isCaCert` para asegurar que firmas con el certificado hoja que corresponde a tu llave privada.
4. **Certificado Delegado (Cédula de 11 dígitos firmando por Empresa RNC de 9 dígitos):**
   - La DGII permite que un representante autorizado tramite un certificado personal (donde `OID 2.5.4.5` / `serialNumber` trae su Cédula de 11 dígitos, a veces con guiones `001-1234567-8`) y lo delegue en la **Oficina Virtual (OFV)** para firmar a nombre de una empresa (RNC 9 dígitos).
   - **Regla clave de UI y datos:** Nunca sobrescribas el RNC fiscal corporativo de la tienda (`RNCEmisor`) con la Cédula del delegado extraída del certificado. Al normalizar el `OID 2.5.4.5` delimita estrictamente a `9` u `11` dígitos y **excluye** `OID 2.5.4.20` (`telephoneNumber`), porque si un certificado incluye teléfono en `subject` puede confundirse con un RNC/Cédula.

---

## 2. Flujo de Autenticación (`Semilla` -> `ValidarSemilla`)

1. `GET https://ecf.dgii.gov.do/{slug}/autenticacion/api/Autenticacion/Semilla`
2. Recibes un XML `<SemillaModel>`:
   ```xml
   <?xml version="1.0" encoding="utf-8"?>
   <SemillaModel xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
     <valor>tu-nonce-base64...</valor>
     <fecha>2026-11-25T14:30:00.0000000-04:00</fecha>
   </SemillaModel>
   ```
   Valida siempre este XML contra [`Semilla v.1.0.xsd`](../schemas/Semilla%20v.1.0.xsd).
3. Firma `<SemillaModel>` con XMLDSig **Enveloped Signature** en modo C14N Inclusivo + RSA-SHA256 sin alterar atributos `xmlns:*` ni el orden de atributos de la raíz.
4. Envía el XML firmado vía `POST .../ValidarSemilla` como `multipart/form-data` (campo `xml`, `Content-Type: text/xml`).
5. DGII devuelve JSON (`{ token, expira, expedido }`) o XML (`<RespuestaAutenticacion><token>...</token><expira>...</expira></RespuestaAutenticacion>`) según el header `Accept`.

---

## 3. Reglas Exactas de XMLDSig (La Trampa del `<Comprador/>`)

La especificación DGII (`Firmado de e-CF.pdf`) exige:
- **CanonicalizationMethod:** `http://www.w3.org/TR/2001/REC-xml-c14n-20010315` (**C14N Inclusivo 1.0**, NO Exclusive C14N `xml-exc-c14n#`).
- **SignatureMethod:** `http://www.w3.org/2001/04/xmldsig-more#rsa-sha256`.
- **DigestMethod:** `http://www.w3.org/2001/04/xmlenc#sha256`.
- **Transform:** `http://www.w3.org/2000/09/xmldsig#enveloped-signature` sobre `URI=""` (`isEmptyUri: true`).

### El Bug Real con Wrappers Antiguos (ej. `dgii-ecf`)
Algunas librerías en npm modifican el XML con `@xmldom/xmldom` y vuelven a hacer `doc.toString()` para pasar un string a un firmador secundario o re-ordenan nodos. En `@xmldom`, un elemento vacío o serializado distinto (por ejemplo `<Comprador></Comprador>` vs `<Comprador/>`, o reordenar `xmlns:xsi`/`xmlns:xsd` en `<SemillaModel>`) produce un byte stream distinto tras `Signature`. **Resultado en DGII:** rechazo inmediato por firma o digest inválido en `E32`/`RFCE` y `Semilla`.

### Implementación Correcta (`xml-crypto`)
1. Parsea el XML limpio (sin BOM UTF-8 `\uFEFF`).
2. Elimina **únicamente** nodos de texto compuestos solo de espacios/saltos de línea (`!/\S/.test(node.nodeValue)`) y comentarios (`nodeType === 8`) directamente sobre el DOM **antes** de calcular la firma.
3. Firma usando `SignedXml` (`xml-crypto`) insertando `<Signature>` dentro del elemento raíz (`location: { reference: "//*[local-name(.)='ECF']", action: "append" }`).
4. Verifica nuestra implementación de referencia limpia en [`../src/xmlSigner.ts`](../src/xmlSigner.ts).

---

## 4. `CodigoSeguridad` (QR) y Seguridad al Verificar XMLs Entrantes

- **Extracción de `CodigoSeguridad`:** Toma `<SignatureValue>`, elimina **todos** los espacios/saltos de línea (`replace(/\s+/g, "")`) y toma exactamente los primeros **6 caracteres**.
- **Anti-XML Signature Wrapping (XSW) en Receptores B2B:** Cuando recibas XMLs de terceros (en `/fe/recepcion/api/ecf` o `/fe/aprobacioncomercial/api/ecf`):
  1. Exige **exactamente un único** `<Signature>` cuyo `<SignedInfo>` sea hijo directo.
  2. Verifica que no existan elementos `<CanonicalizationMethod>`, `<SignatureMethod>` o `<DigestMethod>` señuelo escondidos dentro de `<Object>`.
  3. Valida los algoritmos permitidos **después** de `loadSignature()`, no solo por regex previa.
  4. Por defecto (`allowDelegatedPersonalCert = false`), no aceptes que cualquier certificado personal de Cédula (11 dígitos) firme por una empresa de 9 dígitos salvo que esté explícitamente pinneado (fingerprint SHA-256) o en una lista autorizada.
