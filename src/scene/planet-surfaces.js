import { europaCloseIce } from './europa-ice-detail.js';

// Illustrative terrain in body-local coordinates. Colour and relief use the
// same features so that a dawn view reveals the same landmarks as noon.
export const marsSurface = /* glsl */ `
  // Intersect scattered impact bowls with the unit sphere. The maximum
  // radius is smaller than the cell margin, so no cell borders are visible.
  float impactRelief(vec3 p, float rate, float footprint) {
    vec3 q = p * rate;
    float seed = hash3(floor(q));
    vec3 c = .5 + .32 * (fract(seed * vec3(17.,37.,73.)) - .5);
    float r = .10 + .20 * seed * seed;
    float d = length(fract(q) - c) / r;
    float lip = 1. - smoothstep(.02,.21,abs(d-.83));
    float bowl = 1. - smoothstep(.4,.82,d);
    return (.45*lip - bowl) * (1. - smoothstep(.16,.84,rate*footprint/r));
  }
  void marsSurface(vec3 p, out vec3 color, out float relief) {
    float footprint = length(fwidth(p));
    float fine = (1. - smoothstep(.003, .018, footprint)) * smoothstep(.25, .8, uDetailLevel);
    float basin = noise3(p * 3.7 + 4.7);
    float shelf = noise3(p * 9.3 + basin * 1.9);
    float broken = noise3(p * 27.4 + shelf * 2.8);
    float scree = noise3(p * 76. + broken * 2.);
    float grain = (noise3(p * 216. + scree) - .5) * fine;
    float mineral = basin * .54 + shelf * .28 + broken * .12 + scree * .06;
    float south = 1. - smoothstep(-.45, .42, p.y + (mineral - .5) * .8);
    float dark = smoothstep(.48, .76, mineral + south * .075);
    float ash = smoothstep(.42, .67, mineral + .11 * south + grain * .04);
    color = mix(vec3(.66,.278,.125), vec3(.38,.109,.053), ash);
    color = mix(color, vec3(.113,.059,.047), dark * .94);
    // A broken, braided trough across the front hemisphere. Stop both arms
    // short of the limb instead of wrapping a dark stripe around the globe.
    float x = p.x + .24;
    float reach = smoothstep(.44,.69,p.z) * (1. - smoothstep(.28,.53,abs(x) + .08 * broken));
    float y = p.y + .115 + .082*x + .015*sin(12.*x) + .027*(broken - .5) + .007*(scree - .5);
    float gash = min(abs(y), abs(y + .043 * sin(8.*x + .9) - .013) + .006);
    float canyon = reach * (1. - smoothstep(.003,.017 + .011*shelf + footprint, gash));
    float escarpment = reach * (1. - smoothstep(.009,.059, gash));
    float d = length((p - normalize(vec3(-.63,.29,.73))) * vec3(.91,1.12,1.)) + .021*(broken-.5) + .006*(scree-.5);
    float shield = 1. - smoothstep(.008,.108,d);
    float vent = 1. - smoothstep(.001,.013,d);
    float rim = 1. - smoothstep(.001,.009,abs(d-.015));
    float hellas = 1. - smoothstep(.17,.34,length(p - normalize(vec3(.49,-.56,.68))) + .09*(shelf-.5));
    float frost = smoothstep(.935,.97,abs(p.y) + (shelf-.5)*.065 + (scree-.5)*.016);
    float wind = noise3(p * vec3(17.,109.,22.) + vec3(shelf, broken*1.4, 2.));
    float impacts = (impactRelief(p, 12., footprint) + .47 * impactRelief(p, 33., footprint))
      * (.23 + .77 * south) * (1. - frost);
    color = mix(color, vec3(.77,.395,.19), .54 * hellas + .42 * shield + .19 * escarpment + .13 * rim);
    color = mix(color, vec3(.105,.043,.032), max(canyon * (.51+.37*broken), vent * .42));
    color *= .86 + .16 * wind + .14*(scree-.5) + .14 * grain + .16 * impacts;
    color = mix(color, vec3(.86,.85,.80), frost * .96);
    relief = .21*shelf + .095*broken + .032*scree + .009*grain + .084*impacts
      + .65*shield + .032*rim - .077*vent - .09*hellas - .073*canyon - .11*escarpment;
  }
`;

