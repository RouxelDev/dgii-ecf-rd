import fs from "fs";
import path from "path";
import { DOMParser } from "@xmldom/xmldom";

export type DgiiXsdSchemaKey =
  | "SEMILLA"
  | "RFCE_32"
  | "ARECF"
  | "ACECF"
  | "ANECF"
  | "31"
  | "32"
  | "33"
  | "34"
  | "41"
  | "43"
  | "44"
  | "45"
  | "46"
  | "47";

export const SCHEMA_FILENAMES: Record<DgiiXsdSchemaKey, string> = {
  SEMILLA: "Semilla v.1.0.xsd",
  RFCE_32: "RFCE 32 v.1.0.xsd",
  ARECF: "ARECF v1.0.xsd",
  ACECF: "ACECF v.1.0.xsd",
  ANECF: "ANECF v.1.0.xsd",
  "31": "e-CF 31 v.1.0.xsd",
  "32": "e-CF 32 v.1.0.xsd",
  "33": "e-CF 33 v.1.0.xsd",
  "34": "e-CF 34 v.1.0.xsd",
  "41": "e-CF 41 v.1.0.xsd",
  "43": "e-CF 43 v.1.0.xsd",
  "44": "e-CF 44 v.1.0.xsd",
  "45": "e-CF 45 v.1.0.xsd",
  "46": "e-CF 46 v.1.0.xsd",
  "47": "e-CF 47 v.1.0.xsd",
};

export interface XsdValidationResult {
  valid: boolean;
  schemaKey: DgiiXsdSchemaKey;
  schemaFile: string;
  errors: string[];
}

export function resolveSchemaPath(key: DgiiXsdSchemaKey): string {
  const filename = SCHEMA_FILENAMES[key];
  const candidates = [
    path.resolve(__dirname, "..", "schemas", filename),
    path.resolve(__dirname, "..", "..", "schemas", filename),
    path.resolve(process.cwd(), "schemas", filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`No se encontró el esquema DGII '${filename}'.`);
}

/**
 * Detecta automáticamente qué XSD oficial aplica según el nodo raíz y `<TipoeCF>` del XML.
 */
export function detectSchemaKeyFromXml(xml: string): DgiiXsdSchemaKey {
  const doc = new DOMParser().parseFromString(String(xml || "").replace(/^\uFEFF/, "").trim(), "text/xml");
  const rootName = String(doc?.documentElement?.localName || doc?.documentElement?.nodeName || "").trim();

  if (rootName === "SemillaModel") return "SEMILLA";
  if (rootName === "ARECF") return "ARECF";
  if (rootName === "ACECF") return "ACECF";
  if (rootName === "ANECF") return "ANECF";

  const tipoNodes = doc.getElementsByTagName("TipoeCF");
  const tipo = String(tipoNodes?.[0]?.textContent || "").trim() as DgiiXsdSchemaKey;

  if (rootName === "RFCE") return "RFCE_32";
  if (rootName === "ECF" && tipo in SCHEMA_FILENAMES) return tipo;

  throw new Error(`No se pudo determinar el esquema DGII para raíz '${rootName}' y TipoeCF '${tipo}'.`);
}

/**
 * Normaliza en memoria 3 inconsistencias sintácticas presentes en los archivos `.xsd` oficiales
 * publicados por la DGII cuando se compilan con validadores W3C XML Schema 1.0 estrictos (`libxml2`):
 * 1) `e-CF 31 v.1.0.xsd` declara un elemento de tipo `IndicadorServicioTodoIncluidoType` sin definir el `simpleType`.
 * 2) `ACECF v.1.0.xsd` y `RFCE 32 v.1.0.xsd` utilizan grupos PCRE `(?:...)` y `\-` en `<xs:pattern>`.
 *
 * Los archivos `.xsd` originales en `schemas/` jamás se alteran.
 */
export function prepareXsdForLibxml(rawXsd: string, key: DgiiXsdSchemaKey): string {
  let normalized = rawXsd.replace(/^\uFEFF/, "");

  // Convertir grupos no-capturantes PCRE (?:...) y escapes \- dentro de value="..." en <xs:pattern>
  normalized = normalized.replace(
    /(<(?:xs:)?pattern\b[^>]*\bvalue=)(["'])([\s\S]*?)(\2)/gi,
    (_m, prefix: string, quote: string, val: string, endQuote: string) => {
      const fixedVal = val.replace(/\(\?:/g, "(").replace(/\\-/g, "-");
      return `${prefix}${quote}${fixedVal}${endQuote}`;
    }
  );

  // Inyectar definición faltante de IndicadorServicioTodoIncluidoType en e-CF 31 v.1.0.xsd (tomada de e-CF 32 v.1.0.xsd)
  if (key === "31" && !normalized.includes('name="IndicadorServicioTodoIncluidoType"')) {
    const missingTypeDef = `
  <xs:simpleType name="IndicadorServicioTodoIncluidoType">
    <xs:restriction base="xs:integer">
      <xs:enumeration value="1"/>
    </xs:restriction>
  </xs:simpleType>
`;
    normalized = normalized.replace(/<\/xs:schema>/i, `${missingTypeDef}\n</xs:schema>`);
  }

  return normalized;
}

/**
 * Valida estrictamente un XML DGII contra el archivo XSD oficial correspondiente usando `libxml2-wasm`.
 */
export async function validateXmlAgainstDgiiXsd(
  xml: string,
  schemaKey?: DgiiXsdSchemaKey
): Promise<XsdValidationResult> {
  const key = schemaKey || detectSchemaKeyFromXml(xml);
  const schemaPath = resolveSchemaPath(key);
  const schemaFile = path.basename(schemaPath);
  const cleanXml = String(xml || "").replace(/^\uFEFF/, "").trim();

  // Preserva import() ESM nativo incluso cuando TypeScript compila a CommonJS (compatible con Node 20, 22 y 24)
  const nativeImport = new Function("specifier", "return import(specifier)") as (
    specifier: string
  ) => Promise<typeof import("libxml2-wasm")>;
  const { XmlDocument, XsdValidator } = await nativeImport("libxml2-wasm");
  let schemaDoc: any;
  let xmlDoc: any;
  let validator: any;

  try {
    const preparedXsd = prepareXsdForLibxml(fs.readFileSync(schemaPath, "utf8"), key);
    schemaDoc = XmlDocument.fromString(preparedXsd);
    validator = XsdValidator.fromDoc(schemaDoc);
    xmlDoc = XmlDocument.fromString(cleanXml);
    validator.validate(xmlDoc);
    return { valid: true, schemaKey: key, schemaFile, errors: [] };
  } catch (err: any) {
    const rawMsg = String(err?.message || err);
    const details = Array.isArray(err?.details)
      ? err.details.map((d: any) => String(d?.message || d).trim()).filter(Boolean)
      : [rawMsg];
    return { valid: false, schemaKey: key, schemaFile, errors: details };
  } finally {
    try { xmlDoc?.dispose?.(); } catch {}
    try { validator?.dispose?.(); } catch {}
    try { schemaDoc?.dispose?.(); } catch {}
  }
}
