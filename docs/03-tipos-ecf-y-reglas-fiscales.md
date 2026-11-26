# 03. Tipos de e-CF (`E31`–`E47`) y Reglas Fiscales Críticas

> [!NOTE]
> Catálogo completo exportado en [`../catalogs/tipos-ecf-y-serie-b.json`](../catalogs/tipos-ecf-y-serie-b.json) y tabla de códigos en [`../catalogs/formas-pago-y-codigos.json`](../catalogs/formas-pago-y-codigos.json).

---

## 1. Tabla Maestra de los 10 e-CF Oficiales

| Código | Nombre Oficial | `RNCComprador` | `FechaVencimientoSecuencia` | ITBIS permitido | B2B Receptor |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **E31** | Factura de Crédito Fiscal Electrónica | **Obligatorio** (9 u 11 díg.) | **Obligatorio** | Sí (18%, 16%, Exento) | Sí |
| **E32** | Factura de Consumo Electrónica | Opcional (< RD$250k) / **Oblig. >= RD$250k** | ❌ **No lleva** | Sí | No* |
| **E33** | Nota de Débito Electrónica | Según referenciado | **Obligatorio** | Sí | Sí |
| **E34** | Nota de Crédito Electrónica | Según referenciado | ❌ **No lleva** | Condicional (`<= 30 días`) | Sí |
| **E41** | Compras Electrónicas | **Obligatorio** | **Obligatorio** | Sí + **Retenciones** | No |
| **E43** | Gastos Menores Electrónicos | ❌ No aplica | **Obligatorio** | ❌ Siempre `4` (Exento) | No |
| **E44** | Regímenes Especiales | Opcional en XSD (`RazonSocial` **oblig.**) | **Obligatorio** | ❌ Siempre `4` (Exento) | Sí |
| **E45** | Gubernamental | **Obligatorio** | **Obligatorio** | Sí (o retención estado) | Sí |
| **E46** | Exportaciones | Opcional (`RazonSocial` **oblig.**) | **Obligatorio** | Tasa cero **`3`** (¡NO `4`!) | No |
| **E47** | Pagos al Exterior | ❌ No lleva `<Comprador>` | **Obligatorio** | ❌ `4` (Exento) + **ISR Ret.** | No |

*\*Nota sobre E32: Salvo acuerdo B2B o el caso de reemplazo de Serie B (ver guía 06), la DGII recibe consumo estándar sin envío B2B.*

---

## 2. Reglas Fiscales Donde Más Fallan las Integraciones

### 2.1 `IndicadorMontoGravado` (`0` vs `1`) y Norma General 10-07
- En `e-CF`, los campos `<PrecioUnitarioItem>` y `<MontoItem>` normalmente van **netos de ITBIS** (sin incluir el 18%/16%), con `<IndicadorMontoGravado>0</IndicadorMontoGravado>`.
- **Únicamente** cuando aplica `IndicadorNorma1007 = "1"` en descuentos/recargos y envías precios con ITBIS incluido dentro del XML, `<IndicadorMontoGravado>` debe coincidir en **`1`**.
- **Regla POS en RD (`INCLUSIVE`):** Si tu tienda cobra al consumidor final `RD$ 1,200.00` ITBIS incluido y quieres emitir e-CF estándar (`IndicadorMontoGravado = 0`), debes desglosar en el XML:
  - `PrecioUnitarioItem = 1200 / 1.18 = 1016.9492` (hasta 4 decimales permitidos en XSD)
  - `MontoItem = 1016.95`
  - `MontoGravadoTotal = 1016.95`, `TotalITBIS = 183.05`, `MontoTotal = 1200.00`.

### 2.2 `E46` (Exportaciones) usa Tasa Cero (`3`), NO Exento (`4`)
- Según nota al pie #51 del *Formato Comprobante Fiscal Electrónico v1.0*, los bienes gravados exportados en un **`E46`** deben marcarse con `<IndicadorFacturacion>3</IndicadorFacturacion>` (`MontoGravadoTotal` + `MontoGravadoI3`, `ITBIS3 = 0`, `TotalITBIS3 = 0.00`), **nunca** como `4` (`MontoExento`).
- Solo van en `0` aquellos ítems no facturables.

