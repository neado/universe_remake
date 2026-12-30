import { galleryRelief } from './gallery-relief.js';

// Gallery only. Local, illustrative ice fabric at scales below the raft atlas.
// All features stay in body space. A layer fades before its spacing is
// smaller than the projected footprint of a pixel.
export const europaCloseIce = /* glsl */ `
  uniform sampler2D uEuropaBearing;

  bool europaGrazing() {
    return uIceMode == 1 || uIceMode == 2;
  }

  float europaMagnification(float span) {
    return 1. - smoothstep(.000003, .000009, span);
  }

  ${galleryRelief}
  vec3 europaGrazingNormal(vec3 n, float h) {
    float span = max(length(dFdx(n)), length(dFdy(n)));
    float nearView = 1. - smoothstep(.00014, .00041, span);
    // Start rolling off earlier when the shallowest beds are resolved.
    return galleryCloseNormal(n, h, mix(.205, .129, europaMagnification(span)), .102, nearView);
  }

  #if __VERSION__ >= 300
    // Reconstruct a single continuous slope rather than combining copies of
    // the same step at different offsets. The near view spans many screen
    // pixels per atlas texel, so interpolate before differentiating.
    vec4 iceWeights(float t) {
      float b = 1. - t;
      return vec4(b*b*b, 4. - 6.*t*t + 3.*t*t*t, 4. - 6.*b*b + 3.*b*b*b, t*t*t) / 6.;
    }
    vec4 iceBicubic(vec2 coord) {
      vec2 uv = coord * vec2(textureSize(uEuropaRafts, 0)) - .5;
      ivec2 start = ivec2(floor(uv)) - 1;
      vec4 wx = iceWeights(fract(uv.x)), wy = iceWeights(fract(uv.y));
      vec4 accum = vec4(0.);
      for (int j = 0; j < 4; ++j) for (int i = 0; i < 4; ++i)
        accum += texelFetch(uEuropaRafts, start + ivec2(i, j), 0) * (wx[i] * wy[j]);
      return accum;
    }
  #endif

  vec3 iceHash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031, .11369, .13787));
    a += dot(a, a.yzx + 19.19);
    return fract((a.xxy + a.yzz) * a.zyx);
  }
  float iceNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(iceHash(i).x, iceHash(i + vec2(1.,0.)).x, f.x),
      mix(iceHash(i + vec2(0.,1.)).x, iceHash(i + 1.).x, f.x), f.y) - .5;
  }

  // Short, asymmetric shards in the crushed matrix. Test the four nearby
  // candidates so facets can cross cell boundaries. Fade the exposed lip
  // into the same height field that drives the two grazing-light modes.
  vec4 iceSplinters(vec2 q, float pitch) {
    if (pitch >= .48) return vec4(0.);
    vec2 base = floor(q - .5);
    vec4 top = vec4(0.);
    for (int j = 0; j < 2; ++j) for (int i = 0; i < 2; ++i) {
      vec2 cell = base + vec2(float(i), float(j));
      vec3 r = iceHash(cell);
      vec3 cut = iceHash(cell + vec2(8.7, 27.1));
      vec2 d = q - cell - .5 - .86 * (r.xy - .5);
      vec2 axis = normalize(cut.xy - vec2(.4991, .5012));
      vec2 t = vec2(dot(axis, d), dot(vec2(-axis.y, axis.x), d));
      float radius = .105 + .35 * r.z * r.z;
      t.y *= 1.12 + 1.48 * cut.z;
      float side = max(abs(t.x) * .89 + t.y * .19, abs(t.y) + t.x * (.5 - cut.x));
      float bevel = radius - max(side, max(.64 * t.x - .86 * t.y, .75 * t.y - .92 * t.x));
      float cover = smoothstep(-pitch, .084 + pitch, bevel);
      float crest = 1. - smoothstep(.015, .10 + pitch, abs(bevel - .06));
      float facet = smoothstep(-.025 - pitch, .025 + pitch, t.x * .46 + t.y - .13 * radius);
      float height = cover * (.38 + .37 * cut.y + .20 * t.x / radius + .09 * facet + .08 * crest);
      top.w = max(top.w, smoothstep(-.059 - pitch, .008, bevel));
      if (height > top.y) top.xyz = vec3(cover, height, (crest + .74 * facet) * cover);
    }
    top.w *= 1. - top.x;
    return top * (1. - smoothstep(.12, .48, pitch));
  }

  // Short hairline fissures cutting obliquely across some old layers.
  // Length, width and spacing vary independently from the bed direction.
  vec2 iceHairlines(vec2 p, float pitch) {
    if (pitch >= .105) return vec2(0.);
    vec2 q = mat2(.84, -.54, .54, .84) * p;
    float seam = iceNoise(q * vec2(.32, 1.12)) + .09 * iceNoise(q * 2.8);
    float open = smoothstep(.02, .33, iceNoise(q * vec2(.34,.71) + .5));
    float crack = 1. - smoothstep(.001, .018 + 1.2 * pitch, abs(seam));
    float lip = 1. - smoothstep(.001, .025 + pitch, abs(seam + .032));
    return open * vec2(crack, lip) * (1. - smoothstep(.018, .105, pitch));
  }

  // Long fibres follow the original tilt on each detached slab. The
  // transverse coordinate bends at several scales, with short gaps where
  // younger deposits cover the seam. No repeating sine-wave grooves.
  vec3 iceStrata(vec2 q, float pitch) {
    if (pitch >= .12) return vec3(0.);
    float warp = iceNoise(q * vec2(.46, .69)) + .32 * iceNoise(q * 2.37 + 1.);
    q.y += .67 * warp;
    float bed = iceNoise(q * vec2(.29, 1.84));
    float splits = iceNoise(q * vec2(.81, 6.7) + 4.1);
    float fibre = iceNoise(q * vec2(2.1, 19.5) + 7.1) * (1. - smoothstep(.017, .046, pitch));
    float seam = bed + .16 * splits + .05 * fibre;
    float strength = smoothstep(-.22, .32, iceNoise(q * vec2(.64, .41) + 21.));
    float line = 1. - smoothstep(.003, .038 + pitch, abs(seam));
    float lip = 1. - smoothstep(.005, .041 + pitch, abs(seam - .056));
    float layer = .49 * bed + .43 * splits + .47 * fibre;
    return vec3(layer, line * strength, lip * strength) * (1. - smoothstep(.045, .12, pitch));
  }

  // A shallow, refrozen skin. Bend the long and short bands together,
  // keeping their cross sections wide enough to resolve at the last zoom.
  float iceLaminae(vec2 q) {
    vec2 t = q * 2450. + vec2(6.8, 9.1);
    t.y += .44 * iceNoise(t * vec2(.81, .53)) + .055 * iceNoise(t * 2.8);
    float bed = iceNoise(t * vec2(.75, 4.3));
    float line = iceNoise(t * vec2(1.7, 10.4) + .45 * bed);
    float cover = smoothstep(-.36, .22, iceNoise(t * vec2(.46, 1.23) + 8.));
    float boundary = bed + .14 * line;
    float vein = 1. - smoothstep(0., .26, abs(boundary));
    return 1.35 * bed + (.21 + .31 * cover) * line - .10 * cover * vein;
  }

  void europaIceDetail(vec3 p, vec4 frame, vec4 rafts, float broken, float span,
                       float frost, float grains, inout vec3 color, inout float relief) {
    float nearIce = 1. - smoothstep(.00040, .00132, span);
    if (nearIce <= 0.) return;
    // Fine granular frost remains continuous across the edge of each patch.
    float snow = (noise3(p * 1280. + 2.1) - .5) * (1. - smoothstep(.31, .92, span * 1280.));
    float speck = (noise3(p.zxy * 3820. + 11.4) - .5) * (1. - smoothstep(.26, .85, span * 3820.));
    float dust = (noise3(p.yzx * 12100. + 3.7) - .5) * (1. - smoothstep(.26, .85, span * 12100.));
    float crystal = (noise3(p * 38200. + 8.9) - .5) * (1. - smoothstep(.27, .94, span * 38200.));
    float glaze = .49 * grains + .79 * snow + .85 * speck + .87 * dust + .71 * crystal;
    float face = smoothstep(.38, .94, rafts.x);
    float depth = .00061 * snow + .00021 * speck + .000079 * dust + .000024 * crystal;
    // The colour of frost and its apparent height have different bandwidths.
    // Only attenuate the unstructured part of the height, before adding the
    // directional beds, hairlines, splinter facets and exposed edges.
    float grazing = europaGrazing() ? 1. - smoothstep(.00013, .00038, span) : 0.;
    float fineFrost = .00061 * snow + .000155 * speck + .000037 * dust + .000008 * crystal;
    depth = mix(depth, fineFrost, grazing);
    vec3 tint = vec3(.101,.123,.142) * glaze;
    if (broken > 0.) {
      vec2 axis = vec2(cos(frame.z), sin(frame.z));
      vec2 q = vec2(dot(frame.xy, axis), dot(frame.xy, vec2(-axis.y,axis.x)));
      vec3 beds = iceStrata(q * 119., span * 119.);
      vec3 threads = iceStrata(q * 512. + vec2(4.6,9.), span * 512.);
      float sheet = face * broken * frame.w;
      vec2 cuts = iceHairlines(q * 217. + 3.9, 217. * span);
      // Deep blue beds already have contrast. Do not darken a hairline
      // a second time where two generations of ice intersect.
      float scratch = max(max(beds.y, .72 * threads.y), cuts.x);
      float ridges = max(max(beds.z, .68 * threads.z), .81 * cuts.y);
      float clarity = smoothstep(.08, .47, color.r);
      tint += sheet * (vec3(.193,.228,.249) * (beds.x + .77 * threads.x)
        - vec3(.111,.113,.103) * scratch * clarity + vec3(.122,.15,.166) * ridges);
      depth += sheet * (.00175 * (beds.x - .26 * beds.y + .29 * beds.z)
        + .00042 * (threads.x - .28 * threads.y + .22 * threads.z)
        + .00023 * (cuts.y - cuts.x));
      if (span < .000084) {
        vec3 etch = iceStrata(q * 1630. + 15.8, span * 1630.);
        tint += sheet * vec3(.19,.205,.224) * (.87 * etch.x + .46 * etch.z - .57 * etch.y);
        depth += sheet * .000145 * (etch.x + .23 * etch.z - .23 * etch.y);
      }

      // Independent of the frost heights and the splinters. Where a slab's
      // bearing is ambiguous, follow the continuous local tangent instead.
      float magnification = europaMagnification(span);
      if (magnification > 0. && face > 0.) {
        vec2 drift = mat2(.8, .6, -.6, .8) * frame.xy;
        float aligned = smoothstep(.12, .92, frame.w);
        float skin = mix(iceLaminae(drift), .61 * iceLaminae(q), aligned);
        skin *= magnification * broken * face;
        depth += .00042 * skin;
        tint += vec3(.27, .30, .33) * skin;
      }

      float edge = 4. * rafts.x * (1. - rafts.x);
      float crush = broken * (1. - smoothstep(.18, .91, rafts.x));
      if (crush > 0.) {
        vec2 q0 = frame.xy + vec2(.0018 * frost + .00058 * snow, .0013 * grains + .00026 * speck);
        vec4 rubble = iceSplinters(q0 * 123., span * 123.);
        vec2 q1 = mat2(.8,.6,-.6,.8) * (frame.xy + vec2(.00031 * snow, .00022 * speck));
        vec4 bits = iceSplinters(q1 * 438. + 4.4, span * 438.);
        float field = smoothstep(-.42, .28, frost + .46 * grains + .24 * snow);
        vec4 grit = iceSplinters(q1 * 1450. + 64., span * 1450.);
        float chips = (.42 + .58 * field) * (rubble.y + .73 * bits.y * (1. - rubble.x)
          + .52 * grit.y * (1. - .75 * rubble.x));
        float occlusion = rubble.w + (.63 * bits.w + .30 * grit.w) * (1. - rubble.x);
        tint += crush * (vec3(.21,.32,.417) * chips + vec3(.062,.076,.09) *
          (rubble.z + .56 * bits.z) - vec3(.064,.067,.074) * (1. - rubble.x)
          - vec3(.076,.075,.071) * occlusion);
        depth += crush * (.00265 * rubble.y + .00086 * bits.y * (1. - rubble.x) + .00028 * grit.y);
      }
      float rim = smoothstep(.34, .59, rafts.x) - smoothstep(.59, .78, rafts.x);
      tint += broken * (vec3(.073,.099,.13) * rim - .044 * edge) * (.85 + .72 * glaze);
      // The previous constant displacement gave the tiniest crystals the
      // same height as large deposits, amplifying them at the ice lip.
      float rimFrost = mix(.00093 * glaze, .00046 * grains + .00054 * snow +
        .00032 * speck + .00016 * dust + .000070 * crystal, grazing);
      depth += broken * edge * (rimFrost + .0013 * rim);
    }
    color += nearIce * tint;
    relief += nearIce * depth;
  }
`;
