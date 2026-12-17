// Kinematic toy atmosphere, not an ephemeris. Degrees east, degrees north, and hours.
// No conversion from the Explore scene's visual radius to kilometres.
export const DEG = Math.PI / 180;
export const RADIUS_KM = 6200;
export const LIMIT_HOURS = 12;
export const tracers = [
  { name: '琥珀眼', lon: -29, lat: 16, width: 23, turn: 5.6 },
  { name: '北极冠', lon: 23, lat: 65, width: 17, turn: -6.1 },
  { name: '南风带', lon: 11, lat: -37, width: 14, turn: 4.9 },
];

export const wrap = lon => ((lon + 180) % 360 + 360) % 360 - 180;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
export const rate = lat => .65 + 1.9 * Math.cos(lat * DEG) ** 2 + .32 * Math.sin(4 * lat * DEG);
export const advect = (lon, lat, hours) => wrap(lon + rate(lat) * hours);
export const originAt = (lon, lat, hours) => ({lon: advect(lon, lat, -hours), lat});

export function measure({lon, lat}, hours) {
  if (![lon, lat, hours].every(Number.isFinite) || hours < 0 || hours > LIMIT_HOURS || Math.abs(lat) > 90) {
    throw new RangeError('Outside the cloud model');
  }
  const end = advect(lon, lat, hours);
  const arc = wrap(end - lon);
  const km = RADIUS_KM * DEG * arc * Math.cos(lat * DEG);
  return { lat, start: wrap(lon), end, hours, arc, km, speed: hours ? km / (3.6 * hours) : null };
}
