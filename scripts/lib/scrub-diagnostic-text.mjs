export function scrubDiagnosticText(value) {
  return String(value || "")
    .replace(/(postgres(?:ql)?:\/\/)[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/((?:password|passwd|secret|secret_key|token|access_token|refresh_token|id_token|api_key|authorization|cookie|database_url|client_secret)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;&]+)/gi, "$1[REDACTED]")
    .replace(/([?&](?:access_token|refresh_token|id_token|api_key|client_secret|code|state)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/(set-cookie\s*:\s*)[^\r\n]+/gi, "$1[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]")
    .slice(-16000);
}
