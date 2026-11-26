# 10. Reportes Contables DGII (`606`, `607`, `608`) y Padrón RNC

> [!NOTE]
> Aunque los e-CF se transmiten en tiempo real a la DGII, la consistencia contable de tu ERP/POS requiere cuadrar correctamente los **Formatos de Envío de Datos `606` (Compras), `607` (Ventas) y `608` (Comprobantes Anulados)** además de validar RNC/Cédulas locales antes de facturar.

---

## 1. Validación Local de RNC y Cédula (Módulo 11 y Luhn)

Antes de enviar una venta `E31`, `E41` o `E45`, valida matemáticamente el identificador para detectar errores de digitación en caja en `< 1 ms`:

- **RNC (9 dígitos) — Módulo 11 oficial DGII:**  
  Pesos sobre los primeros 8 dígitos: **`[7, 9, 8, 6, 5, 4, 3, 2]`**.  
  `rem = sum % 11` -> dígito esperado: `rem === 0 ? 2 : rem === 1 ? 1 : 11 - rem`.
- **Cédula (11 dígitos) — Luhn (Módulo 10) oficial JCE:**  
  Duplicar dígitos en posiciones impares (`i % 2 === 1`), restar `9` si `> 9`, verificar `(10 - (sum % 10)) % 10 === digit[10]`.
- **Anti-spam obvio:** Rechazar cadenas de dígitos repetidos (`111111111`, `00000000000`).

Pruébalo directo desde terminal con nuestro CLI:
```bash
npm run validate-rnc -- 131000002 00100000009
```
Código fuente limpio en [`../src/rncValidator.ts`](../src/rncValidator.ts).

---

## 2. Reglas Clave en Reportes `606`, `607` y `608`

### Formato `606` (Compras de Bienes y Servicios)
- Integra tanto compras tradicionales (`B01`/`B11`...) como **`e-CF` recibidos (`E31` B2B aprobados por `ACECF Estado=1`)** y comprobantes emitidos de gastos (**`E41`** Compras informales, **`E43`** Gastos Menores, **`E47`** Pagos al Exterior).
- **Regla anti-duplicados:** Si un gasto ya fue enviado o enlazado desde el buzón B2B recibido (`ACECF`), valida que no se duplique por `(RNC_Emisor, NCF)`.
- **Exclusión de anulados:** Gastos con estado anulado (`VOIDED`) **nunca** deben sumarse al total reportado del `606`.
- **`TipoId`:** `"1"` si RNC (9 dígitos), `"2"` si Cédula (11 dígitos), `"3"` si Pasaporte / Exterior (solo casos aplicables).

### Formato `607` (Ventas de Bienes y Servicios)
- Incluye todas las facturas válidas del periodo (`E31`, `E32`, `E33`, `E34`, `E44`, `E45`, `E46` y `B01`/`B02`/`B14`/`B15` si hubo contingencia Serie B), **excluyendo ventas anuladas** (`VOIDED` / `CANCELLED`), o reflejando la `E34` correspondiente sin inflar ingresos ni ITBIS.
- Aísla el **desglose exacto por forma de pago**: Efectivo, Cheque/Transferencia/Depósito, Tarjeta, Crédito, Bonos/Certificados, Permuta y Otras formas.
- **Formato `RNC_Cedula` y `NCF_Modificado`:** Para `E33` y `E34`, `<NCFModificado>` es obligatorio y debe coincidir con la factura afectada.

### Formato `608` (Comprobantes Anulados)
- Reporta los comprobantes anulados/descartados sin efecto comercial cuando aplique según reglas de emisión y secuencias (`ANECF` / anulaciones Serie B antes de reemplazo o comprobantes tradicionales anulados), indicando el `TipoAnulacion` oficial (`01`..`10`).

---

## 3. Consulta del Padrón RNC de la DGII

- La DGII publica un padrón masivo en formato comprimido (`.zip`/CSV con codificación Latin-1 / Windows-1252).
- Recomendación de arquitectura para sistemas SaaS / multi-caja: mantén un microservicio o índice PostgreSQL (`pg_trgm` + B-Tree sobre RNC) sincronizado periódicamente para autocompletar razón social y estado (`ACTIVO` / `SUSPENDIDO` / `DADO DE BAJA`) en caja en `< 20ms` con caché LRU, haciendo fallback elegante a validación matemática local (Módulo 11 / Luhn) si la red externa está caída.
