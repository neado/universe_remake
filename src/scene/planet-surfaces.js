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
export const europaSurface = /* glsl */ `
  vec3 faultArcs(vec3 p, vec3 axis, float count, float phase, float width, float pixel) {
    float latitude = dot(axis, p);
    float lane = latitude * count + phase;
    float id = floor(lane + .5);
    float bias = fract(id * .618034 + .17);
    float along = dot(p, axis.zxy) * 8. + id * 5.7;
    float arc = lane - id + .127 * sin(along) + .26 * (bias - .5);
    float d = abs(arc) / count;
    float extent = smoothstep(-.79,.49,sin(along * .7 + phase) + .42 * cos(along * 1.93));
    // Suppress near-tangent intersections where the projected arc widens
    // into an ink blot. Other tilted families cross each polar region.
    extent *= 1. - smoothstep(.64,.89,abs(latitude));
    float w = width * (.55 + .83 * bias) * (.48 + .52 * extent);
    float core = 1. - smoothstep(.0, w + pixel, d);
    float ridges = 1. - smoothstep(.0, w * .66 + pixel, abs(d - 1.42*w));
    float halo = 1. - smoothstep(.0, 5.8*w + pixel, d);
    return extent * vec3(core, ridges, halo) * min(1., w / max(pixel, .00001));
  }
  void europaSurface(vec3 p, out vec3 color, out float relief) {
    float pixel = length(fwidth(p)) * .47;
    float plate = noise3(p * 4.1 + 8.2);
    float field = noise3(p * 14. + plate * 1.7);
    float shards = noise3(p * 49. + field * 2.4);
    float frost = (noise3(p * 177. + shards * 1.9) - .5) * (1. - smoothstep(.001,.009,pixel));
    vec3 q = p + .021 * (field-.5) + .004 * (shards-.5);
    vec3 faults = faultArcs(q,vec3(.34,.91,.22),4.6,.31,.0057,pixel);
    faults = max(faults, faultArcs(q,vec3(-.81,.36,.45),6.3,.92,.0035,pixel));
    faults = max(faults, faultArcs(q,vec3(.48,-.62,.62),11.4,.16,.0019,pixel)*.89);
    faults = max(faults, faultArcs(q,vec3(.15,.55,-.82),16.1,.72,.0014,pixel)*.72);
    float chaos = smoothstep(.46,.81, .45*plate+.30*field+.25*shards + frost*.17);
    vec3 ice = mix(vec3(.39,.49,.55),vec3(.85,.84,.75),.19 + field*.56 + shards*.18);
    color = mix(ice,vec3(.37,.202,.119),.78*chaos);
    color = mix(color,vec3(.42,.208,.105),faults.z*.53);
    color = mix(color,vec3(.11,.043,.026),faults.x*(.71+.20*field));
    color += vec3(.19,.175,.145) * faults.y + frost*.079 + .105*(shards-.5);
    relief = .054*field + .022*shards + .006*frost + .012*faults.y - .026*faults.x;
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
