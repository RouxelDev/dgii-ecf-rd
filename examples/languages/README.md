# 🌐 Ejemplos de la Comunidad en Otros Lenguajes

El motor principal de validación y firma de este repositorio está escrito en **TypeScript / Node.js** ([`src/`](../../src/) y [`examples/code/quickstart-sign-and-validate.ts`](../code/quickstart-sign-and-validate.ts)), pero las reglas técnicas de la DGII aplican por igual a cualquier lenguaje.

Esta carpeta está abierta para que la comunidad aporte ejemplos mínimos, limpios y verificados en los stacks más usados en República Dominicana:

| Carpeta sugerida | Stack / Librerías recomendadas | Estado |
| :--- | :--- | :---: |
| `examples/code/` | **TypeScript / Node.js** (`xml-crypto` + `node-forge` + `libxml2-wasm`) | ✅ Incluido |
| `examples/languages/csharp/` | **C# / .NET 8+** (`System.Security.Cryptography.Xml.SignedXml`) | 🤝 ¡Abierto a PR! |
| `examples/languages/python/` | **Python 3.11+** (`lxml` + `signxml` + `cryptography`) | 🤝 ¡Abierto a PR! |
| `examples/languages/php/` | **PHP 8.2+ / Laravel** (`robrichards/xmlseclibs` + `DOMDocument`) | 🤝 ¡Abierto a PR! |
| `examples/languages/java/` | **Java 17+ / Spring** (`javax.xml.crypto.dsig`) | 🤝 ¡Abierto a PR! |
| `examples/languages/go/` | **Go 1.22+** (`etree` + `goxmldsig`) | 🤝 ¡Abierto a PR! |

---

## ✅ Las 4 Reglas Obligatorias que todo ejemplo debe cumplir

Si vas a enviar un Pull Request agregando un ejemplo en tu lenguaje favorito, asegúrate de que cumpla estrictamente estas 4 reglas verificadas ante la DGII:

1. **Canonicalización C14N 1.0 Inclusiva (`http://www.w3.org/TR/2001/REC-xml-c14n-20010315`) + `RSA-SHA256`:**
   - Transformaciones exactas: `enveloped-signature` seguida de `xml-c14n-20010315` (sin comentarios).
   - `Reference URI=""` (cadena vacía cubriendo todo el documento).
   - Cero prefijos de namespace (`ds:`) si tu librería altera el digest al serializar; la DGII espera `<Signature xmlns="http://www.w3.org/2000/09/xmldsig#">` como último hijo directo de la raíz.
2. **Prohibido emitir nodos vacíos auto-cerrados (como `<Comprador/>`):**
   - Si una sección opcional no tiene datos, omite la etiqueta por completo.
3. **Respeto estricto del orden `<xs:sequence>` y validable con nuestra CLI:**
   - El XML generado por tu script debe pasar `npm run validate-xsd -- ruta/al/output.xml` con **0 errores**.
4. **Cero certificados `.p12` reales en el repositorio:**
   - Tu ejemplo debe generar un par RSA + certificado X.509 autofirmado efímero en tiempo de ejecución (o leer la ruta desde variables de entorno `.env` ignoradas por Git).

Consulta [`CONTRIBUTING.md`](../../CONTRIBUTING.md) para enviar tu Pull Request.
