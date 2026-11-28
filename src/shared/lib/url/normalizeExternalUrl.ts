const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["http:", "https:"]);

/** Normalizes a user-entered web URL and rejects executable/custom schemes. */
export function normalizeExternalUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(candidate);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function isSafeExternalUrl(value: string) {
  return normalizeExternalUrl(value) !== undefined;
}
