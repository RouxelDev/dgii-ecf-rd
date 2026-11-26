# 06. Contingencia Oficial DGII: Modos 1, 2 (Serie B) y 3

> [!IMPORTANT]
> Regulado por el *Instructivo de Contingencia de Facturación Electrónica* de la DGII y los Artículos 40–43 del Decreto 587-24. Un sistema POS en RD **no puede detener las ventas** cuando se cae el internet o falla la DGII.

---

## 1. Resumen Comparativo de los 3 Modos

| Modo | Cuándo aplica | Duración máx. | Qué se entrega al cliente | Cómo se regulariza |
| :--- | :--- | :---: | :--- | :--- |
| **Modo 1 (Offline sin conectividad)** | Tu tienda pierde internet o comunicación temporalmente, pero ya tiene e-NCF y `.p12` locales | **72 horas** | RI con e-NCF, QR y leyenda: *"...a partir de las setenta y dos (72) horas."* | Enviar los e-CF firmados a DGII al volver el internet (mismo `eNCF`). |
| **Modo 2 (Serie B de Contingencia)** | Falla de sistema / imposible firmar o emitir e-CF por hasta 15 días | **15 días** (máx. rango pre-autorizado) | Factura Serie B (`B01`, `B02`, `B14`, `B15`), **sin QR ni firma** | Dentro de **30 días** tras cerrar la ventana, reemplazar cada `Bxx` con su `<ECF>` equivalente (`CodigoModificacion = 4`). |
| **Modo 3 (DGII Caída / Timeout `5xx`)** | Tu tienda tiene internet, pero la DGII responde HTTP `5xx` / timeout | **72 horas** | RI con e-NCF, QR y la leyenda oficial de 72h | Cola *Outbox* con reintentos exponenciales automáticos hasta recepción exitosa. |

---

## 2. Reglas Críticas de Implementación en Modo 1 y Modo 3

1. **NO emitir `IndicadorEnvioDiferido = 1` en Contingencia Modo 1:** El indicador `IndicadorEnvioDiferido = 1` está reservado para **POS móviles en ruta** previamente autorizados (plazo 24h), no para contingencia offline de caja fija. En Modo 1, el `<ECF>` se firma normal sin esa etiqueta y la RI proyecta la leyenda oficial de **72 horas**.
2. **Tope de 72 horas y Escalado a Revisión Manual:**
   - Mientras `< 72h` y `< max reintentos`, permanece en `PENDING_OUTBOX` con backoff exponencial y pre-chequeo de salud antes de enviar lotes.
   - Si supera **72 horas** sin poder entregarse tras múltiples intentos, debe escalarse para gestión administrativa/manual o anulación/contingencia según corresponda en vez de reintentar ciegamente por semanas.

---

## 3. Reglas Exactas de Modo 2 (Serie B `B01`, `B02`, `B14`, `B15`)

> [!CAUTION]
> Aquí se concentran la mayoría de errores normativos en sistemas POS dominicanos:

1. **Rangos independientes por tipo de NCF:** Debes soportar rangos autorizados independientes (`Desde`, `Hasta`, `Siguiente`, `Vencimiento`) para `B01` (Crédito Fiscal), `B02` (Consumo), `B14` (Regímenes Especiales) y `B15` (Gubernamental).
2. **`B02` NUNCA lleva fecha de vencimiento:** Solo `B01`, `B14` y `B15` llevan `Fecha de Vencimiento`. Las facturas `B02` deben guardar `vencimiento = null` y **nunca imprimir fecha de vencimiento** ni código QR ni firma digital. En el encabezado impreso se rotula `NCF: B0200000001`.
3. **Validar `RNCComprador` ANTES de quemar un folio Serie B:** Si un cliente pide `B01`, `B15` o `B02 >= RD$250,000` sin RNC/Cédula válido, bloquéalo en el acto. Si dejas emitir el Serie B sin RNC, cuando vayas a generar el reemplazo `E31`/`E45`/`E32` ante la DGII, el XML fallará permanentemente.
4. **Snapshot completo al vender en Serie B:** Al emitir la venta offline en Serie B, guarda un snapshot completo en BD con: `items`, impuestos, descuentos globales, `TipoPago` (`1` contado / `2` crédito), `FormasPago`, `IndicadorMontoGravado` y `FechaEmision` original.

### Regla Oro del Reemplazo (`CodigoModificacion = 4`)
Cuando cierras la ventana Modo 2 (plazo legal de **30 días**):
1. Cada `Bxx` emitido debe generar su equivalente e-CF (`B01 -> E31`, `B02 -> E32`, `B14 -> E44`, `B15 -> E45`).
2. **En `<InformacionReferencia>`:**
   - `<NCFModificado>` = NCF Serie B exacto (`B0200000001`)
   - `<FechaNCFModificado>` = Fecha de emisión original del comprobante Serie B
   - `<CodigoModificacion>` = **`4`**
3. **Trampa Mortal de `B02 < RD$250,000`:**
   - **NUNCA uses `<RFCE>` para un reemplazo `CodigoModificacion = 4`**, aunque el monto sea menor a RD$250,000! El esquema `RFCE 32 v.1.0.xsd` no tiene `<InformacionReferencia>`. Todo reemplazo `B02 -> E32` debe transmitirse como **`<ECF>` completo** al endpoint estándar `/recepcion/api/FacturasElectronicas`.
4. **Nunca enviar al comprador B2B:** Los e-CF de reemplazo `CodigoModificacion = 4` van **exclusivamente a la DGII** (`autoDeliverToBuyer = false`), ya que el cliente recibió su factura física Serie B en su momento.
5. **Cola Idempotente (30 días) y Reconciliación de `E34`:**
   - Si en un lote de 10 reemplazos fallan 2 (por secuencia agotada o corte de red), persiste el éxito de los otros 8 item-a-item y ofrece un endpoint/botón de reintento idempotente que reintente solo los pendientes sin volver a consumir folios ya emitidos.
   - Si una venta Serie B fue **anulada o devuelta** mientras Modo 2 todavía estaba abierta (cuando aún no existía su e-NCF sustituto), tras emitir su reemplazo `Exx` al cierre dispara automáticamente la Nota de Crédito `E34` pendiente contra la factura original.

Consulta el ejemplo XSD validado de reemplazo Serie B `< RD$250k`: [`../examples/xml/e32-reemplazo-serie-b-mod4.xml`](../examples/xml/e32-reemplazo-serie-b-mod4.xml).
