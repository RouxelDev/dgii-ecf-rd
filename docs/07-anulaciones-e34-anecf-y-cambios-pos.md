# 07. Anulaciones (`E34` vs `ANECF`), Devoluciones y Cambios POS

> [!CAUTION]
> **Confundir `E34` con `ANECF` es uno de los errores más graves en facturación electrónica dominicana.** Nunca uses `ANECF` para anular una factura que ya fue entregada al cliente o aceptada por la DGII.

---

## 1. `E34` (Nota de Crédito Electrónica) vs `ANECF` (Anulación de e-NCF)

| Criterio | Nota de Crédito (`E34`) | Anulación de Rangos (`ANECF`) |
| :--- | :--- | :--- |
| **¿Cuándo se usa?** | Factura **ya emitida** y aceptada/condicional que requiere anulación total (`CodigoModificacion=1`) o devolución parcial (`CodigoModificacion=3`). | Secuencias/folios **en blanco nunca emitidos o rechazados sin usar** (saltos, cierre de bloques, desperdicio de rango). |
| **Ambiente disponible** | `TESTECF`, `CERTECF` y `PROD` | `TESTECF` y `PROD` (**NO disponible en `CERTECF`**) |
| **Consumo de folio** | Consume un nuevo e-NCF tipo **`E34`** | Bloquea los folios anulados (`<Cantidad>`, `<Desde>`, `<Hasta>`) sin generar comprobante contable |
| **Entrega B2B** | Sí, si la factura original fue a receptor electrónico B2B | No (solo hacia DGII `/anulacionrangos/api/Operaciones/AnularRango`) |

> [!WARNING]
> Si la DGII rechaza una solicitud `ANECF`, **no quemes ni desactives los folios localmente**: mantén el rango intacto hasta corregir la solicitud y recibir aceptación oficial.

---

## 2. Reglas de la Nota de Crédito `E34`

### 2.1 Plazo de 30 Días (Reglamento 293-11, Arts. 8 y 28)
- **Dentro de `<= 30` días** desde `<FechaEmision>` del comprobante modificado:
  - `<IndicadorNotaCredito>0</IndicadorNotaCredito>`
  - Se restituye el ITBIS originalmente cobrado (`IndicadorFacturacion = "1"` o `"2"`).
- **Más de `> 30` días** desde `<FechaEmision>` (cuando `CodigoModificacion != "2"`):
  - `<IndicadorNotaCredito>1</IndicadorNotaCredito>`
  - **Sin devolución de ITBIS:** los artículos se reportan netos exentos (`IndicadorFacturacion = "4"`).
- **Resolución de `<FechaNCFModificado>` en el backend:** Obtén siempre la fecha real desde el comprobante original guardado en BD, no confíes en un campo enviado manualmente por el cliente HTTP.

### 2.2 Anulación Total vs Devolución Parcial
- **Anulación total (`CodigoModificacion = 1`):** El monto debe corresponder al comprobante original completo (incluyendo descuentos globales y fletes/envíos facturados).
- **Devolución parcial o ganancia retenida (`CodigoModificacion = 3`):** Nunca emitas una `E34` por montos que la tienda retuvo como penalidad/ganancia (`retainedStoreProfit`): si retienes el 100%, **no se emite `E34`**; si retienes una fracción, escala los montos devueltos al monto neto acreditado al cliente.

### 2.3 Cambios de Mercancía en POS y Vales de Crédito (`VALE-` / `FormaPago 7`)
1. Cuando un cliente **devuelve la Prenda A y se lleva la Prenda B** en cambio:
   - Emite **`E34` (`CodigoModificacion = 3`)** únicamente por la Prenda A devuelta (referenciando su factura original, o su e-CF de cambio previo si fue devuelta en segundo cambio `PRIOR_EXCHANGE`). **Nunca anules la factura original completa** si quedan prendas válidas con el cliente.
   - Emite un **nuevo e-CF** por la Prenda B entregada, reportando el crédito aplicado de la `E34` bajo **`<FormaPago>7</FormaPago>` (Nota de Crédito)** y cualquier diferencia cobrada en efectivo/tarjeta (`FormaPago 1` o `3`).
2. Cuando se genera un **vale térmico (`VALE-`)** por devolución y luego se redime en otra compra:
   - Reporta el monto del vale como **`FormaPago = 7`** en el nuevo e-CF **sin rebajar la base imponible del ITBIS** de los artículos nuevos comprados (el cliente paga impuesto completo del bien nuevo usando un crédito ya respaldado por `E34`).

### 2.4 Envíos Diferidos (`ON_DELIVERY`) y Serie B
- **Envíos diferidos antes de emitir e-CF:** Si se cancela/anula una orden de envío cuya política pospone el e-CF hasta la entrega y aún no tiene `eNCF`, márcala internamente sin emitir `E34` ni desperdiciar secuencias.
- **Facturas Serie B (`B01`/`B02`/`B14`/`B15`):** Al anular o devolver una factura emitida en Contingencia Modo 2 después de cerrada la ventana, la `E34` debe incluir `<NCFModificado>B0100000001</NCFModificado>` (o referenciar según correspondencia oficial) y resolver `<RNCComprador>` desde la venta original o su documento de reemplazo. Si la ventana Modo 2 aún sigue abierta, pospón la `E34` y reconcíliala automáticamente inmediatamente después de emitir el reemplazo al cierre.
