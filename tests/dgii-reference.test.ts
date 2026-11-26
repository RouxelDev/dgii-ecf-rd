import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildDgiiQrUrl,
  extractCodigoSeguridad,
  generateEphemeralTestCert,
  signDgiiXml,
  validateCedulaLuhn,
  validateDominicanTaxId,
  validateRncMod11,
  validateXmlAgainstDgiiXsd,
  verifyXmlSignature,
} from "../src/index";

const ROOT_DIR = path.resolve(__dirname, "..");

describe("dgii-ecf-rd — Referencia Técnica, XSDs, Firmas, QR, RNC y Catálogos", () => {
  it("1. Todos los 16 archivos XML de ejemplo pasan firma XMLDSig y validación XSD oficial DGII", async () => {
    const xmlDir = path.join(ROOT_DIR, "examples", "xml");
    const xmlFiles = fs.readdirSync(xmlDir).filter((f) => f.endsWith(".xml")).sort();
    assert.equal(xmlFiles.length, 16);

    for (const file of xmlFiles) {
      const xml = fs.readFileSync(path.join(xmlDir, file), "utf8");
      const sigRes = verifyXmlSignature(xml);
      assert.equal(sigRes.valid, true, `Firma XMLDSig falló en ${file}: ${sigRes.reason || ""}`);

      const xsdRes = await validateXmlAgainstDgiiXsd(xml);
      assert.equal(
        xsdRes.valid,
        true,
        `XSD falló en ${file} (${xsdRes.schemaFile}): ${xsdRes.errors.join("; ")}`
      );
      assert.equal(xsdRes.errors.length, 0);
    }
  });

  it("2. XMLDSig C14N firma preservando nodos vacíos sin romper digest y extrae CodigoSeguridad de 6 caracteres", async () => {
    const cert = generateEphemeralTestCert("131000001", "EMPRESA EJEMPLO SRL");
    const unsignedSemilla = `<?xml version="1.0" encoding="utf-8"?>
<SemillaModel xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <valor>nonce-demo-123456</valor>
  <fecha>2026-11-25T14:30:05.0000000-04:00</fecha>
</SemillaModel>`;

    const signed = signDgiiXml(unsignedSemilla, cert, "SemillaModel");
    const verified = verifyXmlSignature(signed);
    assert.equal(verified.valid, true);

    const code = extractCodigoSeguridad(signed);
    assert.equal(code.length, 6);
    assert.equal(/\s/.test(code), false);

    const xsdCheck = await validateXmlAgainstDgiiXsd(signed, "SEMILLA");
    assert.equal(xsdCheck.valid, true);
  });

  it("3. QR URL preserva ':' literales en FechaFirma, codifica CodigoSeguridad y usa ConsultaTimbreFC en RFCE", () => {
    const ecfQr = buildDgiiQrUrl({
      env: "testecf",
      rncEmisor: "131000001",
      rncComprador: "101010101",
      eNCF: "E310000000001",
      fechaEmision: "25-11-2026",
      montoTotal: 1180,
      fechaFirma: "25-11-2026 14:30:05",
      codigoSeguridad: "Ab+3/=",
    });

    assert.ok(ecfQr.startsWith("https://ecf.dgii.gov.do/testecf/ConsultaTimbre?"));
    assert.ok(ecfQr.includes("FechaFirma=25-11-2026%2014:30:05"));
    assert.equal(ecfQr.includes("%3A"), false);
    assert.ok(ecfQr.includes("CodigoSeguridad=Ab%2B3%2F%3D"));

    const rfceQr = buildDgiiQrUrl({
      env: "ecf",
      rncEmisor: "131000001",
      eNCF: "E320000000001",
      montoTotal: 500,
      codigoSeguridad: "XyZ123",
      isRfce: true,
    });
    assert.equal(
      rfceQr,
      "https://fc.dgii.gov.do/ecf/ConsultaTimbreFC?RncEmisor=131000001&ENCF=E320000000001&MontoTotal=500.00&CodigoSeguridad=XyZ123"
    );
  });

  it("4. Validadores matemáticos de RNC (Módulo 11 DGII) y Cédula (Luhn Mod 10 JCE)", () => {
    assert.equal(validateRncMod11("131000002"), true);
    assert.equal(validateRncMod11("131-00000-2"), true);
    assert.equal(validateRncMod11("101010101"), true);
    assert.equal(validateRncMod11("131000001"), false);
    assert.equal(validateRncMod11("111111111"), false);

    assert.equal(validateCedulaLuhn("00100000009"), true);
    assert.equal(validateCedulaLuhn("00100000008"), false);
    assert.equal(validateCedulaLuhn("00000000000"), false);

    const bad = validateDominicanTaxId("12345");
    assert.equal(bad.valid, false);
    assert.equal(bad.type, "INVALID");
  });

  it("5. Integridad de catálogos oficiales (582 códigos Tabla III, 62 unidades, 17 monedas, 10 e-CF + 4 Serie B)", () => {
    const catDir = path.join(ROOT_DIR, "catalogs");

    const tabla3 = JSON.parse(fs.readFileSync(path.join(catDir, "tabla3-provincias-municipios.json"), "utf8"));
    assert.equal(tabla3.items.length, 582);

    const tabla3Csv = fs
      .readFileSync(path.join(catDir, "tabla3-provincias-municipios.csv"), "utf8")
      .trim()
      .split(/\r?\n/);
    assert.equal(tabla3Csv.length, 583); // header + 582

    const unidades = JSON.parse(fs.readFileSync(path.join(catDir, "unidades-medida.json"), "utf8"));
    assert.equal(unidades.items.length, 62);

    const monedas = JSON.parse(fs.readFileSync(path.join(catDir, "monedas-validas.json"), "utf8"));
    assert.equal(monedas.items.length, 17);

    const tipos = JSON.parse(fs.readFileSync(path.join(catDir, "tipos-ecf-y-serie-b.json"), "utf8"));
    assert.equal(tipos.tiposEcf.length, 10);
    assert.equal(tipos.contingenciaSerieB.length, 4);
  });
});
