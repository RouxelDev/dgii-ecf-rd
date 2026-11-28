<div align="center">

# 🇩🇴 DGII e-CF RD — Guía Técnica Completa, XSDs, Catálogos & AI Skill

**El manual técnico abierto que le hacía falta al ecosistema de Facturación Electrónica de República Dominicana (Ley 32-23 & Decreto 587-24).**  
Diseñado tanto para **desarrolladores humanos** como para **Agentes de IA** (*Antigravity, Claude Code, Cursor, Windsurf, Codex*).

[![CI Validation](https://img.shields.io/github/actions/workflow/status/RouxelDev/dgii-ecf-rd/ci.yml?branch=main&style=for-the-badge&label=XSD%20%2B%20XMLDSig%20CI)](https://github.com/RouxelDev/dgii-ecf-rd/actions/workflows/ci.yml)
[![DGII e-CF v1.0](https://img.shields.io/badge/DGII-e--CF%20v1.0-003876?style=for-the-badge)](https://dgii.gov.do)
[![Ley 32-23](https://img.shields.io/badge/Marco%20Legal-Ley%2032--23%20%7C%20Dec.%20587--24-CE1126?style=for-the-badge)](docs/01-arquitectura-y-ambientes.md)
[![15 XSD Oficiales](https://img.shields.io/badge/XSD%20Oficiales-15%20Esquemas-2E7D32?style=for-the-badge)](schemas/)
[![16 XMLs Verificados](https://img.shields.io/badge/Ejemplos%20XML-16%2F16%20Validados-1565C0?style=for-the-badge)](examples/xml/)
[![AI Skill Ready](https://img.shields.io/badge/AI%20Agent-Skill%20%2B%20llms.txt-7B1FA2?style=for-the-badge)](SKILL.md)
[![PRs Welcome](https://img.shields.io/badge/PRs-Bienvenidos-00897B?style=for-the-badge)](CONTRIBUTING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-F9A825?style=for-the-badge)](LICENSE)

[📚 Guías Técnicas](#-guías-técnicas-completas-12-capítulos) • [🤖 Usar como Skill de IA](#-úsalo-como-skill-para-tu-agente-de-ia) • [⚡ Herramientas CLI](#-herramientas-cli-incluidas) • [📦 Catálogos y XMLs](#-esquemas-xsd-catálogos-y-ejemplos-xml) • [🤝 Contribuir](#-cómo-contribuir-a-la-comunidad) • [🏢 Receptor B2B 24/7](#-no-quieres-montar-ni-mantener-un-receptor-b2b-247)

</div>

---

## 🎯 ¿Por qué existe este repositorio?

Implementar la **Facturación Electrónica de la DGII** desde cero suele tomar meses de prueba y error porque la documentación oficial está dispersa en decenas de PDFs y deja **brechas críticas de implementación real**: errores silenciosos de canonicalización **XMLDSig (`<Comprador/>`)**, diferencias ocultas entre **`TESTECF` y `CERTECF`**, el problema del **`%3A` en `FechaFirma` del Código QR**, reemplazos **Serie B (`B02 < RD$250k` sin `<RFCE>`)**, delegados personales con Cédula de 11 dígitos, o bugs internos en los propios archivos `.xsd` oficiales bajo validadores W3C estrictos.

Este repositorio centraliza **todo ese conocimiento verificado en producción**, junto con **15 esquemas `.xsd`**, **catálogos JSON/CSV limpios**, **16 XMLs firmados y validados**, **herramientas CLI listas para usar** y un **`SKILL.md` + `llms.txt`** para que cualquier desarrollador o agente de IA construya integraciones 100% conformes en horas en lugar de meses.

---

## 🔄 Arquitectura General del Ecosistema e-CF

```mermaid
flowchart TB
    POS["🧾 Tu Sistema POS / ERP / App"] -->|"1. Valida RNC Mod11 / XSD"| VAL["🛠️ dgii-ecf-rd (XMLDSig C14N + XSD)"]
    VAL -->|"2. Semilla + JWT + e-CF / RFCE"| DGII["🏛️ DGII (testecf / certecf / ecf)"]
    POS -.->|"Si VPS tiene bloqueo Geo-IP"| BRIDGE["🌉 Puente Nativo en RD (.exe / .apk)"]
    BRIDGE -->|"Relevo seguro sin exponer .p12"| DGII
    POS -->|"3. Entrega B2B (E31, E33, E34, E44, E45)"| BUYER["🏢 Receptor B2B Comprador (/fe/...)"]
    BUYER -->|"4. ARECF (0/1) + ACECF (1/2)"| DGII
    POS -.->|"Opcional: sin servidor propio"| HUB["☁️ Receptor B2B Gestionado UrbanStock 24/7"]
```

---

## 📚 Guías Técnicas Completas (12 Capítulos)

| # | Guía | Qué cubre exactamente |
| :---: | :--- | :--- |
| **01** | 🌐 [**Arquitectura y Ambientes**](docs/01-arquitectura-y-ambientes.md) | `TESTECF` vs `CERTECF` vs `PROD`, matriz real de capacidades (endpoints deshabilitados en `CERTECF`), `statusecf` (`Apikey`), Keep-Alive TLSv1.2 y headers multipart `text/xml`. |
| **02** | 🔐 [**Autenticación Semilla y XMLDSig**](docs/02-autenticacion-semilla-y-xmldsig.md) | Flujo `Semilla` -> JWT, firma **W3C C14N Inclusivo + RSA-SHA256**, bug `<Comprador/>`, lectura `.p12` por módulo RSA, delegados (11 dígitos) y **TSL oficial de CAs INDOTEL**. |
| **03** | 📄 [**Tipos de e-CF (`E31`–`E47`) y Reglas Fiscales**](docs/03-tipos-ecf-y-reglas-fiscales.md) | Tabla maestra completa, desglose `INCLUSIVE`, `IndicadorMontoGravado`, `E46` tasa cero (`3`), `E44` (`RNCComprador` opcional), `E41`/`E47` retenciones, `E34 > 30d`, Norma 10-07 e ISC. |
| **04** | ⚡ [**RFCE (`E32 < RD$250,000`)**](docs/04-rfce-consumo-menor-250k.md) | Flujo dual (`<ECF>` local + `<RFCE>` en `fc.dgii.gov.do`), extracción de `CodigoSeguridadeCF`, `ConsultaTimbreFC`, `ConsultaRFCE` y excepción obligatoria para reemplazos Serie B. |
| **05** | 🤝 [**Receptor B2B 24/7 (`ARECF` y `ACECF`)**](docs/05-receptor-b2b-arecf-acecf.md) | Implementación `/fe/...`, compatibilidad `xml`/`XML` + `bearer` + `Accept` XML/JSON + `mensaje`/`mensajes`, motivos `ARECF` (`1`–`4`), `ACECF`, seguridad multi-tenant y opción gestionada. |
| **06** | 🛡️ [**Contingencia Modos 1, 2 (Serie B) y 3**](docs/06-contingencia-modos-1-2-3-y-serie-b.md) | Modo 1 offline 72h (sin `IndicadorEnvioDiferido`), Modo 2 Serie B (`B01`/`B02`/`B14`/`B15`, `B02` sin vencimiento, reemplazo 30d `CodigoModificacion=4` con `<ECF>` completo sin B2B) y Modo 3 Outbox. |
| **07** | ↩️ [**Anulaciones (`E34` vs `ANECF`) y Cambios POS**](docs/07-anulaciones-e34-anecf-y-cambios-pos.md) | Diferencia fiscal estricta `E34` vs `ANECF`, plazo de 30 días (Reg. 293-11), retención de ganancia, vales térmicos `FormaPago = 7`, cambios de mercancía y reconciliación Serie B. |
| **08** | 🖨️ [**Representación Impresa (RI) y Código QR**](docs/08-representacion-impresa-y-qr.md) | Construcción URL QR exacta (`FechaFirma` con `:` literal), PDF Carta multipágina (QR en páginas `1..N`), márgenes `20mm`, ESC/POS Bluetooth `0x04` (`58mm`/`80mm`) y leyendas oficiales. |
| **09** | 🏆 [**Certificación (15 Pasos) y Set de Pruebas**](docs/09-certificacion-15-pasos-y-set-pruebas.md) | Pista Emisor Estándar (25 casos) vs Proveedor Certificado (11 formatos RI), casos críticos (`E41` 100%, `E33 != E34`, `E34 45d`), delegación OFV y checklist pre-Producción. |
| **10** | 📊 [**Reportes `606`/`607`/`608` y Padrón RNC**](docs/10-reportes-606-607-608-y-padron-rnc.md) | Algoritmo matemático Módulo 11 (RNC) y Luhn Mod 10 (Cédula), reglas anti-duplicados desde buzón B2B en `606`, exclusión de anulados y consulta veloz de padrón. |
| **11** | 🌉 [**Bypass Geo-IP VPS y Puente IP Dominicana**](docs/11-puente-ip-dominicana-y-arquitectura-cloud.md) | Arquitectura segura para backends Cloud fuera de RD (`.exe` / `.apk` como puente sin exponer el `.p12`), arrendamiento multi-terminal y allowlist anti-SSRF. |
| **12** | 🚨 [**22 Errores Comunes y Trampas DGII**](docs/12-errores-comunes-y-trampas-dgii.md) | La lista definitiva de fallos reales que rompen integraciones (incluyendo los **3 bugs `.xsd`**, **`checking_certificate_chain`** HTTP 400, TSL INDOTEL y `statusecf`). |

---

## 🤖 Úsalo como Skill para tu Agente de IA

Este repositorio incluye [`SKILL.md`](SKILL.md), [`AGENTS.md`](AGENTS.md) y [`llms.txt`](llms.txt) listos para que tu asistente de programación tenga contexto exacto sobre facturación electrónica dominicana y valide los XML contra XSD reales antes de entregarte código.

### 1. Google Antigravity
Clona o copia este repositorio como Skill global o de workspace:
```bash
# Opción A: Skill dentro de tu proyecto
git clone https://github.com/RouxelDev/dgii-ecf-rd.git .agents/skills/dgii-ecf-rd

# Opción B: Skill global disponible en todos tus proyectos (Linux/macOS)
git clone https://github.com/RouxelDev/dgii-ecf-rd.git ~/.gemini/config/skills/dgii-ecf-rd
```
*(En Windows: `%USERPROFILE%\.gemini\config\skills\dgii-ecf-rd`)*

### 2. Claude Code / Cursor / Windsurf / Codex
- **Claude Code:** Clónalo en `~/.claude/skills/dgii-ecf-rd` o agrega `@dgii-ecf-rd/SKILL.md` en tu `CLAUDE.md`.
- **Cursor / Windsurf:** Referencia `SKILL.md` o `llms.txt` en `.cursorrules` / `.windsurfrules`, o añádelo como carpeta de documentación indexada.
- **ChatGPT / API / Agentes web:** Apunta a la URL raw de [`llms.txt`](llms.txt) y [`SKILL.md`](SKILL.md).

---

## ⚡ Herramientas CLI Incluidas

Requiere **Node.js >= 20**. Instala y compila una sola vez:

```bash
git clone https://github.com/RouxelDev/dgii-ecf-rd.git
cd dgii-ecf-rd
npm install
npm run build
```

| Comando | Qué hace |
| :--- | :--- |
| `npm test` | Valida los **16 XMLs** contra los 15 XSD, firmas XMLDSig, URLs QR, RNC/Cédula e integridad de los catálogos. |
| `npm run validate-xsd -- examples/xml/e31-credito-fiscal.xml` | Valida cualquier XML propio contra el esquema oficial DGII usando `libxml2-wasm`. |
| `npm run sign-demo` | Genera un cert efímero, firma un `E31` con C14N + RSA-SHA256, valida XSD y muestra su `CodigoSeguridad` + URL QR. |
| `npm run validate-rnc -- 131000002 00100000009` | Verifica RNC (Módulo 11 DGII) o Cédula (Luhn Mod 10 JCE) al instante. |
| `npm run sync-indotel-cas -- --out indotel-cas.pem` | Descarga la **TSL oficial de INDOTEL** (`tsl.xml`), filtra solo CAs vigentes y exporta el bundle PEM listo para OpenSSL/Node/PHP. |
| `npm run probe-dgii` | Verifica `Semilla` en vivo (`testecf`, `certecf`, `ecf`), headers CORS y `statusecf.dgii.gov.do`. |
| `npx tsx examples/code/quickstart-sign-and-validate.ts` | Ejecuta el ejemplo TypeScript completo de principio a fin. |

---

## 📦 Esquemas XSD, Catálogos y Ejemplos XML

- 📂 [**`schemas/`**](schemas/) — Los **15 archivos `.xsd` oficiales v1.0** descargados de la DGII sin alteraciones (`Semilla`, `e-CF 31..47`, `RFCE 32`, `ARECF`, `ACECF`, `ANECF`).
  > **Tip técnico:** Los originales `e-CF 31 v.1.0.xsd`, `ACECF v.1.0.xsd` y `RFCE 32 v.1.0.xsd` tienen 3 peculiaridades que fallan en compiladores W3C estrictos como `libxml2`. Mira cómo las normalizamos en memoria sin tocar los `.xsd` en [`src/xsdValidator.ts`](src/xsdValidator.ts).
- 📂 [**`catalogs/`**](catalogs/) — Datos estructurados listos para importar en BD/frontend:
  - [`tabla3-provincias-municipios.json`](catalogs/tabla3-provincias-municipios.json) y [`.csv`](catalogs/tabla3-provincias-municipios.csv): **582** códigos geográficos oficiales.
  - [`unidades-medida.json`](catalogs/unidades-medida.json): **62** unidades oficiales (`UnidadMedidaType`).
  - [`monedas-validas.json`](catalogs/monedas-validas.json): **17** códigos de moneda aceptados en `<OtraMoneda>`.
  - [`tipos-ecf-y-serie-b.json`](catalogs/tipos-ecf-y-serie-b.json) y [`formas-pago-y-codigos.json`](catalogs/formas-pago-y-codigos.json).
- 📂 [**`examples/xml/`**](examples/xml/) — **16 XMLs firmados y validados** cubriendo todos los tipos: `semilla`, `e31`, `e32 > 250k`, `rfce 32 < 250k`, `e32 reemplazo Serie B (mod 4)`, `e33`, `e34`, `e41`, `e43`, `e44`, `e45`, `e46`, `e47`, `arecf`, `acecf` y `anecf`.
- 📂 [**`examples/languages/`**](examples/languages/) — Espacio abierto para ejemplos verificados de la comunidad en **C# (.NET)**, **Python**, **PHP**, **Java** y **Go**.

---

## 🤝 Cómo Contribuir a la Comunidad

¡Este proyecto está estructurado para recibir aportes de toda la comunidad tecnológica dominicana! Cada Pull Request ejecuta validación automática contra los 15 XSD oficiales mediante **GitHub Actions**.

- 📖 Lee la [**Guía de Contribución (`CONTRIBUTING.md`)**](CONTRIBUTING.md) antes de enviar cambios.
- 🌐 ¿Trabajas en **C# (.NET), Python, PHP, Java o Go**? Aporta un ejemplo de firma C14N o generación QR en [`examples/languages/`](examples/languages/README.md).
- 🚨 ¿Descubriste una trampa o error nuevo de la DGII en `TESTECF` / `CERTECF` / `PROD`? Repórtalo con nuestra [plantilla de Issue](https://github.com/RouxelDev/dgii-ecf-rd/issues/new/choose).
- 🛡️ Revisa nuestra [**Política de Seguridad (`SECURITY.md`)**](SECURITY.md) y el [**Código de Conducta (`CODE_OF_CONDUCT.md`)**](CODE_OF_CONDUCT.md). *(Recuerda: nunca subas archivos `.p12` reales ni datos fiscales privados).*

---

## 🏢 ¿No quieres montar ni mantener un Receptor B2B 24/7?

Por **Ley 32-23**, todo Emisor Electrónico debe operar también un **Receptor Electrónico HTTPS disponible 24/7** (`/fe/autenticacion/...`, `/fe/recepcion/...`, `/fe/aprobacioncomercial/...`) para recibir comprobantes de suplidores, emitir acuses `ARECF` al instante, validar firmas/delegados y resguardar XMLs aunque el equipo del negocio esté apagado.

Si prefieres **no levantar contenedores, mantener certificados, vigilar caídas ni lidiar con compatibilidad B2B entre proveedores**, puedes integrar tu proyecto o empresa directamente con nuestra infraestructura gestionada:

- ☁️ **Receptor B2B 24/7 y Bóveda Gestionada — UrbanStock:** [https://urbanstockpos.com](https://urbanstockpos.com)
- 📚 **API Externa `/v1` & Documentación OpenAPI:** [https://ecf.urbanstockpos.com/docs](https://ecf.urbanstockpos.com/docs) · Ejemplo cliente TypeScript: [`examples/code/managed-b2b-receptor-client.ts`](examples/code/managed-b2b-receptor-client.ts)
- 🌐 **Ecosistema abierto y herramientas de comunidad (Validador DGII, Memory Skill, etc.):** [https://github.com/RouxelDev](https://github.com/RouxelDev)
- 📩 **Integraciones e-CF / Receptor B2B Gestionado:** [ecf@urbanstockpos.com](mailto:ecf@urbanstockpos.com)
- 🛠️ **Soporte Técnico General:** [soporte@urbanstockpos.com](mailto:soporte@urbanstockpos.com)

---

## 📜 Licencia y Atribución

- Código fuente, guías, utilidades CLI, catálogos derivados y documentación bajo licencia [**MIT**](LICENSE).
- Los esquemas XSD oficiales (`schemas/`) y definiciones normativas pertenecen a la **Dirección General de Impuestos Internos (DGII)** de República Dominicana (`https://dgii.gov.do`).
- Si te ahorró semanas de dolor de cabeza certificar e-CF en RD, ¡deja una ⭐ en el repo y comparte las mejoras vía Pull Request!
