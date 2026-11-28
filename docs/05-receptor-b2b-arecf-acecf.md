# 05. Receptor Electrónico B2B 24/7 (`ARECF` y `ACECF`)

> [!IMPORTANT]
> Bajo la **Ley 32-23**, para ser Emisor Electrónico en República Dominicana **también debes estar disponible 24/7 como Receptor Electrónico**. Cuando otro contribuyente te emite una factura (`E31`, `E33`, `E34`, `E44`, `E45`), su sistema busca tus endpoints en el Directorio DGII y te envía el XML directamente.

---

## 1. Los 4 Endpoints B2B que Exige la DGII

Tus URLs públicas HTTPS registradas ante la DGII siguen el estándar `/fe/...` (pueden ser por dominio propio o multi-tenant bajo prefijo `/t/:rnc`):

| Servicio | Método | Ruta estándar (`/fe/...`) | Qué hace |
| :--- | :---: | :--- | :--- |
| **Semilla B2B** | `GET` | `/fe/autenticacion/api/semilla` | Entrega XML `<SemillaModel>` validable contra `Semilla v.1.0.xsd`. |
| **Validación Certificado** | `POST` | `/fe/autenticacion/api/validacioncertificado` | Recibe semilla firmada (`multipart` `xml`), verifica XMLDSig y emite JWT Bearer. |
| **Recepción de e-CF** | `POST` | `/fe/recepcion/api/ecf` | Recibe `<ECF>` (`multipart` `xml`), valida XSD + firma + RNCComprador y devuelve XML **`<ARECF>`** firmado. |
| **Aprobación Comercial** | `POST` | `/fe/aprobacioncomercial/api/ecf` | Recibe `<ACECF>` (`multipart` `xml`), valida XSD + firma y responde **HTTP `200`** con confirmación de recepción. |

### Rutas opcionales por ambiente
Si tu servidor soporta rutas específicas por ambiente durante certificación y producción, es buena práctica montar alias opcionales `/:ambiente(testecf|certecf|ecf)/fe/...`.

---

## 2. Reglas Críticas de Implementación (Compatibilidad Real entre Proveedores)

Cada proveedor de facturación electrónica en RD tiene sutiles diferencias en sus clientes HTTP. Para lograr 100% de interoperabilidad B2B aplica **todas** estas reglas:

1. **Campo Multipart case-insensitive y BOM UTF-8:** Acepta tanto campo `xml` como `XML` (`multer` / parser multipart) y elimina el Byte Order Mark (`^\uFEFF`) al inicio de cualquier XML recibido.
2. **Header `Authorization` case-insensitive:** Algunos emisores envían `authorization: bearer <jwt>` todo en minúscula en lugar de `Bearer <jwt>`. Haz `.replace(/^bearer\s+/i, "")`.
3. **Negociación de contenido (`Accept: application/xml` vs JSON):**
   - Algunos clientes esperan `<RespuestaAutenticacion><token>...</token><expedido>...</expedido><expira>...</expira></RespuestaAutenticacion>` cuando envían `Accept: application/xml` o `text/xml`.
   - En `ACECF` (`/fe/aprobacioncomercial/api/ecf`), algunos clientes leen `mensajes: []` y otros `mensaje: []` en la respuesta HTTP 200 JSON (devolver ambos campos en JSON e implementar respuesta XML si el header `Accept` lo solicita evita fallos silenciosos).
4. **Resolución de URLs cuando falta `/fe` en el Directorio DGII:** No concatenes `/fe/...` ciegamente encima de la URL base que reporta `ConsultaDirectorio` si el receptor ya expuso una subruta específica.
5. **Acuse de Recibo (`ARECF`) con códigos oficiales (`0` y `1` + motivos `1..4`):**
   - Estado `0`: **e-CF Recibido** (HTTP `200`).
   - Estado `1`: **e-CF No Recibido** (¡se sigue devolviendo el `<ARECF>` firmado con HTTP `200`!), acompañado de `<CodigoMotivoNoRecibido>`:
     - `1` = Error de Especificación (XSD inválido)
     - `2` = Error de Firma Digital
     - `3` = Envío Duplicado (mismo `RNCEmisor + eNCF` ya procesado anteriormente)
     - `4` = RNC Comprador no Corresponde
6. **Seguridad y Custodia 24/7 (`Fail-Closed`):**
   - Nunca firmes un `ARECF` en producción con clave efímera si falla la carga de la llave del contribuyente: responde `HTTP 503` (*fail-closed*).
   - En un Hub multi-tenant, valida que quien registra inicialmente un RNC corporativo (9 dígitos) posea certificado de esa empresa o esté en allowlist autorizada (bloquea *anti-squatting* con Cédula delegada).
   - Al verificar `<ECF>` o `<ACECF>` entrantes, **rechaza** firmas de delegados (11 dígitos) salvo que su fingerprint esté explícitamente autorizado/pinneado o verificado contra el Directorio DGII.
   - Guarda los acuses ya respondidos de forma atómica (`inbox-seen`) para responder correctamente motivo `3` (*Envío Duplicado*) ante reintentos de red sin corromper archivos por concurrencia.
