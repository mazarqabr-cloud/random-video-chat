/**
 * Exact origin comparison. Legacy audit SEC-01: prefix matching on Referer
 * allowed https://allowed.example.evil.test to pass.
 */
export function originOf(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isAllowedRequestOrigin(
  headers: { origin?: string | undefined; referer?: string | undefined },
  allowed: readonly string[],
): boolean {
  const origin = originOf(headers.origin);
  if (origin) return allowed.includes(origin);
  const referer = originOf(headers.referer);
  if (referer) return allowed.includes(referer);
  return false;
}
