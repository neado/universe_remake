// Galileo/Voyager morphology, not mosaicked imagery. Only the basin scale
// is constrained to Callisto; fissures, crater ages and locations are invented.
// See docs/CELESTIAL_COVERAGE.md for the observations and limits.
export const callistoSurface = /* glsl */ `
  // Each sphere cuts the surface in a circle. A centre stays inside its cell,
  // so its raised rim and ejecta die off before any cell boundary.
  vec3 callistoScars(vec3 p, float frequency, float px) {
    vec3 cell = p * frequency;
    float s = hash3(floor(cell));
    vec3 c = .5 + (fract(s * vec3(151., 373., 83.)) - .5) * .24;
    float r = .09 + .166 * fract(13.7 * s);
    float d = length(fract(cell) - c) / r;
    float scratches = noise3(p * min(333., frequency * 15.) + s * 7.);
    d *= 1. + (scratches - .5) * .126;
    float w = px * frequency / r;
    float live = 1. - smoothstep(.44, 1.82, w);
    float rim = 1. - smoothstep(.0, .24 + min(.2, w * .5), abs(d - .92));
    float bowl = 1. - smoothstep(.3, .94, d);
    float halo = 1. - smoothstep(.75, 1.44, d);
    float age = fract(s * 19.1);
    float young = age * age * age;
    return live * vec3(rim * (.07 + .33 * young) * (scratches * 1.44) + halo * young * .82, bowl, (.50 * rim - bowl) * r / frequency);
  }

  void callistoSurface(vec3 p, out vec3 albedo, out float height) {
    float px = .47 * length(fwidth(p));
    float region = noise3(p * 3.7 + 1.4);
    float bed = noise3(p * 17. + region * 2.);
    float gravel = noise3(p * 65. + bed * 1.9) - .5;
    float dust = (noise3(p * 188. + gravel) - .5) * (1. - smoothstep(.002,.012,px));
    float clumps = .31 * region + .69 * bed + .33 * gravel + .18 * dust;

    // Valhalla: ~600 km bright centre, ~3000–4000 km broken outer scarps
    // on a globe of radius ~2410 km. Great-circle distance, not screen rings.
    vec3 pole = normalize(vec3(-.23,.19,.96));
    float angle = 2. * asin(min(.9999, .5 * length(p - pole)));
    float radial = angle + .022 * (bed - .5) + .018 * gravel + .008 * dust;
    float plain = 1. - smoothstep(.068,.169, radial + .044 * (region - .5));
    float skirt = 1. - smoothstep(.12,.47, radial);
    float scarpBand = smoothstep(.106,.21,radial) * (1. - smoothstep(.56,.812,radial));
    float gate = smoothstep(.19,.58, .67 * noise3(p*8. + 3.4) + bed * .33);
    float phase = radial * (194. - 56. * radial) + 2.7 * sin(radial * 16.) + region * 7.;
    float crest = .5 + .5 * sin(phase);
    float scarp = (crest * crest * crest - .26) * gate * scarpBand * (1. - smoothstep(.005,.024,px));

    vec3 scars = callistoScars(p, 7.3, px) * vec3(.67,.94,1.);
    scars += callistoScars(p.yzx + 2.6, 15.7, px);
    scars += callistoScars(p.zxy - 1.2, 34.5, px) * .82;
    scars += callistoScars(p + 4.7, 66.1, px) * .61;
    scars += callistoScars(p.zxy + 1.2, 116., px) * .52;
    scars *= 1. - .56 * plain;

    vec3 regolith = mix(vec3(.029,.025,.026), vec3(.185,.142,.116), clamp(.83 * clumps + .49 * (region - .5), .0, 1.));
    vec3 ice = vec3(.78,.83,.84);
    float frost = max(.0, .057*skirt + .18*plain + .070*scarp + .054*gravel + .068*dust);
    albedo = mix(regolith, ice, frost) * (1. - .47 * min(1.,scars.y));
    albedo += ice * scars.x * (.31 + .28 * bed);
    height = .068 * region + .023 * bed + .006 * gravel + .0021 * dust
      + .029 * scarp + 3.12 * scars.z;
    // @atlas-galilean-callisto
  }
`;
