import fs from "fs";
const p = "apps/web/src/lib/api-client.ts";
let s = fs.readFileSync(p, "utf8");
const old = `  const message =
    details[0] ??
    (typeof parsed === "string" && parsed.trim()
      ? parsed
      : "NA�o foi possA-vel concluir a solicitaAA�o.");

  return new ApiError(response.status, message, details);`;
const neu = `  const message =
    details[0] ??
    (typeof parsed === "string" && parsed.trim()
      ? parsed
      : "Não foi possível concluir a solicitação.");

  if (response.status === 401 && typeof window !== 'undefined') {
    const current = window.location.pathname;
    if (current !== '/login' && current !== '/register') {
      window.location.href = '/login';
    }
  }

  return new ApiError(response.status, message, details);`;
if (!s.includes(old)) { console.log("NO"); process.exit(2); }
s = s.replace(old, neu);
fs.writeFileSync(p, s, "utf8");
console.log("OK");
