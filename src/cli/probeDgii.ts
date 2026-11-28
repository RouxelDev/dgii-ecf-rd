const targets: Array<{
  label: string;
  method: string;
  url: string;
  reqMethod?: string;
  reqHeaders?: string;
  kind?: "semilla" | "status";
}> = [
  {
    label: "TESTECF Semilla (GET)",
    method: "GET",
    url: "https://ecf.dgii.gov.do/testecf/autenticacion/api/Autenticacion/Semilla",
    kind: "semilla",
  },
  {
    label: "CERTECF Semilla (GET)",
    method: "GET",
    url: "https://ecf.dgii.gov.do/certecf/autenticacion/api/Autenticacion/Semilla",
    kind: "semilla",
  },
  {
    label: "PROD Semilla (GET)",
    method: "GET",
    url: "https://ecf.dgii.gov.do/ecf/autenticacion/api/Autenticacion/Semilla",
    kind: "semilla",
  },
  {
    label: "TESTECF ValidarSemilla (OPTIONS CORS)",
    method: "OPTIONS",
    url: "https://ecf.dgii.gov.do/testecf/autenticacion/api/Autenticacion/ValidarSemilla",
  },
  {
    label: "TESTECF Recepción e-CF (OPTIONS CORS)",
    method: "OPTIONS",
    url: "https://ecf.dgii.gov.do/testecf/recepcion/api/FacturasElectronicas",
  },
  {
    label: "TESTECF ConsultaResultado (OPTIONS GET CORS)",
    method: "OPTIONS",
    url: "https://ecf.dgii.gov.do/testecf/consultaresultado/api/Consultas/Estado?TrackId=test",
    reqMethod: "GET",
    reqHeaders: "authorization",
  },
  {
    label: "TESTECF RecepciónFC <250k (OPTIONS CORS)",
    method: "OPTIONS",
    url: "https://fc.dgii.gov.do/testecf/recepcionfc/api/recepcion/ecf",
  },
  {
    label: "Status Services DGII (ObtenerEstatus)",
    method: "GET",
    url: "https://statusecf.dgii.gov.do/api/EstatusServicios/ObtenerEstatus",
    kind: "status",
  },
];

async function main() {
  const statusApiKey = (process.env.DGII_STATUS_API_KEY || "").trim();
  for (const ep of targets) {
    const headers: Record<string, string> = {
      Origin: "https://example.com",
    };
    if (ep.kind === "status" && statusApiKey) {
      headers["Authorization"] = `Apikey ${statusApiKey}`;
    }
    if (ep.method === "OPTIONS") {
      headers["Access-Control-Request-Method"] = ep.reqMethod || "POST";
      headers["Access-Control-Request-Headers"] = ep.reqHeaders || "authorization,content-type";
    }
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 10_000);
      const res = await fetch(ep.url, { method: ep.method, headers, signal: controller.signal }).finally(() =>
        clearTimeout(t)
      );
      console.log(`\n[${ep.label}] -> HTTP ${res.status}`);
      console.log("  access-control-allow-origin :", res.headers.get("access-control-allow-origin"));
      console.log("  access-control-allow-methods:", res.headers.get("access-control-allow-methods"));
      if (ep.method === "GET") {
        const body = await res.text();
        console.log("  body:", body.slice(0, 220).replace(/\s+/g, " "));
        if (ep.kind === "status" && res.status === 401 && !statusApiKey) {
          console.log(
            "  nota: statusecf.dgii.gov.do requiere Authorization: Apikey (solicitar a facturacionelectronica@dgii.gov.do); usa Semilla arriba como sonda pública sin API Key."
          );
        }
      }
    } catch (err: any) {
      console.error(`\n[${ep.label}] ERROR:`, err?.message || err);
    }
  }
}

main();