// A train of curved fault arcs, with gaps, tapered ends and paired bright
// ridges. Fade the fine ridges before they are narrower than a pixel.
const europaFaultArcs = /* glsl */ `
  vec3 faultArcs(vec3 p, vec3 axis, float count, float phase, float width, float pixel) {
    float latitude = dot(axis, p);
    float lane = latitude * count + phase;
    float id = floor(lane + .5);
    float bias = fract(id * .618034 + .17);
    float along = dot(p, axis.zxy) * 8. + id * 5.7;
    float arc = lane - id + .127 * sin(along) + .26 * (bias - .5);
    float d = abs(arc) / count;
    float seam = dot(p, axis.yzx) * 16. - along * .67 + phase;
    float extent = smoothstep(-.52,.51,sin(along * .7 + phase) + .42 * cos(along * 1.93))
      * smoothstep(-.62,.45,cos(seam) + .41 * sin(2.31 * seam + along));
    // Suppress near-tangent intersections where the projected arc widens
    // into an ink blot. Other tilted families cross each polar region.
    extent *= 1. - smoothstep(.64,.89,abs(latitude));
    float w = width * (.55 + .83 * bias) * (.48 + .52 * extent);
    float core = 1. - smoothstep(.0, w + pixel, d);
    float ridges = 1. - smoothstep(.0, w * .66 + pixel, abs(d - 1.42*w));
    float halo = 1. - smoothstep(.0, 5.8*w + pixel, d);
    return extent * vec3(core, ridges, halo) * min(1., w / max(pixel, .00001));
  }`;

export const europaSurface = /* glsl */ `${europaFaultArcs}
  void europaSurface(vec3 p, out vec3 color, out float relief) {
    float pixel = length(fwidth(p)) * .47;
    float plate = noise3(p * 4.1 + 8.2);
    float field = noise3(p * 14. + plate * 1.7);
    float shards = noise3(p * 49. + field * 2.4);
    float frost = (noise3(p * 177. + shards * 1.9) - .5) * (1. - smoothstep(.001,.009,pixel));
    vec3 q = p + .021 * (field-.5) + .004 * (shards-.5);
    vec3 faults = faultArcs(q,vec3(.34,.91,.22),4.6,.31,.0057,pixel);
    faults = max(faults, faultArcs(q,vec3(-.81,.36,.45),6.3,.92,.0035,pixel));
    faults = max(faults, faultArcs(q,vec3(.48,-.62,.62),10.1,.16,.0023,pixel)*.56);
    float chaos = smoothstep(.46,.81, .45*plate+.30*field+.25*shards + frost*.17);
    faults *= 1. - .82 * chaos;
    vec3 ice = mix(vec3(.39,.49,.55),vec3(.85,.84,.75),.19 + field*.56 + shards*.18);
    color = mix(ice,vec3(.37,.202,.119),.78*chaos);
    color = mix(color,vec3(.42,.254,.166),faults.z*.38);
    color = mix(color,vec3(.22,.15,.11),faults.x*(.34+.12*field));
    color += vec3(.19,.175,.145) * faults.y + frost*.079 + .105*(shards-.5);
    relief = .054*field + .022*shards + .006*frost + .007*faults.y - .003*faults.x;
  }
`;

