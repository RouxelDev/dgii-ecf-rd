# 🤝 Guía de Contribución — `dgii-ecf-rd`

¡Gracias por tu interés en mejorar la documentación abierta y las herramientas de **Facturación Electrónica (e-CF) de República Dominicana**! 🇩🇴

Este repositorio nació para ahorrarle meses de prueba y error a toda la comunidad dominicana (desarrolladores independientes, startups, casas de software y agentes de IA). Toda mejora técnica verificada es bienvenida.

---

## 🌟 ¿Cómo puedes aportar?

1. **🚨 Documentar nuevas trampas o peculiaridades de la DGII:**
   - Diferencias no documentadas entre `TESTECF`, `CERTECF` y `ECF` (Producción).
   - Mensajes de rechazo confusos de la DGII y su causa raíz exacta.
   - Casos borde fiscales (`ISC`, propina legal, regímenes especiales `E44`, exportación `E46`, pagos al exterior `E47`, etc.).
2. **💻 Aportar ejemplos en otros lenguajes (`examples/languages/`):**
   - Implementaciones limpias y autocontenidas de firma **XMLDSig (`C14N 1.0` + `RSA-SHA256`)**, consumo de `Semilla` o generación de URL QR en **C# (.NET)**, **Python**, **PHP (Laravel)**, **Java**, **Go**, **Rust** o **Ruby**.
   - Consulta [`examples/languages/README.md`](examples/languages/README.md) para ver la estructura recomendada.
3. **📄 Nuevos ejemplos XML verificados (`examples/xml/`):**
   - Variantes reales de comprobantes multi-ítem, descuentos/recargos globales, subtotales informativos, retenciones parciales o casos del Set de Pruebas de Certificación.
   - Todo XML agregado debe pasar obligatoriamente `npm test` contra los 15 esquemas `.xsd` oficiales.
4. **📦 Actualización de catálogos (`catalogs/`) o correcciones de guías (`docs/`):**
   - Si la DGII publica una nueva versión de un XSD, tabla de municipios, unidades de medida o norma general, ayúdanos a mantener los JSON/CSV al día citando la fuente oficial.
5. **🤖 Mejoras para Agentes de IA (`SKILL.md` / `llms.txt`):**
   - Reglas o resúmenes que ayuden a *Antigravity, Claude Code, Cursor, Windsurf o Codex* a generar código más preciso al primer intento.

---

## 🔒 Regla de Oro de Seguridad (Cero Credenciales o Datos Reales)

> [!CAUTION]
> **NUNCA subas en un Issue, Commit o Pull Request:**
> - Certificados digitales reales (`.p12` / `.pfx` / `.pem` de contribuyentes o de DigiFirma / Cámara Santo Domingo / Viafirma).
> - Contraseñas de certificados, tokens JWT vivos, `Apikey` de `statusecf` ni credenciales de la Oficina Virtual (OFV).
> - XMLs reales de clientes o empresas con nombres, RNC/Cédulas privadas, montos comerciales confidenciales o `CodigoSeguridad` reales de producción.

Usa siempre datos ficticios (como `131000002` o certificados RSA efímeros generados en memoria con `npm run sign-demo`).

---

## 🛠️ Flujo de Trabajo para enviar un Pull Request

1. **Haz un Fork** de [`RouxelDev/dgii-ecf-rd`](https://github.com/RouxelDev/dgii-ecf-rd) y clónalo localmente:
   ```bash
   git clone https://github.com/<tu-usuario>/dgii-ecf-rd.git
   cd dgii-ecf-rd
   npm install
   ```
2. **Crea una rama descriptiva** para tu aporte:
   ```bash
   git checkout -b feat/ejemplo-firma-csharp
   # o fix/aclaracion-e47-retencion
   ```
3. **Realiza tus cambios respetando las convenciones del proyecto:**
   - **No modifiques los archivos dentro de `schemas/`** (deben permanecer idénticos a los `.xsd` publicados por la DGII; cualquier normalización para motores W3C vive en memoria en `src/xsdValidator.ts`).
   - Si agregas un nuevo capítulo en `docs/` o una nueva trampa en `docs/12-errores-comunes-y-trampas-dgii.md`, enlázalo también en `README.md`, `SKILL.md` y `llms.txt` si aplica.
   - Si agregas un archivo `.xml` en `examples/xml/`, asegúrate de validarlo con:
     ```bash
     npm run validate-xsd -- examples/xml/tu-nuevo-ejemplo.xml
     ```
4. **Ejecuta la suite completa de validación antes de hacer commit:**
   ```bash
   npm run build
   npm test
   ```
   *(GitHub Actions ejecutará automáticamente estos mismos comandos en tu Pull Request).*
5. **Usa mensajes de commit claros (Conventional Commits):**
   - `docs(e34): aclarar regla de ITBIS cuando han pasado mas de 30 dias`
   - `feat(examples): agregar ejemplo de firma C14N en Python con signxml`
   - `fix(catalogs): corregir nombre de distrito municipal en tabla 3`
6. **Envía tu Pull Request** hacia la rama `main` completando la plantilla de PR con evidencia de cómo verificaste el cambio (documentación oficial DGII, prueba en `TESTECF`/`CERTECF` o validación XSD).

---

## 💬 Contacto y Dudas

- ¿Encontraste un detalle técnico ambiguo en un PDF de la DGII? Abre un [**Issue**](https://github.com/RouxelDev/dgii-ecf-rd/issues).
- ¿Buscas integrar un **Receptor B2B 24/7 gestionado** o soporte empresarial? Escríbenos a [ecf@urbanstockpos.com](mailto:ecf@urbanstockpos.com) o [soporte@urbanstockpos.com](mailto:soporte@urbanstockpos.com).
