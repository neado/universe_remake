// Procedural, body-fixed material below the scale of the Io regional model.
// Only the gallery defines IO_GALLERY_DETAIL. No new vents or heat sources.
export const ioGalleryDetail = /* glsl */ `
float ioCloseWeight(float pixel) {
  return 1.0 - smoothstep(.000055, .00029, pixel);
}

// Oblique sulphur deposits. Two generations of crust partly bury each
// other. The finest striations affect colour much more than height.
void ioExposedBeds(vec3 p, float pixel, inout vec3 color, inout float h) {
  float close = ioCloseWeight(pixel);
  if (close <= 0.) return;
  vec3 q = vec3(.8 * p.x + .6 * p.y, .8 * p.y - .6 * p.x, p.z);
  vec3 t = vec3(q.x + .41 * q.z, q.z - .28 * q.y, q.y + .24 * q.x);
  float fold = ioNoise(t * 790., pixel * 900.) - .5;
  float cut = ioNoise(t.zxy * 2150. + 1.6 * fold, pixel * 3600.) - .5;
  vec3 beds = t * vec3(2850., 970., 1760.) + vec3(1.8,.77,-.65) * (fold + .28 * cut);
  float layer = ioNoise(beds, pixel * 4200.) - .5;
  float grit = ioNoise(t.yzx * 8650. + 1.35 * layer, pixel * 10500.) - .5;
  float seam = layer + .27 * cut + .16 * grit;
  float ledge = smoothstep(-.085, .07, seam);
  float pale = smoothstep(-.14, .28, fold + .38 * cut);
  float flake = ioNoise(beds * vec3(6.8, 4.5, 7.7) + 1.65 * grit, pixel * 28500.) - .5;
  float light = .27 * fold + .34 * layer + .22 * cut + .19 * grit + .15 * flake + .15 * (ledge - .5);
  color *= 1. + close * light * vec3(.74, .93, 1.1);
  color += close * vec3(.075,.069,.049) * (pale - .5) * ledge;
  h += close * (.00108 * fold + .00072 * layer + .00041 * cut +
    .00019 * ledge + .000114 * grit + .000035 * flake);
}

// Distance between the closest two cooling fronts in a distorted flow
// plane. The gap and each exposed top share the same cell boundary.
vec2 ioCoolingFront(vec2 q, float pitch) {
  if (pitch >= .21) return vec2(0.);
  vec2 base = floor(q);
  vec2 distances = vec2(8.);
  for (int j = -1; j <= 1; ++j) for (int i = -1; i <= 1; ++i) {
    vec2 cell = base + vec2(float(i), float(j));
    vec2 seed = vec2(ioHash(vec3(cell, 6.)), ioHash(vec3(cell, 17.)));
    vec2 offset = cell + .08 + .84 * seed - q;
    float d = dot(offset, offset);
    distances = vec2(min(distances.x, d), min(distances.y, max(distances.x, d)));
  }
  distances = sqrt(distances);
  float gap = 1. - smoothstep(.006, .12 + pitch, distances.y - distances.x);
  return vec2(gap, .44 - distances.x) * ioResolved(4.2 * pitch);
}

// Local tangent coordinates use the same bearings as ioFlowField.
// Heat may show through the breaks only inside the parent vent footprint.
void ioCoolingLava(vec2 local, float pixel, float heatRadius, float cover,
                   float activity, inout IoVolcanism vents, inout float heat) {
  float weight = ioCloseWeight(pixel) * cover;
  if (weight <= 0.) return;
  vec3 p = vec3(local, activity);
  float broad = ioNoise(p * vec3(570., 1240., 5.), 1510. * pixel) - .5;
  float bank = ioNoise(p * vec3(1750., 3140., 17.) + 1.34 * broad, pixel * 4800.) - .5;
  float grit = ioNoise(p * vec3(6850., 9340., 9.) + 1.17 * bank, pixel * 13000.) - .5;
  float dust = ioNoise(p * vec3(21600., 32400., 3.) + 1.65 * grit, pixel * 39400.) - .5;
  float ash = ioNoise(p * vec3(70800., 85000., 9.) + 2.2 * dust, pixel * 97000.) - .5;
  vec2 bent = local + vec2(.00039, -.00052) * broad + vec2(.00018, .000127) * bank
    + vec2(-.000072, .000088) * grit + vec2(.000032,.000014) * dust;
  vec2 block = ioCoolingFront(bent * vec2(1380., 2160.) + activity * 13., pixel * 2600.);
  vec2 scale = ioCoolingFront(mat2(.8,.6,-.6,.8) * bent * 5220. + 3.7, pixel * 6680.);
  float cracked = smoothstep(-.04, .33, bank + .92 * grit - .45 * broad + .69 * dust);
  float joint = max(block.x * cracked, scale.x * (1. - cracked) *
    smoothstep(-.16, .23, dust + .67 * grit + .32 * ash));
  float clinker = .49 * broad + .46 * bank + .48 * grit + .43 * dust + .27 * ash +
    .31 * block.y + .19 * scale.y - .23 * joint;
  vec3 rock = mix(vec3(.015,.014,.016), vec3(.118,.094,.073), smoothstep(-.63, .77, clinker));
  rock *= 1. - .31 * joint;
  ioCover(vents.flows, rock, weight * (.54 + .40 * cover));
  vents.relief += weight * (.0016 * broad + .00072 * bank + .00026 * grit + .000059 * dust
    + .000013 * ash + .00029 * block.y + .000055 * scale.y - .000024 * joint);

  // Cooling lobes pinch off the glowing sheet. Only some of the contacts
  // catch the light. Keep the widest fissure at the original heat maximum.
  float crust = .55 * broad + .54 * bank + .43 * grit + .31 * dust + .22 * ash
    + .26 * block.y + .23 * scale.y;
  float aperture = 1. - smoothstep(-.295, -.052, crust - .082 * heat);
  float cooling = ioResolved(pixel * 56000.);
  float flakes = smoothstep(-.16, .17, dust + .66 * ash + .34 * grit);
  float exposed = max(aperture * aperture * (1. - .93 * flakes * cooling),
                      joint * (.52 + .48 * cracked));
  float core = smoothstep(.034, .19, heat);
  float halo = 1. - smoothstep(0., 1., length(local) / heatRadius);
  heat *= mix(1., .002 + .016 * halo + (.95 * core + .26) * exposed, weight);
}
`;
