# 09. Proceso de Certificación (15 Pasos) y Sets de Pruebas DGII

> [!IMPORTANT]
> La DGII distingue **dos pistas oficiales** de certificación según los documentos *Proceso de Certificación para ser Emisor Electrónico* y *Proveedor de Servicios de FE Certificado*.

---

## 1. Pista Estándar (Emisor Directo) vs Proveedor Certificado

| Aspecto | Emisor Estándar (`NORMAL_15`) | Proveedor de Servicios FE Certificado |
| :--- | :--- | :--- |
| **Pasos en Portal DGII** | 15 pasos progresivos | Proceso ampliado multi-cliente |
| **Simulación en `CERTECF`** | **25 casos** obligatorios (`E31`, `E32`, `RFCE`, `E33`, `E34`, `E41`, `E43`, `E44`, `E45`, `E46`, `E47`) | **25 casos** + **11 formatos** adicionales de Representación Impresa |
| **Receptor B2B** | Exige validar tus URLs `/fe/...` recibiendo e-CFs de DGII y devolviendo `ARECF` + `ACECF` | Multi-tenant (soporte `/t/:rnc/fe/...` o dominios dedicados) |
| **Paso a `PROD` (`ecf`)** | Nunca habilites emisión en Producción sin haber completado Paso 2 (`>250k` Excel + ZIP), Paso 3 (`ACECF`) y los **25 casos** | Validación estricta adicional multi-empresa |

---

## 2. Reglas del Set de Pruebas (Los Casos Más Sensibles)

Al automatizar o preparar el Excel oficial de simulación (Paso 2 + Paso 4 de DGII):

1. **Secuencias estrictamente monotónicas:** No saltes e-NCF ni reutilices secuencias rechazadas; la DGII exige continuidad en los lotes de prueba.
2. **Caso `E41` (Compras) con Retención 100% ITBIS + ISR:** En las líneas de retención de los casos oficiales `E41`, verifica el cálculo exacto (`IndicadorAgenteRetencionoPercepcion = "1"`, `MontoITBISRetenido = 100%` del ITBIS cuando corresponde y `MontoISRRetenido`), sin descontarlo doblemente de totales incompatibles.
3. **`E33` vs `E34` sobre objetivos independientes:** En el set estándar de 25 casos, los comprobantes `E33` (Nota de Débito) y `E34` (Nota de Crédito) suelen modificar **facturas `E31` distintas** — verifica bien cuál `<NCFModificado>` apunta a cuál caso en la hoja de casos para no cruzar montos ni secuencias.
4. **`E34 > 30 días` (`IndicadorNotaCredito = "1"`):** El caso de prueba de devolución tardía (por ejemplo a **45 días**) debe garantizar que la diferencia entre `<FechaEmision>` del `E34` y `<FechaEmision>` de la factura referenciada sea estrictamente `> 30` días, con `<IndicadorNotaCredito>1</IndicadorNotaCredito>` y sin devolver ITBIS (`IndicadorFacturacion = "4"`).
5. **Estados válidos tras recepción DGII:** Tanto **`Aceptado` (código `1`)** como **`Aceptado Condicional` (código `4`)** son respuestas exitosas en recepción; solo el código `2` (`Rechazado`) falla el caso.
6. **Representación Impresa (Paso 5 — 11 PDFs `<= 10 MB` en ZIP):** Los PDFs generados para el set de validación deben incluir todos los tipos (`31`–`47`), mostrar códigos Tabla III legibles, respetar márgenes, QR funcional escaneable (con `FechaFirma` literal `:`) y pesar en conjunto menos del límite de carga del portal.

---

## 3. Verificación Post-Certificación antes de Activar `PROD`

Antes de cambiar tu sistema a `https://ecf.dgii.gov.do/ecf/...`:
- Verifica que tu RNC aparece publicado y activo en el **Directorio de Emisores Electrónicos** de Producción.
- Verifica que el endpoint público B2B registrado en el Directorio DGII apunta realmente a tu servidor HTTPS (`.../fe/recepcion/api/ecf`) y responde `<SemillaModel>` válido sin errores de SSL ni certificado vencido.
- Configura los rangos definitivos `E31..E47` autorizados para Producción en la OFV DGII (nunca mezcles rangos de `CERTECF` con Producción).

---

## 4. Diagnóstico Rápido: *"Fallo en la comunicación con su servicio de autenticación, Error: HTTP BadRequest"*

Si las pruebas automáticas de recepción (`ARECF` / `ACECF` en el portal DGII) fallan con ese mensaje exacto aunque `GET /semilla` y tus primeras pruebas manuales pasen:

1. **Cadena X.509 (`checking_certificate_chain`) contra OpenSSL del sistema:** la causa #1 cuando `GET /semilla` responde `200`, XMLDSig es válido y `POST /validacioncertificado` devuelve `400`. OpenSSL en Linux/PHP/.NET rechaza el certificado de certificación DGII porque no está en `ca-certificates` del SO. Verifica el motivo interno de tu etapa `checking_certificate_chain` y usa [`indotel-cas.pem`](02-autenticacion-semilla-y-xmldsig.md#5-cadena-de-confianza-oficial-en-rd-tsl-de-indotel-tslxml-y-cas-p%C3%BAblicas-gratuitas) en Producción y modo permisivo para CAs de prueba en `CERTECF` ([`05-receptor-b2b-arecf-acecf.md`](05-receptor-b2b-arecf-acecf.md#21-trampa-mortal-en-feautenticacionapivalidacioncertificado-checking_certificate_chain-http-400-badrequest)).
2. **Multipart `xml` vs `XML` y BOM UTF-8:** asegúrate de aceptar ambos nombres de campo en `multipart/form-data` y limpiar `\uFEFF` antes de `DOMDocument`/`DOMParser`.
3. **Semilla alterada por re-serialización:** si tu servidor firma con `C14N` sobre DOM mutado o verifica sin preservar `<SemillaModel>`, compara exactamente los bytes canonizados de `<SignedInfo>`.
