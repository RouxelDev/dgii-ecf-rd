import crypto from "crypto";
import forge from "node-forge";

export const INDOTEL_TSL_XML_URL = "https://applin.indotel.gob.do/tsl/tsl.xml";
export const INDOTEL_TSL_BROWSER_URL = "https://tsl.indotel.gob.do/";

const MAX_TSL_XML_BYTES = 2 * 1024 * 1024;
const DEFAULT_TSL_TIMEOUT_MS = 15_000;

export interface IndotelCaCertificateInfo {
  subjectCN: string;
  issuerCN: string;
  serialNumber: string;
  fingerprintSha256: string;
  notBefore: string;
  notAfter: string;
  pem: string;
}

export interface IndotelTslBundleResult {
  sequenceNumber: string | null;
  issueDate: string | null;
  nextUpdate: string | null;
  pems: string[];
  pemBundle: string;
  certificates: IndotelCaCertificateInfo[];
}

function getAttrValue(attrs: forge.pki.CertificateField[]): string {
  const cn = attrs.find((a) => a.shortName === "CN" || a.name === "commonName");
  const org = attrs.find((a) => a.shortName === "O" || a.name === "organizationName");
  return String(cn?.value || org?.value || "").trim();
}

/**
 * Elimina bloques `<Signature ...>...</Signature>` (incluyendo `ds:Signature`)
 * de forma lineal O(N) para no ingerir el certificado firmante del propio XML TSL.
 */
function stripXmlSignatureBlocks(xml: string): string {
  const openTagRe = /<(?:[\w-]+:)?Signature\b[^>]*>/gi;
  let out = "";
  let cursor = 0;

  while (cursor < xml.length) {
    openTagRe.lastIndex = cursor;
    const match = openTagRe.exec(xml);
    if (!match) {
      out += xml.slice(cursor);
      break;
    }
    const startIdx = match.index;
    const openToken = match[0];
    const tagNameMatch = /^<((?:[\w-]+:)?Signature)\b/i.exec(openToken);
    const fullTagName = tagNameMatch ? tagNameMatch[1] : "Signature";
    const closeToken = `</${fullTagName}>`;
    const closeIdx = xml.indexOf(closeToken, startIdx + openToken.length);
    out += xml.slice(cursor, startIdx);
    cursor = closeIdx === -1 ? startIdx + openToken.length : closeIdx + closeToken.length;
  }

  return out;
}

/**
 * Extractor lineal de bloques XML por nombre local de etiqueta (inmune a ReDoS).
 */
function extractXmlTagBlocks(xml: string, localTagName: string): string[] {
  const openRe = new RegExp(`<(?:[\\w-]+:)?${localTagName}\\b[^>]*>`, "g");
  const blocks: string[] = [];
  let cursor = 0;

  while (cursor < xml.length) {
    openRe.lastIndex = cursor;
    const match = openRe.exec(xml);
    if (!match) break;
    const tagMatch = new RegExp(`^<((?:[\\w-]+:)?${localTagName})\\b`).exec(match[0]);
    const fullTagName = tagMatch ? tagMatch[1] : localTagName;
    const closeToken = `</${fullTagName}>`;
    const bodyStart = match.index + match[0].length;
    const closeIdx = xml.indexOf(closeToken, bodyStart);
    if (closeIdx === -1) {
      cursor = bodyStart;
      continue;
    }
    blocks.push(xml.slice(bodyStart, closeIdx));
    cursor = closeIdx + closeToken.length;
  }

  return blocks;
}

function readSimpleTagText(xml: string, localTagName: string, maxLen = 256): string | null {
  const re = new RegExp(
    `<(?:[\\w-]+:)?${localTagName}\\b[^>]*>([^<]{1,${maxLen}})<\\/(?:[\\w-]+:)?${localTagName}>`
  );
  const m = re.exec(xml);
  return m && m[1] ? m[1].trim() : null;
}

/**
 * Extrae únicamente certificados CA raíz e intermedios vigentes (`cA: true`, `notAfter > now`,
 * `<ServiceStatus>` vigente y acotado a `<ServiceInformation>` excluyendo `<ServiceHistory>`)
 * desde la Lista de Confianza oficial (TSL) publicada por el INDOTEL.
 */
