# 08. Representación Impresa (RI) y Código QR DGII

> [!IMPORTANT]
> Basado en *Representación Impresa (Modelos ilustrativos).pdf* e *Informe Técnico e-CF v1.0.pdf* de la DGII. Una falla en el formato del QR o en los datos obligatorios invalida la auditoría visual de tu certificación (Paso 5 / 11 formatos RI).

---

## 1. Construcción Exacta del Código QR

### Trampa Mortal: `%3A` en `FechaFirma`
El validador web de la DGII falla si codificas los dos puntos (`:`) de la hora dentro de `FechaFirma`.

- ❌ **Incorrecto:** `...&FechaFirma=25-11-2026%2014%3A30%3A05&...`
- ✅ **Correcto:** `...&FechaFirma=25-11-2026%2014:30:05&CodigoSeguridad=Ab3%2B9%3D`

Implementación segura (ver [`../src/qrBuilder.ts`](../src/qrBuilder.ts)):
```ts
const encodedFechaFirma = encodeURIComponent(fechaFirma).replace(/%3A/gi, ":");
// IMPORTANTE: NO hagas ese replace sobre codigoSeguridad porque +, / y = SÍ deben codificarse.
```

---

## 2. Datos Obligatorios en Toda RI (Carta, 80mm y 58mm)

| Campo / Elemento | `E31`, `E33`, `E41`, `E43`–`E47` | `E32 < 250k` (`RFCE`) | `E34` | Serie B (Contingencia Modo 2) |
| :--- | :---: | :---: | :---: | :---: |
| **Nombre Comercial + Razón Social + RNC Emisor** | ✅ | ✅ | ✅ | ✅ |
| **Municipio / Provincia legibles (Tabla III)** | ✅ (etiqueta humana) | ✅ | ✅ | Recomendado |
| **Título oficial del comprobante** | ✅ | ✅ | ✅ | Tradicional (`Factura de Consumo`, etc.) |
| **`e-NCF` / `NCF`** | `e-NCF: E31...` | `e-NCF: E32...` | `e-NCF: E34...` | **`NCF: B02...`** |
| **Fecha Vencimiento Secuencia** | ✅ (`E31`, `41`, `43`–`47`) | ❌ **Ocultar** | ❌ **Ocultar** | ✅ `B01`/`B14`/`B15` — ❌ **NUNCA en `B02`** |
| **`NCF Modificado`** | Solo `E33` | ❌ | ✅ **Obligatorio** | ❌ |
| **Código QR (`>= 20mm`, ideal `25mm × 25mm`)** | ✅ (`ConsultaTimbre`) | ✅ (`ConsultaTimbreFC`) | ✅ (`ConsultaTimbre`) | ❌ **NO lleva QR** |
| **`Código de Seguridad` (6 chars) + `Fecha Firma Digital`** | ✅ (en **todas** las págs.) | ✅ | ✅ | ❌ **NO lleva firma** |
| **Columnas de detalle ITBIS** | `Desc \| Cant \| Precio \| ITBIS \| Valor` | `Desc \| Cant \| Precio \| ITBIS \| Valor` | `Desc \| Cant \| Precio \| ITBIS \| Valor` | Estándar POS |
| **Indicador de artículos exentos** | Prefijo izquierdo **`E `** (o leyenda) | Prefijo izquierdo **`E `** | Prefijo **`E `** | Opcional |

---

## 3. Reglas Específicas de Diagramación Multipágina (PDF / Carta)

1. **Timbre QR en TODAS las páginas (`1..N`):** En documentos Carta/A4 multipágina, **cada página** debe llevar abajo el código QR, `Código de Seguridad`, `Fecha de Firma Digital` y numeración `Página X de Y` (omite `Página 1 de 1` si solo tiene 1 página).
2. **Medición métrica anticolisión:** Calcula dinámicamente la altura real de cada fila (incluyendo `SubDescuentos`, `SubRecargos`, `GradosAlcohol`, `PVP`) y reserva espacio suficiente para el bloque de totales antes de la coordenada vertical del bloque QR inferior para que las filas jamás pisen el QR.
3. **Márgenes Carta y Escáner Térmico:**
   - En Carta (`@page`), reserva al menos **`20mm`** de margen y renderiza el QR inferior-izquierdo de **`25mm × 25mm`** (con `padding: 3mm` blanco alrededor del QR para contraste de escaneo).
   - En impresoras térmicas ESC/POS Bluetooth (`58mm` / `80mm`), usa tamaño de módulo QR **`0x04`** (módulo `0x03` queda demasiado pequeño en cabezales de baja densidad) y envuelve explícitamente `Codigo de Seguridad:` y `Fecha Firma Digital:` a **`32` / `42` / `48` columnas** para evitar cortes de línea desalineados.

---

## 4. Leyendas Obligatorias por Situación Especial

- **Contingencia Modo 1 (`<= 72h`) y Modo 3 (`PENDING_OUTBOX`):**  
  > *"Documento emitido en contingencia conforme al Decreto 587-24; disponible para consulta ante la DGII **a partir de las setenta y dos (72) horas**."*
- **Envío Diferido (`IndicadorEnvioDiferido = 1`, POS móvil autorizado en ruta 24h):**  
  > *"Este comprobante será transmitido y disponible ante la DGII dentro de las **24 horas** siguientes a su emisión."*
- **Pedido con emisión e-CF pospuesta antes de entrega (`ON_DELIVERY` sin `eNCF`):**  
  > *"Documento interno / orden de entrega — **no válido para fines fiscales** hasta su entrega y emisión de e-CF."*
- **Tabla III Geográfica en PDF / Visor:** Muestra `"Distrito Nacional"` o `"Santo Domingo de Guzmán"` junto a (o en lugar de) `"010100"`. Catálogo oficial de los **582 códigos** disponible en [`../catalogs/tabla3-provincias-municipios.json`](../catalogs/tabla3-provincias-municipios.json).