// The local directions below are illustrative landmarks.
// Set a component of EUROPA_GALLERY_LAYERS to zero in ShaderMaterial.defines
// to isolate the contribution of the plains, chaos, fault arcs or frost.
export const europaGalleryPatches = Object.freeze({
  west: [-.41, -.21, .89],
  east: [.32, .43, .85],
  farSide: [.28, -.33, -.91],
});
export const europaGallerySurface = /* glsl */ `
  #ifndef EUROPA_GALLERY_LAYERS
    #define EUROPA_GALLERY_LAYERS vec4(1.)
  #endif
  const float EUROPA_SEED = 8.2; // Preserve the original plate noise offset.

  // Track a fracture along the local tangent, independently of its width.
  // A stained strip of refrozen ice can survive where both lips are buried.
  vec4 europaIceTrace(vec3 p, vec3 axis, float count, float phase, float width, float span) {
    axis = normalize(axis);
    float latitude = dot(p, axis);
    float u = latitude * count + phase;
    float lane = floor(u + .5);
    float age = fract(lane * .618034 + phase * 2.7);
    vec3 tangent = normalize(cross(axis, vec3(.38, -.31, .87)));
    float s = dot(p, tangent);
    float t = dot(p, cross(axis, tangent));
    float shift = lane * 3.71 + 8.9 * phase;
    float along = 7.1 * s + 4.2 * t + shift;
    float arc = .103 * sin(along) + .035 * sin(1.87 * along + 3.1 * t)
      + .023 * sin(16. * t + 3.5 * s + shift) + .009 * sin(33. * s + 19. * t);
    float offset = (u - lane + .19 * (age - .5) + arc) / count;
    float d = abs(offset);
    // Keep all support inside the current lane. No polar singularity or
    // wraparound when the visible limb changes with the camera.
    if (d > .24 / count) return vec4(0.);
    float exposure = sin(13. * s - 9. * t + shift) + .51 * sin(24. * t + 17. * s - shift)
      + .27 * sin(36. * s + 11. * t + 3. * shift);
    float open = smoothstep(-.18, .70, exposure);
    float extent = smoothstep(-.68, .38, cos(4.3 * s + 6.2 * t - shift) + .46 * sin(along));
    extent *= (1. - smoothstep(.60, .87, abs(latitude))) * (1. - smoothstep(.19, .24, d * count));
    float w = width * (.48 + .47 * age + .21 * sin(along + 4. * t)) * (.56 + .62 * open);
    float px = min(.004, span);
    float shoulder = 1. - smoothstep(.0, w * .88 + px, abs(d - 1.32 * w));
    float seam = 1. - smoothstep(0., w * .68 + px, d);
    float tint = 1. - smoothstep(0., 4.7 * w + px, d);
    float side = smoothstep(-w - px, w + px, offset * (age > .5 ? -1. : 1.));
    // Recrystallized ice picks out one lip of some old ridges.
    float resolved = w / (w + .70 * span);
    float lip = shoulder * (.32 + .68 * side);
    float mark = extent * open * resolved;
    float broad = 1. - smoothstep(0., 1.45 * w + 2.6 * px, abs(d - 1.48 * w));
    float slope = (.0072 * broad * (.48 + .52 * side) - .0031 * seam)
      * mark * smoothstep(.22, .85, resolved);
    return vec4(seam * mark, lip * mark, tint * extent * (.26 + .60 * open)
      * (.67 + .33 * (1. - side)) * sqrt(resolved), slope);
  }
  uniform sampler2D uEuropaRafts;
  ${europaCloseIce}

  // A local tangent plane for each patch preserves the aspect ratio of the
  // fractures. Compute the footprint before selecting a patch at the limb.
  vec4 europaRafts(vec3 p, vec3 centre, float index, float diameter,
                   vec3 dx, vec3 dy, vec2 chip, out vec4 frame) {
    vec3 east = normalize(vec3(centre.z, 0., -centre.x));
    vec3 north = cross(centre, east);
    vec2 tangent = vec2(dot(p, east), dot(p, north));
    vec2 local = (tangent + chip) / diameter;
    float edge = max(abs(local.x), abs(local.y));
    float fade = 1. - smoothstep(.39, .47, edge);
    vec2 uv = (clamp(local, -.47, .47) + vec2(index + .5, .5)) / vec2(3., 1.);
    frame = vec4(tangent + .17 * chip, 0., 0.);
    #if __VERSION__ >= 300
      float pixel = max(length(dx), length(dy));
      float closeUp = 1. - smoothstep(.00018, .00090, pixel);
      if (pixel < .00132) {
        vec2 bearing = textureLod(uEuropaBearing, uv, 0.).rg;
        frame.zw = vec2(bearing.r * 6.2831853, bearing.g);
      }
      vec2 scale = vec2(1./3., 1.) / diameter;
      vec2 du = vec2(dot(dx,east), dot(dx,north)) * scale;
      vec2 dv = vec2(dot(dy,east), dot(dy,north)) * scale;
      vec4 sampleIce = vec4(0.);
      if (closeUp < 1.) {
        sampleIce = textureGrad(uEuropaRafts, uv, du, dv);
        vec2 r = vec2(.85) / vec2(textureSize(uEuropaRafts, 0));
        float neighbours = textureGrad(uEuropaRafts, uv + r, du, dv).y
          + textureGrad(uEuropaRafts, uv - r, du, dv).y
          + textureGrad(uEuropaRafts, uv + vec2(r.x, -r.y), du, dv).y
          + textureGrad(uEuropaRafts, uv + vec2(-r.x, r.y), du, dv).y;
        sampleIce.y = .22 * sampleIce.y + .195 * neighbours;
      }
      if (closeUp > 0.) sampleIce = mix(sampleIce, iceBicubic(uv), closeUp);
      float coverage = mix(sampleIce.x, smoothstep(.245, .755, sampleIce.x), .87 * closeUp);
      sampleIce.zw *= coverage / max(.001, sampleIce.x);
      sampleIce.x = coverage;
      return sampleIce * fade;
    #else
      return texture2D(uEuropaRafts, uv) * fade;
    #endif
  }
  void europaSurface(vec3 p, out vec3 color, out float relief) {
    // A pixel's span along its less resolved axis, in unit-sphere chords.
    // Compute derivatives before the local raft branch, including at the limb.
    float span = max(length(dFdx(p)), length(dFdy(p)));
    vec4 layers = EUROPA_GALLERY_LAYERS;
    float plate = noise3(p * 4.1 + EUROPA_SEED);
    float field = noise3(p * 14. + plate * 1.7);
    float shards = (noise3(p * 49. + field * 2.4) - .5) * (1. - smoothstep(.35, 1., 49. * span));
    float plains = layers.x * (.065 * (plate - .5) + .054 * (field - .5) + .022 * shards);
    float tint = .56 * (field - .5) + .18 * shards + .10 * (plate - .5);
    color = mix(vec3(.39,.49,.55), vec3(.85,.84,.75), .56 + layers.x * tint);
    color += layers.x * .105 * shards;

    // Two near-side depressions and a far-side one. Chord distance keeps the
    // boundaries continuous. All three fade out well before p.xy folds at z=0.
    float rim = .19 * (field - .5) + .071 * shards + .07 * (plate - .5);
    vec3 dw = p - normalize(vec3(${europaGalleryPatches.west}));
    vec3 de = p - normalize(vec3(${europaGalleryPatches.east}));
    vec3 df = p - normalize(vec3(${europaGalleryPatches.farSide}));
    // Elongate each patch differently, with uneven margins along the shear.
    float west = 1. - smoothstep(.09, .27, length(vec3(.74*dw.x, 1.31*dw.y + .47*dw.x, dw.z)) + rim);
    float east = 1. - smoothstep(.06, .19, length(vec3(1.34*de.x - .52*de.y, .76*de.y, de.z)) + rim);
    float farSide = 1. - smoothstep(.10, .31, length(vec3(.83*df.x, 1.18*df.y - .42*df.x, df.z)) + rim);
    float broken = layers.y * max(west, max(east, farSide));
    float frost = (noise3(p * 177. + (shards + .5) * 1.9) - .5) * (1. - smoothstep(.30, 1., 177. * span));
    float grains = (noise3(p * 510. + EUROPA_SEED) - .5) * (1. - smoothstep(.25, .86, 510. * span));
    vec4 rafts = vec4(0.);
    vec4 frame = vec4(0.);
    vec3 dx = dFdx(p), dy = dFdy(p);
    float rubble = 0.;
    float detail = 1. - smoothstep(.004, .014, span);
    if (broken > 0. && detail > 0.) {
      float slip = noise3(p * 31. + 4.6) - .5;
      float chips = (noise3(p * 92. + 3.1 * slip) - .5) * (1. - smoothstep(.25, .80, 92. * span));
      rubble = (.67 * shards + .63 * chips + .32 * frost + .18 * grains) * detail;
      // Separate large-scale displacement from finer crumbling. Keep the
      // chip offsets small relative to the size of surviving slabs.
      float curl = noise3(p.yzx * 28. + 26.7) - .5;
      vec2 chip = vec2(.029 * slip + .0072 * chips + .0011 * grains,
                       .021 * curl + .012 * shards + .0034 * frost);
      if (west >= max(east, farSide))
        rafts = europaRafts(p, normalize(p-dw), 0., .86, dx, dy, chip, frame);
      else if (east >= farSide)
        rafts = europaRafts(p, normalize(p-de), 1., .67, dx, dy, chip, frame);
      else
        rafts = europaRafts(p, normalize(p-df), 2., .97, dx, dy, chip, frame);
      rafts *= detail;
    }
    float chaos = layers.y * smoothstep(.46, .81, .45 * plate + .30 * field + .25 * (shards + .5));
    color = mix(color, vec3(.34,.173,.103), .83 * chaos);
    // A weathered matrix separates surviving fragments. Small rubble is
    // most visible on the debris floor rather than stamped on every plate.
    float chips = smoothstep(-.25, .31, rubble + .09 * frost + .1 * grains);
    vec3 debris = mix(vec3(.255,.222,.201), vec3(.371,.439,.495), chips);
    vec3 ice = mix(debris, vec3(.167,.219,.268), rafts.x)
      + vec3(.313,.371,.4) * rafts.z + vec3(.156,.177,.195) * rafts.y
      + vec3(.102,.122,.135) * rafts.w;
    // Patchy refreezing picks out a few exposed edges on the cold side.
    float rimIce = rafts.x * (1. - rafts.x) * smoothstep(-.23, .27, shards + .48 * frost);
    ice += vec3(.32,.41,.46) * rimIce * (.34 + .66 * smoothstep(.00012, .00063, span));
    color = mix(color, ice + (.054 + .086 * rafts.x) * rubble, broken * .94);
    float basins = -.018 * chaos + broken * (-.040 + .056 * rafts.y + .0045 * rafts.w
      + (.013 - .008 * rafts.x) * rubble + .004 * chips * (1. - rafts.x));
    // Most of the shell is smooth. Each patch favours one strain direction.
    // Older tracks end at a younger ridge or a patch of overturned ice.
    vec3 q = p + vec3(.053,-.036,.029) * (plate - .5)
      + vec3(-.014,.026,.009) * (field - .5) + vec3(.0042,.0037,-.0035) * shards;
    float region = noise3(p.zxy * 3.4 + vec3(.9, 7.1, 2.7));
    float drift = smoothstep(.24, .72, region + .22 * (plate - .5));
    vec4 a = europaIceTrace(q, vec3(.34,.91,.22), 4.6, .31, .0056, span) * (.51 + .49 * drift);
    vec4 b = europaIceTrace(q, vec3(-.81,.36,.45), 6.3, .92, .0037, span) * (1. - .73 * drift);
    vec4 c = europaIceTrace(q, vec3(.48,-.62,.62), 10.1, .16, .0023, span);
    b *= 1. - smoothstep(.008, .14, a.z);
    c *= .65 * smoothstep(.33, .68, field + .26 * shards)
      * (1. - smoothstep(.015, .19, max(a.z, b.z)));
    float buried = 1. - broken * (.98 - .20 * rafts.x);
    float weather = smoothstep(.19, .73, field + .28 * shards + .16 * frost);
    vec4 trace = (a + b + c) * (layers.z * buried * (.63 + .37 * weather));

    // Curving, refrozen bands. The broad colour wash and the finer streaks
    // share a tangent. They do not cut a second trench in the height field.
    float s = p.x - .23 * p.y;
    float arc = p.y + .26 * p.x + .091 * sin(5.6 * s + 2.1 * p.z)
      + .032 * sin(10.7 * s - 1.8 * p.z) + .094 * (plate - .5) + .013 * (field - .5);
    float crossBand = arc + .0045 * shards;
    float width = .033 + .064 * region + .016 * sin(9.2 * s + 3.1 * p.z);
    float south = (crossBand + .29) / width;
    float north = (crossBand - .24 - .12 * sin(3.4 * s + p.z)) / (.74 * width);
    bool northern = abs(north) < abs(south);
    float dist = northern ? north : south;
    float envelope = 1. - smoothstep(.12, 1.55, abs(dist));
    float thaw = smoothstep(-.92, .38, sin(5.4 * s + 1.46 * p.z + (northern ? 1.8 : 0.))
      + .73 * (field - .5) + .33 * shards);
    float band = layers.z * envelope * thaw * (1. - .83 * broken);
    float strand = 10.4 * dist + 1.4 * sin(7. * s + 3. * dist) + .26 * frost;
    float fine = (1. - smoothstep(.028, .11, span / width));
    float streak = .5 + .5 * cos(strand) + .22 * fine * cos(2.36 * strand + 6. * s);
    vec3 veil = mix(vec3(.31,.185,.132), vec3(.235,.452,.623), smoothstep(-1.05, .36, dist + .34 * shards));
    color = mix(color, veil, band * (.28 + .31 * streak + .096 * frost));
    color += vec3(.068,.084,.095) * band * fine * smoothstep(.71, 1.13, streak);
    color = mix(color, vec3(.34,.206,.152), min(.68, trace.z * 1.22));
    color = mix(color, vec3(.24,.16,.12), min(.45, trace.x * .42));
    color = mix(color, vec3(.84,.91,.94), min(.74, trace.y * .78));
    float ridges = trace.w;
    color += layers.w * (.079 * frost + .047 * grains);
    // Dimensionless height. The gallery computes reliefNormal from this sum.
    relief = plains + basins + ridges + layers.w * (.006 * frost + .0018 * grains);
    if (layers.w > 0.) europaIceDetail(p, frame, rafts, broken, span, frost, grains, color, relief);
  }
`;