export function extractTrustedCasFromIndotelTslXml(rawXml: string): IndotelTslBundleResult {
  if (typeof rawXml !== "string" || !rawXml.trim()) {
    throw new Error("Documento XML TSL vacío.");
  }
  if (Buffer.byteLength(rawXml, "utf8") > MAX_TSL_XML_BYTES) {
    throw new Error("Documento XML TSL excede el límite permitido de 2 MB.");
  }

  const withoutSig = stripXmlSignatureBlocks(rawXml);
  const sequenceNumber = readSimpleTagText(withoutSig, "TSLSequenceNumber", 64);
  const issueDate = readSimpleTagText(withoutSig, "ListIssueDateTime", 64);
  const nextUpdateBlocks = extractXmlTagBlocks(withoutSig, "NextUpdate");
  const nextUpdate = nextUpdateBlocks.length > 0 ? readSimpleTagText(nextUpdateBlocks[0], "dateTime", 64) : null;

  const tspServices = extractXmlTagBlocks(withoutSig, "TSPService");
  const seenFp = new Set<string>();
  const pems: string[] = [];
  const certificates: IndotelCaCertificateInfo[] = [];
  const nowMs = Date.now();

  for (const serviceBlock of tspServices) {
    const infoBlocks = extractXmlTagBlocks(serviceBlock, "ServiceInformation");
    if (infoBlocks.length === 0) continue;

    const serviceInfoBlock = infoBlocks[0];
    const statusUri = readSimpleTagText(serviceInfoBlock, "ServiceStatus", 256);
    if (!statusUri || !/(?:^|\/)(granted|accorded|active)\s*$/i.test(statusUri)) {
      continue;
    }

    const identityBlocks = extractXmlTagBlocks(serviceInfoBlock, "ServiceDigitalIdentity");
    for (const idBlock of identityBlocks) {
      const certBlocks = extractXmlTagBlocks(idBlock, "X509Certificate");
      for (const rawB64 of certBlocks) {
        const cleanB64 = rawB64.replace(/\s+/g, "");
        if (cleanB64.length < 64 || cleanB64.length > 32768) continue;
        const lines = cleanB64.match(/.{1,64}/g);
        if (!lines) continue;
        const candidatePem = `-----BEGIN CERTIFICATE-----\n${lines.join("\n")}\n-----END CERTIFICATE-----`;

        try {
          const cert = forge.pki.certificateFromPem(candidatePem);
          const bc = cert.getExtension("basicConstraints") as { cA?: boolean } | null;
          if (!bc || bc.cA !== true) continue;
          if (cert.validity.notAfter.getTime() <= nowMs) continue;

          const der = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
          const fp = crypto.createHash("sha256").update(Buffer.from(der, "binary")).digest("hex");
          if (seenFp.has(fp)) continue;
          seenFp.add(fp);

          const canonicalPem = forge.pki.certificateToPem(cert).trim();
          pems.push(canonicalPem);
          certificates.push({
            subjectCN: getAttrValue(cert.subject.attributes) || "CA Desconocida",
            issuerCN: getAttrValue(cert.issuer.attributes) || "Emisor Desconocido",
            serialNumber: String(cert.serialNumber || ""),
            fingerprintSha256: fp,
            notBefore: cert.validity.notBefore.toISOString(),
            notAfter: cert.validity.notAfter.toISOString(),
            pem: canonicalPem,
          });
        } catch {
          // Ignorar bloques X.509 individuales malformados
        }
      }
    }
  }

  return {
    sequenceNumber,
    issueDate,
    nextUpdate,
    pems,
    pemBundle: pems.join("\n"),
    certificates,
  };
}

/**
 * Descarga en vivo el XML oficial de la TSL Dominicana (`applin.indotel.gob.do/tsl/tsl.xml`)
 * y extrae el bundle PEM listo para OpenSSL, Node.js, PHP o servidores B2B.
 */
export async function fetchIndotelTrustedCaBundle(options?: {
  fetcher?: (url: string) => Promise<string>;
  timeoutMs?: number;
}): Promise<IndotelTslBundleResult> {
  if (options?.fetcher) {
    const xml = await options.fetcher(INDOTEL_TSL_XML_URL);
    return extractTrustedCasFromIndotelTslXml(xml);
  }

  const timeoutMs = Math.max(1_000, Number(options?.timeoutMs || DEFAULT_TSL_TIMEOUT_MS));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof timer.unref === "function") timer.unref();

  try {
    const res = await fetch(INDOTEL_TSL_XML_URL, {
      method: "GET",
      headers: { Accept: "application/xml, text/xml, */*" },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`TSL INDOTEL respondió HTTP ${res.status}`);
    }
    const contentLength = Number(res.headers.get("content-length") || 0);
    if (contentLength > MAX_TSL_XML_BYTES) {
      throw new Error("TSL INDOTEL supera el límite de 2 MB.");
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > MAX_TSL_XML_BYTES) {
      throw new Error("TSL INDOTEL supera el límite de 2 MB.");
    }
    return extractTrustedCasFromIndotelTslXml(buf.toString("utf8"));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Verifica criptográficamente si un certificado X.509 hoja ancla en un bundle de CAs confiables (p. ej. TSL INDOTEL).
 */
export function verifyCertificateChainAgainstCas(
  certPem: string,
  trustedCaPems: string[]
): { valid: boolean; reason?: string } {
  if (!Array.isArray(trustedCaPems) || trustedCaPems.length === 0) {
    return { valid: false, reason: "No hay certificados CA confiables cargados para validar la cadena." };
  }
  try {
    const cert = forge.pki.certificateFromPem(certPem);
    const caStore = forge.pki.createCaStore(trustedCaPems);
    forge.pki.verifyCertificateChain(caStore, [cert]);
    return { valid: true };
  } catch (err: any) {
    return {
      valid: false,
      reason: err?.message || "El certificado X.509 no ancla en ninguna CA autorizada.",
    };
  }
}
