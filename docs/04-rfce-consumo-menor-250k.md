# 04. RFCE (`E32 < RD$250,000`): Resumen vs `<ECF>` Completo

> [!IMPORTANT]
> Basado en el documento oficial *Formato Resumen Factura Consumo Electrónica v1.0* y el esquema [`../schemas/RFCE%2032%20v.1.0.xsd`](../schemas/RFCE%2032%20v.1.0.xsd).

---

## 1. ¿Cuándo se envía `<RFCE>` y cuándo se envía `<ECF>` completo?

Para facturas de consumo **`E32`**:

| Monto Total Facturado | Escenario | XML guardado localmente + QR | XML transmitido a DGII | Endpoint DGII |
| :--- | :--- | :--- | :--- | :--- |
| **`< RD$ 250,000.00`** | Operación normal POS | `<ECF>` completo (`e-CF 32 v.1.0.xsd`) | **`<RFCE>` resumen** (`RFCE 32 v.1.0.xsd`) | `https://fc.dgii.gov.do/{slug}/recepcionfc/api/recepcion/ecf` |
| **`>= RD$ 250,000.00`** | Venta mayor al umbral | `<ECF>` completo (**Comprador obligatorio**) | **`<ECF>` completo** | `https://ecf.dgii.gov.do/{slug}/recepcion/api/FacturasElectronicas` |
| **`< RD$ 250,000.00`** | **Reemplazo Serie B (`CodigoModificacion = 4`)** | `<ECF>` completo con `<InformacionReferencia>` | **`<ECF>` completo** (¡NUNCA `<RFCE>`!) | `https://ecf.dgii.gov.do/{slug}/recepcion/api/FacturasElectronicas` |

---

## 2. Regla Crucial de Firma y `CodigoSeguridad` en RFCE

> [!WARNING]
> **¿De qué XML sale el `<CodigoSeguridad>` del QR en una factura `< RD$ 250,000`?**

1. Primero construyes y firmas el `<ECF>` completo (tipo `32`) **en tu servidor**, extrayendo los primeros 6 caracteres del `<SignatureValue>` del **`<ECF>`** -> ese valor es `<CodigoSeguridadeCF>` dentro del `<RFCE>`.
2. Luego construyes el XML `<RFCE>` incluyendo ese `<CodigoSeguridadeCF>`, y **también firmas el `<RFCE>`** con tu certificado `.p12`.
3. Validación obligatoria dual: el `<ECF>` debe validar contra `e-CF 32 v.1.0.xsd` y el `<RFCE>` contra `RFCE 32 v.1.0.xsd`.
4. **Regla en contingencia Serie B:** `<RFCE>` **no posee bloque `<InformacionReferencia>`** en `RFCE 32 v.1.0.xsd`. Por eso, cuando reemplazas una `B02` emitida durante contingencia Modo 2 (`CodigoModificacion = "4"`), **sin importar que el monto sea menor a RD$250,000**, debes enviar el `<ECF>` completo al endpoint estándar `recepcion/api/FacturasElectronicas` en lugar de `recepcionfc`.

---

## 3. URL del QR para RFCE (`ConsultaTimbreFC`)

Para `<RFCE>` (`E32 < RD$250,000` normal), la URL del QR apunta al subdominio **`fc.dgii.gov.do`** (diferente a `ecf.dgii.gov.do`):

```text
https://fc.dgii.gov.do/{env}/ConsultaTimbreFC?RncEmisor=131000001&ENCF=E320000000001&MontoTotal=1180.00&CodigoSeguridad=Ab3X9k
```

Observa que `ConsultaTimbreFC` requiere únicamente **4 parámetros** (`RncEmisor`, `ENCF`, `MontoTotal`, `CodigoSeguridad`), sin `FechaEmision` ni `FechaFirma`. Consulta [`../src/qrBuilder.ts`](../src/qrBuilder.ts) para la generación exacta.

---

## 4. Verificación posterior (`ConsultaRFCE`)

En todos los ambientes (`TESTECF`, `CERTECF`, `PROD`), puedes consultar el estado de un `<RFCE>` enviado usando:

```text
GET https://fc.dgii.gov.do/{slug}/consultarfce/api/Consultas/Consulta?RNC_Emisor=...&ENCF=...&Cod_Seguridad_eCF=...
```