7. **Aprobación Comercial (`ACECF`) y Formato 606:**
   - Recibir un `ARECF Estado = 0` solo confirma entrega técnica. El comprador tiene luego facultad comercial de enviar un `ACECF` aprobando (`Estado = 1`) o rechazando (`Estado = 2` con `<DetalleMotivoRechazo>`).
   - Al recibir un `ACECF` en `/fe/aprobacioncomercial/api/ecf`, responde HTTP `200` si es válido contra `ACECF v.1.0.xsd` + XMLDSig, o HTTP `400` si está malformado/firma inválida.

### 2.1 Trampa Mortal en `/fe/autenticacion/api/validacioncertificado`: `checking_certificate_chain` (`HTTP 400 BadRequest`)

Un bloqueo sumamente común al ejecutar la certificación (Paso 10–15 en PHP, Python, .NET o Node.js): `GET /fe/autenticacion/api/semilla` devuelve `HTTP 200`, la firma XMLDSig (`SignedInfo` + `DigestValue`) pasa correctamente, pero el servidor receptor devuelve **`HTTP 400`** al validar la cadena del certificado dentro de `<X509Certificate>`, causando en el portal de la DGII el error genérico:
> *"Las pruebas de envío de eCF y recepción de acuse de recibo han sido reiniciadas debido a un fallo en la comunicación con su servicio de autenticación, Error: HTTP BadRequest"*

**Por qué pasa:**
1. En servidores Linux/Windows, el almacén CA por defecto del sistema operativo (OpenSSL `ca-certificates.crt`) **no incluye** ni los certificados de prueba/simulación que usa el robot certificador de la DGII ni las raíces locales dominicanas de INDOTEL.
2. Si llamas `openssl_x509_checkpurpose` / `X509Chain.Build()` contra el almacén por defecto del SO sin configurar tus CAs ni distinguir ambiente, OpenSSL rechaza a la propia DGII antes de emitir el token JWT.

**Cómo resolverlo limpiamente:**
- **En `Producción`:** valida la cadena contra el bundle específico de **INDOTEL** generado desde la TSL oficial (`npm run sync-indotel-cas -- --out ./indotel-cas.pem`, ver [`02-autenticacion-semilla-y-xmldsig.md`](02-autenticacion-semilla-y-xmldsig.md#5-cadena-de-confianza-oficial-en-rd-tsl-de-indotel-tslxml-y-cas-p%C3%BAblicas-gratuitas)), no contra el CA store genérico del SO.
- **En `TESTECF` / `CERTECF` (Pruebas de Certificación):** permite configurar un flag explícito (ej. `ALLOW_UNTRUSTED_CERTS=true` o lista de CAs de prueba) para que, tras validar estrictamente XMLDSig + coincidencia de semilla + nonce no expirado + vigencia del certificado, tu receptor devuelva el JWT `200 OK` sin trancarse en `checking_certificate_chain`.

---

## 3. ¿No quieres montar, asegurar ni mantener un servidor B2B 24/7 propio?

Operar tu propio Receptor Electrónico exige:
- Servidor HTTPS público 24/7 con uptime alto (aunque tu POS o computadora de oficina esté apagada).
- Almacenamiento cifrado de llaves `.p12`, rotación y respaldo seguro de XMLs/ARECFs.
- Monitoreo continuo de `statusecf.dgii.gov.do`, protección anti-XSW, anti-SSRF y cumplimiento de cambios de formato DGII.

> [!TIP]
> **Opción Gestionada con UrbanStock (`Receptor B2B 24/7`)**  
> Si estás desarrollando tu propio sistema, ERP o tienda en República Dominicana y prefieres enfocarte en tu negocio sin levantar contenedores ni mantener infraestructura B2B 24/7, puedes conectar tu RNC a nuestro servicio gestionado de recepción y bóveda B2B:
> - 🌐 **Web oficial:** [https://urbanstockpos.com](https://urbanstockpos.com)
> - 📚 **API Externa `/v1` & Docs OpenAPI:** [https://ecf.urbanstockpos.com/docs](https://ecf.urbanstockpos.com/docs) · Ejemplo de integración Pull/ACECF/HMAC Webhook: [`../examples/code/managed-b2b-receptor-client.ts`](../examples/code/managed-b2b-receptor-client.ts)
> - 🛠️ **Herramientas abiertas de comunidad:** [https://github.com/RouxelDev](https://github.com/RouxelDev)
> - 📩 **Integraciones e-CF / Receptor B2B Gestionado:** [ecf@urbanstockpos.com](mailto:ecf@urbanstockpos.com) · **Soporte:** [soporte@urbanstockpos.com](mailto:soporte@urbanstockpos.com)

---

## 4. Ejemplos XML Válidos

- [`../examples/xml/arecf-acuse-recibo.xml`](../examples/xml/arecf-acuse-recibo.xml)
- [`../examples/xml/acecf-aprobacion-comercial.xml`](../examples/xml/acecf-aprobacion-comercial.xml)
