# 📋 Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y este proyecto sigue [Semantic Versioning](https://semver.org/lang/es/).

## [1.1.0] - 2026-11-28

### Added
- **Sincronizador Oficial de CAs INDOTEL (`src/tslIndotel.ts` y CLI `npm run sync-indotel-cas`):** Parser ETSI TS 119 612 seguro (excluye `<Signature>`, `<ServiceHistory>`, hojas TSA `cA: false` y revocados/vencidos) que descarga `https://applin.indotel.gob.do/tsl/tsl.xml` y exporta un bundle PEM listo para Node.js, PHP/OpenSSL, Python y .NET.
- **Validación de Cadena X.509 en `verifyXmlSignature` (`src/xmlSigner.ts`):** Parámetro opcional `{ trustedCaPems, requireTrustedCa }` para validar certificados entrantes contra la TSL oficial de INDOTEL.
- **Sonda Completa `Semilla` en los 3 Ambientes (`src/cli/probeDgii.ts`):** Verifica `TESTECF`, `CERTECF` y `PROD` (`Semilla` pública sin API Key) y soporta `DGII_STATUS_API_KEY` en `statusecf.dgii.gov.do`.
- **Documentación de Campo sobre Trampas #20–#22 (`docs/01`, `02`, `05`, `09`, `12`):** Resolución exacta del error `HTTP 400 BadRequest` en `/validacioncertificado` (`checking_certificate_chain`), guía de repositorios gratuitos INDOTEL (incluyendo ruta vigente de DigiFirma frente al 404 heredado) y obtención de `Apikey` para `statusecf.dgii.gov.do`.

## [1.0.0] - 2026-11-26

### Added
- **12 Capítulos Técnicos Completos (`docs/01` a `docs/12`):** Arquitectura de ambientes (`TESTECF`/`CERTECF`/`PROD`), autenticación Semilla + XMLDSig C14N, reglas fiscales `E31`–`E47`, flujo dual `RFCE` (`E32 < RD$250k`), Receptor B2B 24/7 (`ARECF`/`ACECF`), Contingencia Modos 1, 2 (Serie B) y 3, anulaciones `E34` vs `ANECF`, Representación Impresa y QR, Certificación de 15 pasos, Reportes `606`/`607`/`608` + Padrón RNC, Puente IP Dominicana y catálogo de 19 errores comunes de la DGII.
- **15 Esquemas XSD Oficiales v1.0 (`schemas/`):** Esquemas íntegros de la DGII más normalización segura en memoria (`src/xsdValidator.ts`) para validadores W3C estrictos (`libxml2-wasm`).
- **Catálogos Estructurados (`catalogs/`):** 582 provincias/municipios/distritos (JSON y CSV), 62 unidades de medida, 17 monedas válidas, tipos de e-CF + Serie B y formas de pago/modificación/retención.
- **16 Ejemplos XML Firmados y Validados (`examples/xml/`):** Cobertura completa de `Semilla`, `E31`, `E32 >= 250k`, `RFCE 32 < 250k`, `E32` reemplazo Serie B (`CodigoModificacion=4`), `E33`, `E34`, `E41`, `E43`, `E44`, `E45`, `E46`, `E47`, `ARECF`, `ACECF` y `ANECF`.
- **Herramientas CLI y Librería de Referencia (`src/`):** `validate-xsd`, `sign-demo`, `validate-rnc` (Módulo 11 DGII + Luhn JCE) y `probe-dgii`.
- **Soporte Nativo para Agentes de IA:** `SKILL.md`, `AGENTS.md` y `llms.txt` listos para Google Antigravity, Claude Code, Cursor, Windsurf y Codex.
- **Estándares de Comunidad Open-Source y CI:** Guía de contribución (`CONTRIBUTING.md`), Código de Conducta (`CODE_OF_CONDUCT.md`), Política de Seguridad (`SECURITY.md`), plantillas interactivas de Issues y Pull Requests (`.github/`), hub para aportes multi-lenguaje (`examples/languages/README.md`) y validación continua en GitHub Actions (`.github/workflows/ci.yml`).
