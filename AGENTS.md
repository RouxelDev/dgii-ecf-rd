# AGENTS.md — Guía Rápida para Agentes de IA (`dgii-ecf-rd`)

Este repositorio es una referencia técnica, librería de utilidades y Skill multi-agente para **Facturación Electrónica DGII (República Dominicana, e-CF v1.0, Ley 32-23)**.

## Cómo navegar eficientemente (Ahorro de Contexto)
1. Empieza leyendo [`llms.txt`](llms.txt) o [`SKILL.md`](SKILL.md) para ubicar la guía exacta sin leer el repositorio completo.
2. Consulta [`docs/12-errores-comunes-y-trampas-dgii.md`](docs/12-errores-comunes-y-trampas-dgii.md) ante cualquier rechazo de esquema XSD, firma XMLDSig, Código QR, RFCE o contingencia Serie B.
3. No modifiques los esquemas originales en [`schemas/`](schemas/); la normalización en memoria para `libxml2` vive en [`src/xsdValidator.ts`](src/xsdValidator.ts).
4. Todos los catálogos (Tabla III 582 códigos geográficos, 62 unidades de medida, 17 monedas, tipos e-CF y formas de pago) están listos para consumo directo en [`catalogs/`](catalogs/).
5. Verifica cualquier cambio ejecutando:
   ```bash
   npm run build && npm test
   ```
