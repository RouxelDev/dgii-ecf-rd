import crypto from "crypto";
import { DOMParser } from "@xmldom/xmldom";
import forge from "node-forge";
import { SignedXml } from "xml-crypto";
import { verifyCertificateChainAgainstCas } from "./tslIndotel";

export const DGII_C14N_URI = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
export const DGII_RSA_SHA256_URI = "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";
export const DGII_SHA256_DIGEST_URI = "http://www.w3.org/2001/04/xmlenc#sha256";
export const DGII_ENVELOPED_URI = "http://www.w3.org/2000/09/xmldsig#enveloped-signature";

export interface SigningCredentials {
  keyPem: string;
  certPem: string;
}

/**
 * Elimina comentarios y nodos de texto que solo contienen espacios/saltos de línea
 * ANTES de canonicalizar/firmar sin re-serializar el DOM completo.
 *
 * Por qué es crítico para DGII: varias librerías wrappers hacen `doc.toString()` tras
 * modificar el XML, convirtiendo `<Comprador></Comprador>` en `<Comprador/>` o alterando
 * el orden lexicográfico de atributos/namespaces y rompiendo el DigestValue en Semilla/RFCE/E32.
 */
function stripWhitespaceTextNodes(node: any): void {
  if (!node?.childNodes) return;
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes[i];
    if (child.nodeType === 8 || (child.nodeType === 3 && !/\S/.test(child.nodeValue || ""))) {
      node.removeChild(child);
      i--;
    } else if (child.nodeType === 1) {
      stripWhitespaceTextNodes(child);
    }
  }
}

/**
 * Firma un documento XML DGII (`ECF`, `RFCE`, `SemillaModel`, `ARECF`, `ACECF`, `ANECF`)
 * usando XMLDSig Enveloped Signature + C14N Inclusivo W3C + RSA-SHA256.
 */
export function signDgiiXml(xml: string, creds: SigningCredentials, rootTagName?: string): string {
  const cleanedXml = String(xml || "").replace(/^\uFEFF/, "").trim();
  if (!cleanedXml) {
    throw new Error("El XML a firmar está vacío.");
  }

  let parseError: string | null = null;
  const doc = new DOMParser({
    onError: (level: string, msg?: any) => {
      if (level === "error" || level === "fatalError") {
        parseError = String(msg || "Error de sintaxis XML");
      }
    },
  } as any).parseFromString(cleanedXml, "text/xml");

  const root = doc?.documentElement;
  if (parseError || !root || root.localName === "parsererror" || root.nodeName === "parsererror") {
    throw new Error(`XML inválido para firmar: ${parseError || "error de sintaxis"}`);
  }

  const targetRoot = (rootTagName || root.localName || root.nodeName || "").replace(/^[^:]+:/, "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9._-]{0,63}$/.test(targetRoot)) {
    throw new Error(`Nombre de raíz XML no válido: '${targetRoot}'.`);
  }

  stripWhitespaceTextNodes(doc);

  const sig = new SignedXml({
    privateKey: creds.keyPem,
    publicCert: creds.certPem,
    signatureAlgorithm: DGII_RSA_SHA256_URI,
    canonicalizationAlgorithm: DGII_C14N_URI,
  });

  sig.addReference({
    xpath: `//*[local-name(.)='${targetRoot}']`,
    digestAlgorithm: DGII_SHA256_DIGEST_URI,
    transforms: [DGII_ENVELOPED_URI],
    isEmptyUri: true,
  });

  sig.computeSignature(doc.toString(), {
    location: { reference: `//*[local-name(.)='${targetRoot}']`, action: "append" },
  });

  const signedXml = sig.getSignedXml();
  return signedXml.startsWith("<?xml") ? signedXml : `<?xml version="1.0" encoding="utf-8"?>${signedXml}`;
}

/**
 * Extrae los primeros 6 caracteres sin espacios del `<SignatureValue>` (CodigoSeguridad del QR).
 */
export function extractCodigoSeguridad(signedXml: string): string {
  const match = /<(?:[A-Za-z0-9_-]+:)?SignatureValue[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_-]+:)?SignatureValue>/i.exec(
    signedXml
  );
  if (!match?.[1]) {
    throw new Error("El XML firmado no contiene <SignatureValue>.");
  }
  const compact = match[1].replace(/\s+/g, "");
  if (compact.length < 6) {
    throw new Error("El <SignatureValue> tiene menos de 6 caracteres.");
  }
  return compact.slice(0, 6);
}

