// Observation anchors reused by the gallery and the orbit plume. See
// docs/IO_NATURAL_STAGE.md for provenance and the limits of this model.
export const IO_RADIUS_KM = 1821.5;
export const IO_PELE = Object.freeze({ latitude: -18.71, longitudeWest: 255.28, plumeHeightKm: 300, falloutRadiusKm: 650 });
export const IO_PILLAN = Object.freeze({ latitude: -12.30, longitudeWest: 243.29, darkDepositRadiusKm: 200 });

// Absence of metadata is not proof of Sol. Only the caller that owns the
// atlas catalog or its selected route can establish that provenance.
export function isSolarIo(moon, {target, system, parent, parentId, procedural=false, canonical=false} = {}) {
  if (moon?.id !== 'io' || (target?.id != null && target.id !== moon.id)
      || procedural || moon.procedural || target?.procedural || system?.procedural || parent?.procedural) return false;
  const systems=[moon.systemId,target?.systemId,system?.id,parent?.systemId];
  const parents=[moon.parentId,target?.parentId,parentId,parent?.id];
  if (systems.some(id=>id != null && id !== 'sol')
      || parents.some(id=>id != null && id !== 'jupiter')) return false;
  return canonical || (systems.includes('sol') && parents.includes('jupiter'));
}

// North is +Y, 0° is +X, positive west goes towards -Z. Unit directions
// cover both poles and the 0°/360° boundary without a map projection.
export function ioDirection({latitude,longitudeWest}) {
  const y=latitude*Math.PI/180, east=-longitudeWest*Math.PI/180;
  return [Math.cos(y)*Math.cos(east),Math.sin(y),Math.cos(y)*Math.sin(east)];
}
const glVec = place => 'vec3('+ioDirection(place).map(n=>n.toFixed(8)).join(',')+')';
const cord = km => (2*Math.sin(km/(2*IO_RADIUS_KM))).toFixed(8);

// Additional approximate eruption centres retained from the previous model.
const IO_LOKI = { latitude: 13.0, longitudeWest: 308.8 };
const IO_PROMETHEUS = { latitude: -1.5, longitudeWest: 153.9 };
const IO_TVASHTAR = { latitude: 62.8, longitudeWest: 123.5 };
const IO_AMIRANI = { latitude: 24.5, longitudeWest: 114.7 };
const IO_CULANN = { latitude: -20.2, longitudeWest: 160.2 };
const IO_RA_PATERA = { latitude: -8.7, longitudeWest: 324.7 };
const IO_MARDUK = { latitude: -29.3, longitudeWest: 209.7 };
const IO_MASUBI = { latitude: -49.6, longitudeWest: 56.2 };
const IO_ZAMAMA = { latitude: 18.4, longitudeWest: 172.6 };
const IO_CHAAC = { latitude: 11.9, longitudeWest: 157.4 };
const IO_BABBAR = { latitude: -39.8, longitudeWest: 272.0 };
const IO_KANEHEKILI = { latitude: -18.2, longitudeWest: 33.6 };
const IO_GISH_BAR = { latitude: 16.2, longitudeWest: 90.3 };

// Procedural reconstruction. All outlines, relative heights, linear RGB
// colours and heat weights below are authored, with no DEM or temperature map.
export const IO_SURFACE_VERSION = 'io-sulfur-v2';
export const IO_SURFACE_SEED = 0x10b0a441;
// Three exact lattice offsets. Keep bit operations on the JS side for ES 1.00.
const ioSeed = [IO_SURFACE_SEED & 1023, (IO_SURFACE_SEED >>> 10) & 2047, IO_SURFACE_SEED >>> 21]
  .map(n => n.toFixed(1)).join(', ');