### 2.3 `E44` (Regímenes Especiales)
- En [`e-CF 44 v.1.0.xsd`](../schemas/e-CF%2044%20v.1.0.xsd), `<RNCComprador>` tiene `minOccurs="0"`, mientras que `<RazonSocialComprador>` es obligatorio (`minOccurs="1"`). No bloquees ventas `E44` exigiendo RNC si el cliente tiene entidad extranjera o razón social especial autorizada.
- Todos los ítems facturables en `E44` deben tener `IndicadorFacturacion = "4"` (salvo `"0"` no facturable).
- **Trampa ISC:** En `E44` no están permitidos códigos de impuestos adicionales `> 005`.

### 2.4 `E47` (Pagos al Exterior)
- `<IndicadorBienoServicio>` debe ser **`2` (Servicio)**.
- No incluir etiqueta `<Comprador/>` ni `<IndicadorMontoGravado>` a nivel de documento; siempre `IndicadorFacturacion = "4"`.
- Suele acompañarse de `<Retencion>` con `<IndicadorAgenteRetencionoPercepcion>1</IndicadorAgenteRetencionoPercepcion>` y `<MontoISRRetenido>` (por ejemplo 27% Art. 305 CT).
- **Regla clave de `<ValorPagar>` en `E41` y `E47`:** `<MontoTotal>` refleja el total de la operación antes de retenciones (`MontoExento` o `Gravado + ITBIS`), mientras `<TotalITBISRetenido>` / `<TotalISRRetencion>` se informan en `<Totales>`. No restes las retenciones dos veces donde el XSD o set de pruebas espera `<ValorPagar>` coherente (ver casos 7/8/11 en Guía 09).

### 2.5 `E34` (Nota de Crédito > 30 Días)
- Reglamento 293-11 (Arts. 8 y 28): Si la fecha de emisión de la `E34` supera los **30 días calendario** desde `<FechaEmision>` del comprobante modificado (y `CodigoModificacion != "2"`):
  1. `<IndicadorNotaCredito>` debe ir en **`1`**.
  2. El comprobante **NO puede devolver ITBIS**: los ítems originalmente gravados (`1` o `2`) pasan a `IndicadorFacturacion = "4"` por el monto neto (o se ajustan conforme a la norma contable de nota de crédito > 30d sin crédito de ITBIS).

### 2.6 `<Comprador>` en `E33`, `E34` y `E47`
- Si no hay datos de comprador en una `E33` o `E34` (por ejemplo, anulando una `E32 < 250k` sin comprador), **omite por completo** la etiqueta `<Comprador>`. Jamás emitas `<Comprador/>` vacío (rompe XSD o canonicalización).

### 2.7 Restricciones Específicas Validadas por Esquema
- `TipoPago = "3"` (Gratuito) **está prohibido** en `TipoeCF = "31"`.
- `FormaPago = "5"` (Bonos / Certificados de regalo) **solo está permitida** en `TipoeCF = "32"`.
- `MontoItem` de cada línea debe ser **`>= 0`** en el XSD. Si manejas partidas informativas negativas (`MontoNoFacturable < 0`), el XSD solo permite reflejarlo en `<Totales><MontoNoFacturable>`, o como ajuste/descuento válido, nunca con `<MontoItem>` negativo.
- Códigos `ImpuestoAdicional` `006..039` (ISC específico/ad-valorem) entran en la base del ITBIS; no apliques ISC específico cuando `UnidadMedida = "18"` (Granel) si no aplica volumen unitario.
- Códigos de moneda en `<OtraMoneda>` están limitados estrictamente a los **17 códigos** oficiales (ver [`../catalogs/monedas-validas.json`](../catalogs/monedas-validas.json)).
- Escapado XML estricto: escapa siempre `&`, `<`, `>`, `"`, `'`, y caracteres especiales como `©`, `€`, `®` cuando generes XML manualmente.