export const saturnWeather = /* glsl */ `
  vec3 saturnWeather(vec3 p, float lat, float t) {
    // Rotate each latitude in the local XZ plane. Periodic at the date line.
    float shift = .009*t + .045*sin(lat*13. + .21*t);
    vec2 wind = mat2(cos(shift),sin(shift),-sin(shift),cos(shift)) * p.xz;
    float turbulence = noise3(vec3(wind * 8.,lat*39.)) - .5;
    float z = lat + .006*turbulence + .003*sin(16.*p.x + 9.*p.z + lat*49.);
    float streak = noise3(vec3(wind*21., z*194. + 2.3*turbulence)) - .5;
    float width = fwidth(lat);
    float thread = (1. - smoothstep(.003,.014,width)) * (.45*sin(302.*z + streak) + streak);
    float belt = .52 + .19*sin(24.*z) - .14*cos(49.*z) + .08*sin(102.*z + .4)
      + .076*thread + .085*turbulence + .08*streak;
    vec3 sand = mix(vec3(.31,.185,.091), vec3(.87,.704,.455),clamp(belt,0.,1.));
    float equator = 1. - smoothstep(.09,.29,abs(z));
    sand = mix(sand,vec3(.95,.78,.53),equator * (.47+.11*streak));
    float latitudeHaze = smoothstep(.37,1.33,abs(z)) * (.61 + .17*cos(z*28.) + .12*streak);
    return mix(sand,vec3(.18,.27,.32),latitudeHaze);
  }
`;
