export const ID = 'dshep-i';
export const SYSTEM = 'dyson-horizon';
export const PARENT = 'dyson-shepherd';
export const NASA_SCAR = 'https://science.nasa.gov/resource/phoebe-hi-resolution-mosaic/';
export const NASA_STREAMER = 'https://science.nasa.gov/photojournal/streamer-genesis/';
export const BOUNDARY = 'Helios M1 是虚构自然卫星；Cassini 所见 Phoebe 撞击坑的明暗层与 Prometheus 扯出的环束是真实类比。月面与距离均属创作，下图只是近掠代理模型，不是实测、轨道解或戴森巨构。';

export function heliosIdentity(system, dest) {
  if (system?.id !== SYSTEM || dest?.id !== ID || dest.isMoon !== true || dest.parentId !== PARENT
      || (dest.systemId && dest.systemId !== SYSTEM)) return null;
  const host = system.planets?.find(p => p.id === PARENT && p.moons?.some(m => m.id === ID));
  return host ?? null;
}

export const DISTANCES = Object.freeze([1, 1.5, 2, 3]);
export const ELEVATIONS = Object.freeze([90, 35, 9]);
// Point-mass, weak rectilinear encounter limit: transverse impulse
// integral GM*b/(b*b+v*v*t*t)^(3/2) dt = 2GM/(v*b).
// Signed lateral shear from two *nearby* adjacent lanes, relative to b=1.
export function encounter(b) {
  if (!DISTANCES.includes(b)) throw new RangeError('Invalid normalized pass distance');
  const w = .14;
  const k = 1 / (b - w) - 1 / (b + w);
  const ref = 1 / (1 - w) - 1 / (1 + w);
  return { offset: b, impulse: 1 / b, contrast: k / ref };
}
export function lanePosition(x, lane, b) {
  const {contrast} = encounter(b);
  const trailing = Math.max(x - .27, 0);
  const window = (1 - Math.exp(-trailing * 22)) * Math.exp(-trailing * 2);
  return lane - contrast * (.19 + .04 * lane) * window * (.83 + .17 * Math.cos(trailing * 22 + lane * 19));
}
export function planeProject(x, y, elevation) {
  if (!ELEVATIONS.includes(elevation)) throw new RangeError('Invalid projection angle');
  return [x, y * Math.sin(elevation * Math.PI / 180)];
}

const normalize = (x, y, z) => {
  const l = Math.hypot(x,y,z);
  return [x/l,y/l,z/l];
};
export const SCARS = [
  [-.45,.34,.82,.33,.124,.044], [.43,-.34,.83,.16,.052,.020], [.18,.67,.61,.115,.039,.016],
  [-.70,-.56,.54,.118,.038,.018], [.46,.39,.77,.058,.020,.009], [.72,-.05,.65,.059,.026,.008],
  [.31,.31,-.88,.26,.092,.024], [-.54,-.36,-.77,.18,.052,.016], [.88,.42,-.25,.10,.030,.012],
  [.58,-.56,-.61,.14,.032,.011], [-.40,.61,-.65,.14,.035,.014], [-.95,-.28,-.26,.066,.029,.008],
  [-.72,.64,.22,.052,.022,.008], [-.64,.44,.62,.034,.016,.006], [-.29,.45,.82,.052,.016,.007],
  [.32,-.50,.81,.033,.013,.006], [.20,-.54,.81,.038,.017,.007], [.05,-.55,.84,.030,.013,.006],
  [.08,-.71,.68,.043,.018,.007], [-.38,.03,.92,.053,.016,.008], [-.31,.10,.94,.033,.013,.005],
  [.58,.24,.78,.034,.012,.005], [.50,-.18,.84,.045,.014,.007], [-.73,.18,.63,.047,.013,.006], [.64,-.48,-.60,.036,.014,.007], [.46,-.79,-.36,.043,.017,.005],
].map(([x,y,z,w,d,r]) => [...normalize(x,y,z),w,d,r]);

// Distance to the asymmetric scar; only the leading face exposes this wall.
export function rimDistance(x,y,z) {
  return y - (.36*x - .18 + .105*Math.sin(3.1*x) - .015*Math.sin(7.2*x+3*z));
}
export function surfaceRadius(x,y,z) {
  const phi = Math.atan2(z,x);
  const rho = 1 / Math.sqrt((x/1.02)**2 + (y/.87)**2 + (z/.96)**2);
  const d = rimDistance(x,y,z);
  const front = Math.max(0,z);
  const pinch = 1 - .61 * Math.exp(-((x-.16)**2)/.013);
  const cutStrength = front**1.5 * Math.max(0,1 - Math.abs(x+.065)**2.4*2.22)*pinch;
  const step = .054 * Math.tanh(d/(.049+.018*(1+x))) * cutStrength;
  const seam = .029 * Math.exp(-((d-.072)**2)/.0026)*cutStrength;
  const chip = .16 * Math.max(0,(.75*x-.44*y+.21*z))**2.2;
  const blocks=(1-y*y)*(.056*Math.sin(4*phi+1.8)*Math.cos(3.2*y)+.022*Math.cos(7*phi+8*y));
  let craters = 0;
  for (const [cx,cy,cz,w,deep,rim] of SCARS) {
    const u2 = (2 - 2*(x*cx+y*cy+z*cz))/(w*w);
    if (u2>2.7) continue;
    const u = Math.sqrt(Math.max(0,u2));
    const floor = Math.max(0, 1 - (u/.94)**2);
    craters += -deep*floor**.83 + rim*Math.exp(-((u-1.0)**2)/.022) - rim*.17*Math.exp(-((u-1.26)**2)/.045);
  }
  const waves = .018*Math.sin(8*x+4*y-3*z)*Math.sin(5*z+8*y)
    +.0052*Math.sin(19*x-7*z)*Math.sin(23*y+9*z)
    +.0019*Math.sin(44*x+26*y)*Math.sin(48*z-19*y);
  return rho + step + seam - chip + blocks + waves + craters;
}
