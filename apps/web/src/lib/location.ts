/**
 * One-time location. The browser position is read once, resolved to a country by
 * the caller-supplied resolver, and only country/region/city leave the device.
 * Coordinates are never stored or transmitted by this application.
 */
export type DevicePositionResult =
  | { ok: true; latitude: number; longitude: number }
  | { ok: false; reason: 'denied' | 'unavailable' | 'unsupported' };

export function readDevicePositionOnce(timeoutMs = 10_000): Promise<DevicePositionResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve({ ok: false, reason: 'unsupported' });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ ok: true, latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => resolve({ ok: false, reason: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 600_000 },
    );
  });
}

/** Country list for manual selection, localised through Intl without a bundled dataset. */
export function countryOptions(locale: string): { code: string; name: string }[] {
  const codes = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  void codes;
  const regions = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').flatMap((a) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((b) => a + b));
  let names: Intl.DisplayNames;
  try { names = new Intl.DisplayNames([locale], { type: 'region' }); } catch { names = new Intl.DisplayNames(['en'], { type: 'region' }); }
  const result: { code: string; name: string }[] = [];
  for (const code of regions) {
    const name = names.of(code);
    if (name && name !== code) result.push({ code, name });
  }
  return result.sort((x, y) => x.name.localeCompare(y.name, locale));
}
