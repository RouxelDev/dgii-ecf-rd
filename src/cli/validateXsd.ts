import fs from "fs";
import path from "path";
import { DgiiXsdSchemaKey, SCHEMA_FILENAMES, validateXmlAgainstDgiiXsd } from "../xsdValidator";

async function main() {
  const args = process.argv.slice(2);
  const fileArg = args[0];
  const explicitKey = args[1] as DgiiXsdSchemaKey | undefined;

  if (!fileArg) {
    console.error("Uso: npm run validate-xsd -- <ruta-al-xml> [clave-esquema]");
    console.error("Claves válidas:", Object.keys(SCHEMA_FILENAMES).join(", "));
    process.exit(1);
  }

  const fullPath = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(fullPath)) {
    console.error(`Archivo no encontrado: ${fullPath}`);
    process.exit(1);
  }

  const xml = fs.readFileSync(fullPath, "utf8");
  const res = await validateXmlAgainstDgiiXsd(xml, explicitKey);

  if (res.valid) {
    console.log(`✅ XSD VÁLIDO [${res.schemaKey} -> ${res.schemaFile}]: ${fullPath}`);
    process.exit(0);
  } else {
    console.error(`❌ XSD INVÁLIDO [${res.schemaKey} -> ${res.schemaFile}]: ${fullPath}`);
    for (const err of res.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(2);
  }
}

main().catch((err) => {
  console.error("Error validando XSD:", err?.message || err);
  process.exit(1);
});
