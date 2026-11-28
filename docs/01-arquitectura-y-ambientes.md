# 01. Arquitectura e-CF y Ambientes Oficiales DGII

> [!IMPORTANT]
> Toda la especificación oficial está regida por la **Ley 32-23 de Facturación Electrónica** y su **Reglamento de Aplicación (Decreto 587-24)**. Los esquemas oficiales viven en [`../schemas/`](../schemas/).

---

## 1. Los 3 Ambientes Oficiales (más Simulador Local)

La DGII opera tres ambientes independientes sobre los dominios `ecf.dgii.gov.do`, `fc.dgii.gov.do` y el monitor global `statusecf.dgii.gov.do`:

| Ambiente | Slug en URL | Parámetro `VerificarEstado` | Certificado aceptado | Uso real |
| :--- | :---: | :---: | :--- | :--- |
| **Pre-Certificación** | `testecf` | `PreCertificacion` | `.p12` tributario INDOTEL | Desarrollo, pruebas iniciales e integración |
| **Certificación** | `certecf` | `Certificacion` | `.p12` tributario INDOTEL | Ejecución del Set de Pruebas oficial (25 o 11 casos) |
| **Producción** | `ecf` | `Produccion` | `.p12` tributario INDOTEL | Emisión y recepción fiscal con validez legal |

---

## 2. Mapa de Endpoints Oficiales

Sea `{slug}` = `testecf` | `certecf` | `ecf`:

| Servicio | Método | URL Oficial |
| :--- | :---: | :--- |
| Obtener Semilla | `GET` | `https://ecf.dgii.gov.do/{slug}/autenticacion/api/Autenticacion/Semilla` |
| Validar Semilla (Token JWT) | `POST` | `https://ecf.dgii.gov.do/{slug}/autenticacion/api/Autenticacion/ValidarSemilla` |
| Recepción e-CF Completo | `POST` | `https://ecf.dgii.gov.do/{slug}/recepcion/api/FacturasElectronicas` |
| Recepción RFCE (< RD$250k) | `POST` | `https://fc.dgii.gov.do/{slug}/recepcionfc/api/recepcion/ecf` |
| Consulta Resultado (`TrackId`) | `GET` | `https://ecf.dgii.gov.do/{slug}/consultaresultado/api/Consultas/Estado?TrackId={id}` |
| Consulta Estado Individual | `GET` | `https://ecf.dgii.gov.do/{slug}/consultaestado/api/Consultas/Estado` |
| Consulta RFCE | `GET` | `https://fc.dgii.gov.do/{slug}/consultarfce/api/Consultas/Consulta` |
| Consulta TrackIds por e-NCF | `GET` | `https://ecf.dgii.gov.do/{slug}/consultatrackids/api/TrackIds/Consulta` |
| Directorio Receptores B2B | `GET` | `https://ecf.dgii.gov.do/{slug}/consultadirectorio/api/Consultas/ObtenerDirectorioPorRnc?RNC={rnc}` |
| Anulación de Rangos (`ANECF`) | `POST` | `https://ecf.dgii.gov.do/{slug}/anulacionrangos/api/Operaciones/AnularRango` |
| Aprobación Comercial (`ACECF`) | `POST` | `https://ecf.dgii.gov.do/{slug}/aprobacioncomercial/api/AprobacionComercial` |

### Estatus de Servicios DGII (`statusecf.dgii.gov.do`) vs Sonda Pública `Semilla`

> [!WARNING]
> `statusecf.dgii.gov.do` es una API Swagger protegida: **devuelve `HTTP 401 Unauthorized`** si se llama sin el header `Authorization: Apikey <tu-api-key>`, y requiere interpretar **tanto** el estado global como las ventanas de mantenimiento activas en hora local RD (`UTC-4`).

- `GET https://statusecf.dgii.gov.do/api/EstatusServicios/ObtenerEstatus`
- `GET https://statusecf.dgii.gov.do/api/EstatusServicios/ObtenerVentanasMantenimiento`
- `GET https://statusecf.dgii.gov.do/api/EstatusServicios/VerificarEstado?Ambiente={PreCertificacion|Certificacion|Produccion}`

**¿Dónde se obtiene la `Apikey` de `statusecf`?**  
No existe botón de autogeneración en la Oficina Virtual (OFV). Debe solicitarse por correo a la Gerencia de Facturación Electrónica de la DGII (**`facturacionelectronica@dgii.gov.do`**) indicando RNC, Razón Social y justificación de monitoreo técnico.

