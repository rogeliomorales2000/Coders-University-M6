const PATTERNS: RegExp[] = [
  /MCP_ENCRYPTION_KEY\s*=\s*[^\s]+/gi,
  /DATABASE_URL\s*=\s*[^\s]+/gi,
  /JWT_SECRET\s*=\s*[^\s]+/gi,
  /AUTH_COOKIE_NAME\s*=\s*[^\s]+/gi,
  /OLLAMA_API_KEY\s*=\s*[^\s]+/gi,
  /Authorization:\s*Bearer\s+[A-Za-z0-9._-]+/gi,
];

export function redactLikelySecrets(text: string): string {
  let out = text;
  for (const re of PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}
