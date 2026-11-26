import { validateDominicanTaxId } from "../rncValidator";

const inputs = process.argv.slice(2);
if (inputs.length === 0) {
  console.error("Uso: npm run validate-rnc -- <rnc-o-cedula> [otro...]");
  process.exit(1);
}

let allValid = true;
for (const raw of inputs) {
  const res = validateDominicanTaxId(raw);
  if (res.valid) {
    console.log(`✅ ${res.type} válido: ${res.digits}`);
  } else {
    allValid = false;
    console.log(`❌ ${res.type} inválido (${raw}): ${res.reason}`);
  }
}

process.exit(allValid ? 0 : 1);