**Respaldo público sin API Key (`Semilla`):**  
Mientras tramitas la `Apikey` (o como sonda de disponibilidad de primer nivel), puedes hacer un `GET` ligero al endpoint público `https://ecf.dgii.gov.do/{slug}/autenticacion/api/Autenticacion/Semilla` en `testecf`, `certecf` y `ecf`: si responde `HTTP 200` con `<SemillaModel><valor>...</valor></SemillaModel>`, el gateway de autenticación de ese ambiente está operativo (ver [`../src/cli/probeDgii.ts`](../src/cli/probeDgii.ts)). No tener `DGII_STATUS_API_KEY` **no bloquea** emitir ni recibir e-CF.

---

## 3. Matriz Real de Capacidades por Ambiente (Trampa Frecuente en `CERTECF`)

> [!CAUTION]
> **`CERTECF` NO expone todos los microservicios auxiliares.** Llamarlos indiscriminadamente durante el paso de certificación genera `404` / fallos falsos si tu integrador asume paridad total con `TESTECF` y `PROD`.

| Capacidad / Microservicio | `TESTECF` | `CERTECF` | `PROD` (`ecf`) |
| :--- | :---: | :---: | :---: |
| Autenticación (`Semilla` / `ValidarSemilla`) | ✅ | ✅ | ✅ |
| Recepción e-CF (`FacturasElectronicas`) | ✅ | ✅ | ✅ |
| Recepción RFCE (`recepcionfc`) | ✅ | ✅ | ✅ |
| `ConsultaResultado` por `TrackId` | ✅ | ✅ | ✅ |
| `ConsultaRFCE` | ✅ | ✅ | ✅ |
| `AprobacionComercial` (`ACECF`) | ✅ | ✅ | ✅ |
| `ConsultaEstado` | ✅ | ❌ | ✅ |
| `ConsultaTrackIds` | ✅ | ❌ | ✅ |
| `ConsultaDirectorio` (B2B lookup) | ✅ | ❌ | ✅ |
| `AnulacionRangos` (`ANECF`) | ✅ | ❌ | ✅ |

---

## 4. Flujo General del Ecosistema

```mermaid
sequenceDiagram
    autonumber
    participant Emisor as Tu Sistema (Emisor)
    participant DGII as Gateway DGII
    participant Comprador as Receptor Electrónico B2B

    Emisor->>DGII: 1. GET Semilla
    DGII-->>Emisor: XML SemillaModel
    Emisor->>Emisor: 2. Firma XMLDSig (.p12 INDOTEL)
    Emisor->>DGII: 3. POST ValidarSemilla (multipart xml)
    DGII-->>Emisor: Token JWT (~1h)
    Emisor->>DGII: 4. POST recepcion o recepcionfc (Bearer JWT + multipart xml)
    DGII-->>Emisor: TrackId (+ respuesta inmediata en RFCE)
    Emisor->>DGII: 5. GET ConsultaResultado?TrackId=...
    DGII-->>Emisor: Aceptado (1) / Condicional (4) / Rechazado (2)

    alt Emisor también debe entregar al Receptor B2B (ej. E31, E33, E34, E44, E45)
        Emisor->>DGII: 6. GET ConsultaDirectorio (PROD/TESTECF)
        Emisor->>Comprador: 7. Auth + POST /fe/recepcion/api/ecf
        Comprador-->>Emisor: 8. XML ARECF (Estado 0 o 1)
        Comprador->>DGII: 9. Aprobación/Rechazo Comercial (ACECF)
        Comprador-->>Emisor: 10. (Opcional) POST /fe/aprobacioncomercial/api/ecf
    end
```

---

## 5. Estándares HTTP de Integración (Octubre 2026+)

- **TLS y Keep-Alive:** Usar **TLSv1.2 mínimo** con conexión persistente (`Keep-Alive`) hacia `ecf.dgii.gov.do`, `fc.dgii.gov.do` y `statusecf.dgii.gov.do` (evita handshakes repetidos bajo carga).
- **Multipart:** Toda subida XML (`ValidarSemilla`, `FacturasElectronicas`, `recepcionfc`, `AnularRango`, `AprobacionComercial`, y receptores `/fe/recepcion/api/ecf`) debe enviarse como `multipart/form-data` con el campo binario llamado **`xml`** y Content-Type del part **`text/xml`**.
- **Reutilización de Token JWT:** No pidas una semilla por cada factura. Cachea el JWT en memoria con *single-flight* (una sola renovación concurrente), controla `clock-skew` con `expedido`/`expira` (~55 minutos efectivos), evicta inmediatamente ante `HTTP 401` y protege con Circuit Breaker ante errores repetidos de autenticación para no bloquear tu RNC.
- **No reenviar folios `REJECTED` con `secuenciaUtilizada = true`:** si DGII reporta que la secuencia ya fue utilizada o rechazada definitivamente, genera un e-NCF nuevo tras corregir el XML (nunca reintentes el mismo folio rechazado indefinidamente).
