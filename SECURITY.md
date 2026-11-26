# 🛡️ Política de Seguridad (`SECURITY.md`)

## Versiones Soportadas

Las herramientas de referencia, validadores XSD, ejemplos de firma XMLDSig y guías de seguridad de este repositorio se mantienen activamente sobre la rama principal (`main`):

| Versión | Soportada |
| :--- | :---: |
| `1.x` (`main`) | ✅ Sí |
| `< 1.0` | ❌ No |

---

## 🚨 Reporte Responsable de Vulnerabilidades

Si descubres una vulnerabilidad de seguridad en cualquiera de las utilidades de este repositorio (`src/xmlSigner.ts`, `src/xsdValidator.ts`, ejemplos de validación XMLDSig, prevención de **XML Signature Wrapping (XSW)**, **XXE**, o manejo de certificados `.p12`), **por favor NO abras un Issue público de inmediato**.

Envía el reporte de forma privada a:

- 📩 **[soporte@urbanstockpos.com](mailto:soporte@urbanstockpos.com)** (con copia opcional a **[ecf@urbanstockpos.com](mailto:ecf@urbanstockpos.com)**)
- **Asunto sugerido:** `[SECURITY dgii-ecf-rd] Descripción breve del hallazgo`

### ¿Qué incluir en el reporte?
1. Archivo y líneas exactas afectadas (por ejemplo, `src/xmlSigner.ts`).
2. Explicación técnica del vector (ej. bypass de firma C14N, inyección de entidades XML, SSRF en receptor B2B, etc.).
3. Pasos mínimos o payload XML de prueba (usando certificados efímeros de prueba, nunca certificados reales).

Responderemos acusando recibo en un plazo máximo de **48 horas** y publicaremos el parche junto con el crédito correspondiente (si deseas ser acreditado).

---

## ⚠️ Advertencia Crítica para Usuarios de Facturación Electrónica

1. **Nunca compartas tu archivo `.p12` / `.pfx` real ni su clave privada** al pedir ayuda en Issues o Pull Requests. Si por accidente subiste un certificado o token real a un repositorio público (tuyo o un fork), **revócalo inmediatamente** ante tu entidad certificadora (DigiFirma, Cámara de Comercio de Santo Domingo o Viafirma) y en la Oficina Virtual (OFV) de la DGII.
2. **Deshabilita siempre la resolución de entidades externas (`DOCTYPE` / `XXE`)** en cualquier parser XML que expongas en tus endpoints públicos de Receptor B2B (`/fe/recepcion/api/ecf` y `/fe/aprobacioncomercial/api/ecf`).
3. **Verifica siempre que el nodo `<Signature>` firmado cubra la raíz del documento (`URI=""`)** y tenga exactamente un elemento `<Signature>` en la raíz para prevenir ataques de *XML Signature Wrapping (XSW)*. Consulta [`docs/02-autenticacion-semilla-y-xmldsig.md`](docs/02-autenticacion-semilla-y-xmldsig.md) y [`docs/05-receptor-b2b-arecf-acecf.md`](docs/05-receptor-b2b-arecf-acecf.md).
