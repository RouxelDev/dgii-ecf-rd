export type DominicanTaxIdType = "RNC" | "CEDULA" | "INVALID";

export interface DominicanTaxIdValidation {
  raw: string;
  digits: string;
  type: DominicanTaxIdType;
  valid: boolean;
  reason?: string;
}

/**
 * Elimina guiones, espacios y cualquier carácter no numérico de un RNC o Cédula.
 */
export function normalizeRncOrCedula(raw: string): string {
  return String(raw || "").replace(/\D+/g, "");
}

/**
 * Valida dígito verificador Módulo 11 oficial DGII para RNC de 9 dígitos.
 * Pesos oficiales: [7, 9, 8, 6, 5, 4, 3, 2].
 */
export function validateRncMod11(input: string): boolean {
  const clean = normalizeRncOrCedula(input);
  if (!/^\d{9}$/.test(clean)) return false;
  if (/^(\d)\1{8}$/.test(clean)) return false;

  const weights = [7, 9, 8, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += Number(clean[i]) * weights[i];
  }
  const rem = sum % 11;
  const expected = rem === 0 ? 2 : rem === 1 ? 1 : 11 - rem;
  return expected === Number(clean[8]);
}

/**
 * Valida dígito verificador Luhn (Módulo 10) oficial JCE para Cédula de 11 dígitos.
 */
export function validateCedulaLuhn(input: string): boolean {
  const clean = normalizeRncOrCedula(input);
  if (!/^\d{11}$/.test(clean)) return false;
  if (/^(\d)\1{10}$/.test(clean)) return false;

  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let n = Number(clean[i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(clean[10]);
}

/**
 * Detecta si una cadena es RNC (9 dígitos) o Cédula (11 dígitos) y verifica su dígito verificador.
 */
export function validateDominicanTaxId(raw: string): DominicanTaxIdValidation {
  const digits = normalizeRncOrCedula(raw);
  if (digits.length === 9) {
    const valid = validateRncMod11(digits);
    return {
      raw,
      digits,
      type: "RNC",
      valid,
      ...(valid ? {} : { reason: "Dígito verificador Módulo 11 de RNC inválido o dígitos repetidos." }),
    };
  }
  if (digits.length === 11) {
    const valid = validateCedulaLuhn(digits);
    return {
      raw,
      digits,
      type: "CEDULA",
      valid,
      ...(valid ? {} : { reason: "Dígito verificador Luhn (Mod 10) de Cédula inválido o dígitos repetidos." }),
    };
  }
  return {
    raw,
    digits,
    type: "INVALID",
    valid: false,
    reason: `Longitud inválida (${digits.length} dígitos): se requieren 9 dígitos (RNC) o 11 dígitos (Cédula).`,
  };
}
