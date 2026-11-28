import fs from "fs";
import path from "path";
import { fetchIndotelTrustedCaBundle, INDOTEL_TSL_BROWSER_URL, INDOTEL_TSL_XML_URL } from "../tslIndotel";

function parseOutArg(argv: string[]): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--out" && argv[i + 1]) {
      return argv[i + 1];
    }
    if (arg.startsWith("--out=")) {
      return arg.slice("--out=".length);
    }
  }
  return null;
}

async function main() {
  const outArg = parseOutArg(process.argv.slice(2));
  console.log(`Descargando TSL oficial INDOTEL: ${INDOTEL_TSL_XML_URL}`);
  console.log(`Portal visor: ${INDOTEL_TSL_BROWSER_URL}\n`);

  const bundle = await fetchIndotelTrustedCaBundle();
  console.log(`Secuencia TSL       : #${bundle.sequenceNumber || "--"}`);
  console.log(`Fecha emisión       : ${bundle.issueDate || "--"}`);
  console.log(`Próxima actualización: ${bundle.nextUpdate || "--"}`);
  console.log(`CAs vigentes extraídas: ${bundle.certificates.length}\n`);

  bundle.certificates.forEach((c, idx) => {
    console.log(
      `  ${String(idx + 1).padStart(2, "0")}. ${c.subjectCN} | Emisor: ${c.issuerCN} | Vence: ${c.notAfter.slice(0, 10)}`
    );
  });

  if (outArg) {
    const absOut = path.resolve(process.cwd(), outArg);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, bundle.pemBundle + "\n", "utf8");
    console.log(`\nBundle PEM guardado en: ${absOut}`);
  } else {
    console.log("\nTip: pasa `-- --out ./indotel-cas.pem` para exportar el archivo PEM combinado.");
  }
}

main().catch((err: any) => {
  console.error("Error sincronizando TSL INDOTEL:", err?.message || err);
  process.exit(1);
});