export const ioNaturalSurface = /* glsl */ `
// The two host shaders have different noise3 implementations.
float ioHash(vec3 cell) {
  vec3 q = fract((cell + vec3(${ioSeed})) * vec3(.1031, .11369, .13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}
float ioResolved(float span) {
  return 1.0 - smoothstep(0.23, 0.85, span);
}
float ioNoise(vec3 x, float span) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  const vec3 u = vec3(1.0, 0.0, 0.0);
  const vec3 v = vec3(0.0, 1.0, 0.0);
  const vec3 w = vec3(0.0, 0.0, 1.0);
  float a = mix(ioHash(i), ioHash(i + u), f.x);
  float b = mix(ioHash(i + v), ioHash(i + u + v), f.x);
  float c = mix(ioHash(i + w), ioHash(i + u + w), f.x);
  float d = mix(ioHash(i + v + w), ioHash(i + u + v + w), f.x);
  return mix(0.5, mix(mix(a, b, f.y), mix(c, d, f.y), f.z), ioResolved(span));
}
float ioFbm(vec3 p, float span) {
  float a = ioNoise(p, span);
  float b = ioNoise(p * 2.07 + vec3(4.3, 1.9, 6.1), span * 2.07);
  float c = ioNoise(p * 4.31 + vec3(2.7, 8.4, 3.5), span * 4.31);
  float d = ioNoise(p * 8.93 + vec3(6.9, 3.1, 7.2), span * 8.93);
  return a * 0.50 + b * 0.27 + c * 0.15 + d * 0.08;
}

// Approximate pixel coverage of a compact vent. Broaden the kernel as it
// becomes unresolved, reducing peak radiance in proportion to the area.
float ioHotSpot(float dist, float radius, float pixel) {
  float area = radius * radius;
  float spread = area + pixel * pixel;
  return (area / spread) * (1.0 - smoothstep(.24, 1.0, dist * inversesqrt(spread)));
}

// Composite premultiplied layers separately, so adjacent fallout cannot
// erase exposed lava and neither mask implies visible thermal emission.
struct IoVolcanism {
  vec4 deposits;
  vec4 flows;
  float relief;
  float heat;
};
void ioCover(inout vec4 layer, vec3 color, float amount) {
  layer = mix(layer, vec4(color, 1.0), amount);
}

void ioCaldera(vec3 p, float pixel, vec3 site, float rad, float haloRad, float warp,
               vec3 haloCol, float haloStr, vec3 flowCol, float hotWeight,
               inout IoVolcanism vents) {
  vec3 dvec = p - site;
  float dist = length(dvec);
  if (dist > haloRad * 1.45) return;
  float ang = ioNoise(p * 21.0 + site * 13.7, pixel * 21.0) - 0.5;
  float lobe = ioNoise(p * 9.5 + site * 7.3, pixel * 9.5) - 0.5;
  float haloD = dist + (ang * 0.16 + lobe * 0.30) * haloRad;
  float halo = (1.0 - smoothstep(rad * 1.15, haloRad, haloD)) * smoothstep(.42, 1.63, dist / rad + .65 * ang);
  float haloBreak = mix(0.48, 1.0, smoothstep(-0.32, 0.28, ang));
  ioCover(vents.deposits, haloCol, halo * haloStr * haloBreak * ioResolved(pixel / haloRad));

  // Route one tongue and a weaker side lobe in a fixed local tangent plane.
  // A shared rock field bends the banks and interrupts the exposed scarp.
  vec3 tangent = normalize(cross(site, vec3(.43, .81, .27)));
  float bearing = dot(site, vec3(11.4, 4.2, 5.7));
  vec3 axis = cos(bearing) * tangent + sin(bearing) * cross(site, tangent);
  float extent = .5 + .5 * sin(dot(site, vec3(5.6, 9.8, 16.0)));
  float along = dot(dvec, axis) / rad;
  float across = dot(dvec, cross(site, axis)) / rad;
  float bank = ioNoise(p * 37.0 + site * 4.0, pixel * 37.0) - .5;
  float r = length(dvec / rad - (.14 + .22 * extent) * along * axis)
    * (1.0 + (.43 * ang + .20 * lobe + .16 * bank) * warp);
  float span = pixel / rad;
  float bend = .82 * ang + .52 * bank + .44 * lobe;
  float tongue = (1.0 - smoothstep(.08, .55 + .32 * bank, abs(across + bend)))
    * smoothstep(-.35, .42, along) * (1.0 - smoothstep(1.1, 2.15 + 1.45 * extent, along + .48 * ang));
  float side = (1.0 - smoothstep(.05, .40, abs(along + .46 * across - bend)))
    * smoothstep(-.24, .52, across) * (1.0 - smoothstep(.83, 2.1, across + .38 * bank));
  float flow = max(tongue, side * (.72 - .63 * extent)) * ioResolved(span * 1.6);
  float floorMask = (1.0 - smoothstep(.39, .90 + .18 * bank, r)) * ioResolved(span);
  float scarp = smoothstep(-.10, .26, ang + .62 * lobe + .38 * bank - .14 * along);
  float rimMask = (1.0 - smoothstep(0.0, .34, abs(r - .92))) * scarp * ioResolved(span * 2.8);
  ioCover(vents.flows, flowCol, flow * (.64 + .24 * ang));
  ioCover(vents.flows, mix(vec3(.045,.036,.032), flowCol, ang + .5), floorMask * (.80 + .14 * extent));
  vents.relief += rimMask * .028 - floorMask * .083 - flow * .014;
  vents.heat = max(vents.heat, ioHotSpot(dist, rad * .19, pixel) * hotWeight);
}

void ioSurface(vec3 p, out vec3 albedo, out float height, out float lava) {
  // The least resolved screen axis controls every layer, even at the limb.
  // Measure it once, outside divergent site branches. Both hosts derive
  // their world-space relief normal from the combined relative height below.
  float pixel = max(length(dFdx(p)), length(dFdy(p)));
  vec3 qWarp = vec3(
    ioNoise(p * 2.9 + vec3(1.7, 5.2, 3.1), pixel * 2.9),
    ioNoise(p * 2.9 + vec3(8.3, 2.1, 6.4), pixel * 2.9),
    ioNoise(p * 2.9 + vec3(4.6, 7.9, 1.3), pixel * 2.9)
  ) - .5;
  float macro = ioFbm(p * 2.35 + qWarp * .85, pixel * 3.6);
  float terrain = ioNoise(p * 4.25 + qWarp * 1.15 + vec3(7.1, 3.3, 1.6), pixel * 6.5);
  float small = ioNoise(p * 15.5 + 1.85 * terrain + qWarp * .55, pixel * 22.0);

  // Narrow fault scarps within scattered blocks, separate from frost colour.
  float fault = ioNoise(p * 5.8 + qWarp * 1.1 + vec3(11.2, 3.7, 8.9), pixel * 8.0);
  float blocks = ioNoise(p * 2.7 + vec3(3.4, 9.1, 2.2), pixel * 2.7);
  float ridge = 1.0 - smoothstep(.012, .21, abs(fault - .5 + .09 * (small - .5)));
  float mountains = ridge * smoothstep(.57, .84, blocks) * ioResolved(pixel * 19.0);
  height = 0.0;
  #ifndef IO_DISABLE_GLOBAL_RELIEF
    height = .19 * macro + .11 * terrain + .042 * small + .27 * mountains;
  #endif

  float stipple = .5;
  float grain = 0.0;
  IoVolcanism vents = IoVolcanism(vec4(0.0), vec4(0.0), 0.0, 0.0);
  #ifndef IO_DISABLE_MICRO
    stipple = ioNoise(p * 46.0 + small * 1.8, pixel * 62.0);
    grain = ioNoise(p * 118.0 + terrain * 5.5, pixel * 136.0) - .5;
    height += .016 * (stipple - .5) + .009 * grain;

    // Synthetic small paterae. Constrain both the centre and its entire
    // apron to the same 3D cell so that no material clips at a cell face.
    vec3 cp = p * 9.5 + qWarp * .35;
    float hCell = ioHash(floor(cp));
    float cRad = .075 + .11 * fract(hCell * 71.3);
    vec3 cOff = (fract(hCell * vec3(13.7, 29.3, 47.9)) - .5) * (.96 - 4.0 * cRad);
    float cDist = length(fract(cp) - .5 - cOff) / cRad;
    float hasPit = smoothstep(.36, .64, hCell) * smoothstep(.22, .56, terrain);
    float span = pixel * 10.5 / cRad;
    float pitFloor = (1.0 - smoothstep(.55, 1.0, cDist)) * hasPit * ioResolved(span);
    float pitHalo = (1.0 - smoothstep(1.0, 2.0, cDist)) * hasPit * ioResolved(span * .5);
    vec3 pitColor = mix(vec3(.76,.44,.13), vec3(.86,.82,.62), fract(hCell * 19.1));
    ioCover(vents.deposits, pitColor, pitHalo * .38);
    ioCover(vents.flows, vec3(.075,.055,.042), pitFloor * .86);
    height -= .068 * pitFloor;
  #endif

  // Sulfur plains and polar ochre. Intrinsic colour contains no sun vector,
  // baked slope shading, emissive term or display transfer function.
  float latitude = smoothstep(.42, .96, abs(p.y));
  vec3 sulfurBright = vec3(.79,.63,.19);
  vec3 sulfurWarm = vec3(.66,.38,.11);
  vec3 polarOchre = vec3(.36,.21,.10);
  vec3 olivePlains = vec3(.47,.45,.21);
  float olive = ioNoise(p * 3.6 + qWarp * 1.3 + vec3(14.1, 2.8, 5.4), pixel * 5.8);
  albedo = mix(sulfurWarm, sulfurBright, smoothstep(.32, .72, macro + .22 * (small - .5)));
  albedo = mix(albedo, polarOchre, latitude * (.58 + .25 * (1.0 - terrain)));
  albedo = mix(albedo, olivePlains, smoothstep(.56, .80, olive) * (1.0 - latitude * .65) * .58);
  albedo = mix(albedo, vec3(.42,.33,.22), mountains * .42);
  #ifndef IO_DISABLE_FROST
    float dusty = .56 * macro + .30 * terrain + .14 * small;
    float coldFrost = smoothstep(.50, .72, dusty + .08 * (1.0 - latitude)
      + .12 * (small - .5) + .10 * (stipple - .5) - .09 * mountains);
    albedo = mix(albedo, vec3(.88,.84,.68), coldFrost * .78);
  #endif
  albedo *= .78 + .24 * small + .16 * (stipple - .5) + .075 * grain;

  #ifndef IO_DISABLE_LANDMARKS
  // Loki: a cooler island interrupts the lake. Only short sections of its
  // simulated shoreline contribute heat, leaving the dark floor visible.
  vec3 dl = p - ${glVec(IO_LOKI)};
  float dLoki = length(dl);
  float island = 1.0 - smoothstep(.024, .052, length(dl - vec3(.012,-.008,.015)));
  float shore = dLoki + (small - .5) * .028 + (stipple - .5) * .008;
  float lake = (1.0 - smoothstep(.068, .102, shore)) * (1.0 - island) * ioResolved(pixel / .066);
  float lokiHalo = 1.0 - smoothstep(.10, .28, dLoki + (terrain - .5) * .06);
  ioCover(vents.deposits, vec3(.84,.78,.52), lokiHalo * .48);
  ioCover(vents.flows, vec3(.042,.036,.034), lake * .94);
  vents.relief -= lake * .135;
  float lakeEdge = (1.0 - smoothstep(.002, .010, abs(shore - .079))) * ioResolved(pixel / .012);
  vents.heat = .13 * lake * lakeEdge * smoothstep(.37, .73, stipple);

  // Authored dimensions, colours and activity around the retained centres.
  ioCaldera(p, pixel, ${glVec(IO_PROMETHEUS)}, 0.048, 0.24, 1.25, vec3(0.89, 0.85, 0.72), 0.72, vec3(0.11, 0.075, 0.052), 0.26, vents);
  ioCaldera(p, pixel, ${glVec(IO_TVASHTAR)},   0.064, 0.30, 1.10, vec3(0.56, 0.20, 0.09), 0.76, vec3(0.08, 0.052, 0.040), 0.42, vents);
  ioCaldera(p, pixel, ${glVec(IO_AMIRANI)},    0.045, 0.21, 1.30, vec3(0.85, 0.78, 0.54), 0.58, vec3(0.13, 0.085, 0.055), 0.22, vents);
  ioCaldera(p, pixel, ${glVec(IO_CULANN)},     0.044, 0.22, 1.15, vec3(0.58, 0.26, 0.10), 0.68, vec3(0.19, 0.24, 0.11),  0.18, vents);
  ioCaldera(p, pixel, ${glVec(IO_RA_PATERA)},  0.042, 0.23, 1.35, vec3(0.78, 0.46, 0.14), 0.65, vec3(0.18, 0.095, 0.050), 0.20, vents);
  ioCaldera(p, pixel, ${glVec(IO_MARDUK)},     0.046, 0.24, 1.20, vec3(0.62, 0.22, 0.09), 0.70, vec3(0.10, 0.065, 0.045), 0.25, vents);
  ioCaldera(p, pixel, ${glVec(IO_MASUBI)},     0.050, 0.25, 1.15, vec3(0.87, 0.83, 0.68), 0.66, vec3(0.10, 0.068, 0.048), 0.20, vents);
  ioCaldera(p, pixel, ${glVec(IO_ZAMAMA)},     0.036, 0.18, 1.20, vec3(0.86, 0.80, 0.60), 0.60, vec3(0.12, 0.075, 0.048), 0.18, vents);
  ioCaldera(p, pixel, ${glVec(IO_CHAAC)},      0.048, 0.17, 1.10, vec3(0.46, 0.48, 0.24), 0.62, vec3(0.13, 0.14, 0.085),  0.14, vents);
  ioCaldera(p, pixel, ${glVec(IO_BABBAR)},     0.042, 0.20, 1.20, vec3(0.72, 0.36, 0.12), 0.60, vec3(0.11, 0.072, 0.048), 0.18, vents);
  ioCaldera(p, pixel, ${glVec(IO_KANEHEKILI)}, 0.044, 0.22, 1.25, vec3(0.82, 0.64, 0.24), 0.58, vec3(0.09, 0.058, 0.042), 0.24, vents);
  ioCaldera(p, pixel, ${glVec(IO_GISH_BAR)},   0.052, 0.22, 1.18, vec3(0.70, 0.34, 0.12), 0.64, vec3(0.09, 0.060, 0.044), 0.28, vents);

  // Pele: the radius constrains the scale of an asymmetric sulfur apron.
  // Its pigment changes independently of the underlying topography.
  vec3 dp = p - ${glVec(IO_PELE)};
  float offsetRadius = length(dp + vec3(.023,.050,.014));
  float fallout = ${cord(IO_PELE.falloutRadiusKm)} + .16 * (dp.y + .28 * dp.x)
    + (small - .5) * .075 + (stipple - .5) * .030;
  float around = abs(offsetRadius - fallout);
  float innerFallout = 1.0 - smoothstep(.045, .126, around);
  float redRim = (1.0 - smoothstep(.014, .057, around)) * ioResolved(pixel / .065);
  float breaks = mix(.40, .98, smoothstep(.18, .77, small + .20 * stipple));
  vec3 sulfurRed = mix(vec3(.395,.123,.063), vec3(.64,.244,.095), smoothstep(.15, .89, stipple + .16 * grain));
  ioCover(vents.deposits, mix(vec3(.59,.29,.11), sulfurRed, .54), innerFallout * .52);
  ioCover(vents.deposits, sulfurRed, redRim * breaks * .85);

  // Pillan: the lobed dark blanket overlies the older red deposit. Distort
  // the deposit only. Both vent centres stay aligned with their anchors.
  vec3 dq = p - ${glVec(IO_PILLAN)};
  float q = length(dq + vec3(.024,-.006,.026) * smoothstep(.27, .59, stipple));
  float core = (1.0 - smoothstep(.005, .018, length(dp) + .003 * (small - .5))) * ioResolved(pixel / .016);
  float dark = 1.0 - smoothstep(.027, ${cord(IO_PILLAN.darkDepositRadiusKm)} + .023,
    q + (small - .48) * .048 + (stipple - .5) * .036);
  float channel = (1.0 - smoothstep(.004, .020, abs(dq.y + .46 * dq.x + .018 * small))) * ioResolved(pixel / .019);
  dark = min(.96, dark * (.86 + .21 * channel + .15 * stipple)) * ioResolved(pixel / .098);
  vec3 rock = mix(vec3(.065,.047,.037), vec3(.183,.113,.064), small);
  ioCover(vents.flows, rock, max(dark, core * .89));
  vents.relief -= .058 * core + .042 * dark;
  vents.heat = max(vents.heat, max(ioHotSpot(length(dp), .0075, pixel), ioHotSpot(length(dq), .005, pixel) * .56));
  #endif

  #ifndef IO_DISABLE_DEPOSITS
    albedo = albedo * (1.0 - vents.deposits.a) + vents.deposits.rgb;
  #endif
  #ifndef IO_DISABLE_LAVA
    albedo = albedo * (1.0 - vents.flows.a) + vents.flows.rgb;
  #endif
  height += vents.relief;
  lava = 0.0;
  #ifndef IO_DISABLE_HEAT
    lava = vents.heat;
  #endif
}
`;
