export type DgiiPublicEnv = "testecf" | "certecf" | "ecf";

export interface BuildQrUrlInput {
  env: DgiiPublicEnv;
  rncEmisor: string;
  eNCF: string;
  montoTotal: number | string;
  codigoSeguridad: string;
  isRfce?: boolean;
  rncComprador?: string;
  fechaEmision?: string; // DD-MM-YYYY
  fechaFirma?: string; // DD-MM-YYYY HH:MM:SS
}

/**
 * Construye la URL oficial del Código QR DGII para Representación Impresa:
 * - RFCE (E32 < RD$250,000): `https://fc.dgii.gov.do/{env}/ConsultaTimbreFC?RncEmisor=...&ENCF=...&MontoTotal=...&CodigoSeguridad=...`
 * - e-CF estándar: `https://ecf.dgii.gov.do/{env}/ConsultaTimbre?RncEmisor=...&RncComprador=...&ENCF=...&FechaEmision=...&MontoTotal=...&FechaFirma=...&CodigoSeguridad=...`
 *
 * IMPORTANTE (regla oficial DGII verificada en campo):
 * - En `FechaFirma` DEBEN conservarse los dos puntos literales (`:`), p. ej. `25-11-2026%2014:30:05`, NUNCA `%3A`.
 * - En `CodigoSeguridad` SÍ debe aplicarse `encodeURIComponent` porque puede contener `+`, `/` o `=`.
 */
export function buildDgiiQrUrl(input: BuildQrUrlInput): string {
  const env = input.env;
  const monto =
    typeof input.montoTotal === "number"
      ? input.montoTotal.toFixed(2)
      : String(input.montoTotal).trim();
  const cleanCode = String(input.codigoSeguridad || "").replace(/\s+/g, "");

  if (input.isRfce) {
    return (
      `https://fc.dgii.gov.do/${env}/ConsultaTimbreFC` +
      `?RncEmisor=${encodeURIComponent(input.rncEmisor)}` +
      `&ENCF=${encodeURIComponent(input.eNCF)}` +
      `&MontoTotal=${encodeURIComponent(monto)}` +
      `&CodigoSeguridad=${encodeURIComponent(cleanCode)}`
    );
  }

  const encodedFechaFirma = encodeURIComponent(input.fechaFirma || "").replace(/%3A/gi, ":");
  const compradorPart = input.rncComprador
    ? `&RncComprador=${encodeURIComponent(input.rncComprador)}`
    : "";

  return (
    `https://ecf.dgii.gov.do/${env}/ConsultaTimbre` +
    `?RncEmisor=${encodeURIComponent(input.rncEmisor)}` +
    compradorPart +
    `&ENCF=${encodeURIComponent(input.eNCF)}` +
    `&FechaEmision=${encodeURIComponent(input.fechaEmision || "")}` +
    `&MontoTotal=${encodeURIComponent(monto)}` +
    `&FechaFirma=${encodedFechaFirma}` +
    `&CodigoSeguridad=${encodeURIComponent(cleanCode)}`
  );
}
