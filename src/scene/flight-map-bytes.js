// The optional web prefetch races app startup. Decide once and retain only
// the slices used by the regular, scene-independent CPU texture caches.
let bytes;
export function flightMapBytes(offset, count) {
  if (bytes === undefined) {
    bytes=globalThis.__flightMapBytes ?? null;
    if (typeof window!=='undefined') {
      delete window.__flightMapBytes;
      window.__flightMapsConsumed=true;
    }
  }
  if (!(bytes instanceof Uint8Array) || bytes.length!==768*768*4+2*1024*1024) return null;
  return bytes.subarray(offset,offset+count);
}
