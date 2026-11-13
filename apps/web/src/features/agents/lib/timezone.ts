const FALLBACK_TIMEZONES = [
  "UTC",
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Recife",
  "America/Fortaleza",
  "America/Bahia",
  "America/Belem",
  "America/Cuiaba",
  "America/Porto_Velho",
  "America/Rio_Branco",
  "America/Noronha",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/Bogota",
  "America/Lima",
  "America/Buenos_Aires",
  "America/Santiago",
  "Europe/Lisbon",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Rome",
  "Europe/Amsterdam",
  "Europe/Moscow",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Australia/Sydney",
  "Pacific/Auckland",
];

function buildTimezoneOptions() {
  try {
    const supported = Intl.supportedValuesOf("timeZone");
    const all = supported.includes("UTC") ? supported : ["UTC", ...supported];
    return [...new Set(all)].sort((a, b) => a.localeCompare(b, "pt-BR"));
  } catch {
    return FALLBACK_TIMEZONES;
  }
}

export const timezoneOptions = buildTimezoneOptions();

export function isValidTimezone(value: string) {
  if (!value.trim()) return false;

  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
