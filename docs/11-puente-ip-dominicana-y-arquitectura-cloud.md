# 11. Bypass Geo-IP en Cloud VPS y Puente de IP Dominicana

> [!WARNING]
> **Problema real en la nube:** Si alojas tu backend POS/ERP en datacenters fuera de República Dominicana (AWS `us-east-1`, Hetzner, DigitalOcean, VPS en EE. UU./Europa), el WAF o filtros perimetrales de la DGII pueden devolver `HTTP 403` / `HTTP 406` o timeouts intermitentes al intentar conectar desde IPs extranjeras, o bien servidores receptores de clientes terceros bloquean tráfico sin CORS.

---

## 1. Arquitectura de Puente Cooperativo (`.exe` / `.apk` <-> Cloud VPS)

La solución segura que **jamás expone el `.p12` al navegador ni a terminales sin control** funciona así:

```mermaid
flowchart LR
    Cloud["VPS Cloud (Posee .p12 cifrado y BD)"] -->|1. Crea e-CF y lo deja PENDING_BRIDGE| Client["Terminal Nativa en RD (.exe Electron / .apk Android)"]
    Client -->|2. GET Semilla| DGII["DGII (IP Dominicana)"]
    DGII -->|3. Semilla XML| Client
    Client -->|4. POST Semilla| Cloud
    Cloud -->|5. Firma Semilla con .p12 sin soltar llave| Client
    Client -->|6. POST ValidarSemilla -> JWT + POST XML e-CF| DGII
    DGII -->|7. TrackId / Aceptado| Client
    Client -->|8. Reporta resultado| Cloud
```

---

## 2. Reglas de Seguridad Obligatorias del Puente

1. **La llave privada `.p12` NUNCA sale del servidor:** El VPS firma la `SemillaModel` y firma el `<ECF>` / `<RFCE>` en memoria del servidor. La terminal puente en la tienda solo transporta XML ya firmados.
2. **Solo terminales nativas verificadas actúan como puente:** Una pestaña normal de navegador (WebApp/PWA) **no debe** actuar como puente B2B (falla en CORS contra terceros y no controla headers TLS/multipart nativos). Limita el rol de puente a ejecutables de escritorio (Electron proceso `main` Node) o aplicaciones móviles nativas (Capacitor HTTP nativo con subida multipart en binario/base64File).
3. **Arrendamiento (*Lease*) con TTL anti-duplicados:** Si una tienda tiene 3 cajas encendidas al mismo tiempo, solo una debe reclamar un trabajo pendiente (`PENDING_BRIDGE`) usando un *lease* temporal por terminal (ej. 180 segundos), registrando quién lo tomó para evitar que 2 terminales reenvíen la misma factura en paralelo.
4. **Pre-verificación antes de reintentar y manejo de HTTP transitorios:** Antes de marcar una factura como fallida tras un timeout en el puente, consulta primero su estado real (`TrackId` / `ConsultaEstado`) para no duplicar folios ni marcar erróneamente como `REJECTED` errores temporales `401`/`403`/`408`/`429`/`5xx`.
5. **Allowlist estricta HTTPS:** El puente del lado cliente solo debe permitir relé HTTP hacia hosts oficiales verificados (`ecf.dgii.gov.do`, `fc.dgii.gov.do`) — nunca ser un proxy abierto genérico (protección anti-SSRF).
6. **Diferencia con el Receptor B2B 24/7:** Recuerda que el flujo **entrante** B2B (`/fe/recepcion/api/ecf`) **sí debe vivir 24/7 en la nube HTTPS**, no detrás de una PC de tienda que apagan a las 8:00 p.m.