/**
 * Verifica criptográficamente una firma XMLDSig incrustada contra el certificado X.509 incluido en `<KeyInfo>`,
 * y opcionalmente valida que dicho certificado ancle en un bundle de CAs confiables (ej. TSL oficial INDOTEL).
 */
export function verifyXmlSignature(
  signedXml: string,
  options?: { trustedCaPems?: string[]; requireTrustedCa?: boolean }
): { valid: boolean; reason?: string; signerCertPem?: string } {
  try {
    const cleaned = String(signedXml || "").replace(/^\uFEFF/, "").trim();
    const doc = new DOMParser().parseFromString(cleaned, "text/xml");
    const sigNodes = doc.getElementsByTagName("Signature");
    if (!sigNodes || sigNodes.length !== 1) {
      return { valid: false, reason: `Se esperaba exactamente 1 nodo <Signature>, encontrados: ${sigNodes?.length || 0}` };
    }
    const certNode = doc.getElementsByTagName("X509Certificate")?.[0];
    const certB64 = String(certNode?.textContent || "").replace(/\s+/g, "");
    if (!certB64) {
      return { valid: false, reason: "Falta <X509Certificate> dentro de <KeyInfo>." };
    }
    const certPem = `-----BEGIN CERTIFICATE-----\n${certB64.match(/.{1,64}/g)?.join("\n")}\n-----END CERTIFICATE-----`;
    const sig = new SignedXml({ publicCert: certPem });
    sig.loadSignature(sigNodes[0] as any);
    const valid = sig.checkSignature(cleaned);
    if (!valid) {
      return { valid: false, reason: "Firma criptográfica XMLDSig inválida." };
    }

    const shouldVerifyCa = Boolean(
      options?.requireTrustedCa || (Array.isArray(options?.trustedCaPems) && options.trustedCaPems.length > 0 && options?.requireTrustedCa !== false)
    );
    if (shouldVerifyCa) {
      const caCheck = verifyCertificateChainAgainstCas(certPem, options?.trustedCaPems || []);
      if (!caCheck.valid) {
        return { valid: false, reason: caCheck.reason || "Certificado no emitido por una CA autorizada." };
      }
    }

    return { valid: true, signerCertPem: certPem };
  } catch (err: any) {
    return { valid: false, reason: err?.message || String(err) };
  }
}

/**
 * Genera un par clave privada RSA-2048 + certificado X.509 autofirmado efímero para pruebas locales / ejemplos XSD.
 * Nota: la DGII real (`testecf`, `certecf`, `ecf`) exige certificados tributarios emitidos por entidades INDOTEL.
 */
export function generateEphemeralTestCert(rnc = "131000001", legalName = "EMPRESA EJEMPLO SRL"): SigningCredentials {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.publicKeyFromPem(publicKey);
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 60_000);
  cert.validity.notAfter = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const attrs = [
    { name: "commonName", value: `${legalName} (RNC ${rnc})` },
    { name: "organizationName", value: legalName },
    { name: "serialNumber", value: `RNC-${rnc}` },
    { name: "countryName", value: "DO" },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(forge.pki.privateKeyFromPem(privateKey), forge.md.sha256.create());

  return {
    keyPem: privateKey,
    certPem: forge.pki.certificateToPem(cert),
  };
}

/**
 * Lee credenciales PEM directamente desde un archivo binario `.p12` / `.pfx` con su contraseña.
 */
export function loadP12Buffer(p12Buffer: Buffer, passphrase: string): SigningCredentials {
  const asn1 = forge.asn1.fromDer(p12Buffer.toString("binary"));
  const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, passphrase);
  const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || [];
  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];

  const privateKey = keyBags[0]?.key;
  if (!privateKey) throw new Error("No se encontró llave privada en el archivo .p12.");

  const expectedModulus = (privateKey as forge.pki.rsa.PrivateKey).n.toString(16);
  const matchingCert =
    certBags.find((b) => {
      const pub = b.cert?.publicKey as forge.pki.rsa.PublicKey | undefined;
      return pub?.n && pub.n.toString(16) === expectedModulus;
    })?.cert || certBags[0]?.cert;

  if (!matchingCert) throw new Error("No se encontró certificado X.509 compatible en el archivo .p12.");

  return {
    keyPem: forge.pki.privateKeyToPem(privateKey),
    certPem: forge.pki.certificateToPem(matchingCert),
  };
}
