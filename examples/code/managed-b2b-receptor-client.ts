/**
 * Ejemplo oficial de integración con el Receptor B2B 24/7 y Bóveda Gestionada (/v1)
 * Documentación interactiva: https://ecf.urbanstockpos.com/docs
 *
 * Requisitos: Node.js >= 20 (fetch nativo + node:crypto)
 */
import crypto from "crypto";
import fs from "fs";

const HUB_BASE_URL = process.env.URBANSTOCK_ECF_URL || "https://ecf.urbanstockpos.com";
const API_KEY = process.env.URBANSTOCK_ECF_API_KEY || "usk_live_reemplazar";

async function apiRequest<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${HUB_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${data?.error || JSON.stringify(data)}`);
  }
  return data as T;
}

/**
 * 1) Conectar o actualizar el buzón B2B de un RNC enviando su certificado .p12 (BYOC).
 *    Devuelve las 4 URLs OFV (/t/:rnc/fe/...) listas para registrar en el Directorio DGII.
 */
export async function onboardTenantP12(rnc: string, p12Path: string, p12Password: string) {
  const p12Base64 = fs.readFileSync(p12Path).toString("base64");
  return apiRequest("POST", "/v1/tenants", {
    rnc,
    defaultEnv: "PROD",
    p12Base64,
    p12Password,
  });
}

/**
 * 2) Leer facturas pendientes recibidas desde suplidores (Pull JSON legible + XML + ARECF).
 */
export async function pullPendingSupplierInvoices(rnc: string) {
  return apiRequest<{
    ok: boolean;
    items: Array<{
      id: string;
      encf: string;
      rncEmisor: string;
      montoTotal: number;
      parsed: { emisor: any; comprador: any; totales: any; items: any[] };
    }>;
  }>("GET", `/v1/inbox?rnc=${encodeURIComponent(rnc)}&status=pending`);
}

/**
 * 3) Emitir Aprobación Comercial (ACECF Estado=1 Aprobado o Estado=2 Rechazado) firmada con el .p12.
 */
export async function sendCommercialApproval(documentId: string, estado: "1" | "2", motivo?: string) {
  return apiRequest("POST", `/v1/inbox/${encodeURIComponent(documentId)}/commercial-approval`, {
    estado,
    ...(motivo ? { motivo } : {}),
    ack: true,
  });
}

/**
 * 4) Verificar autenticidad HMAC-SHA256 de Webhooks entrantes (X-UrbanStock-Signature: t=...,v1=...).
 *    Usar el raw body exacto antes de parsear JSON.
 */
export function verifyUrbanStockWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  signingSecret: string,
  maxAgeSeconds = 300
): boolean {
  const parts = Object.fromEntries(
    String(signatureHeader || "")
      .split(",")
      .map((kv) => kv.split("=") as [string, string])
  );
  const ts = Number(parts.t);
  const receivedV1 = String(parts.v1 || "").trim();
  if (!Number.isFinite(ts) || !receivedV1) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > maxAgeSeconds) return false;

  const expectedHex = crypto
    .createHmac("sha256", signingSecret)
    .update(`${ts}.${rawBody}`, "utf8")
    .digest("hex");

  const a = Buffer.from(receivedV1, "hex");
  const b = Buffer.from(expectedHex, "hex");
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}
