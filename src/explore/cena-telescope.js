import * as THREE from 'three';

// NGC 5128: a warped absorbing disc across a spheroid, not a second
// edge-on Sombrero. Orientation and star-forming knots are illustrative.
// See docs/CENA_TELESCOPE.md for the Hubble references and lens checks.
export const CENA_TELESCOPE_FRAGMENT = /* glsl */ `
  uniform int uCenaBand;
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 h = fract(p.xyx * vec3(.1031, .1030, .0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }

  float field(vec2 p) {
    vec2 i = floor(p), f = smoothstep(vec2(0.), vec2(1.), fract(p));
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
               mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
  }

  float bell(float x) { return exp(-x * x); }

  void main() {
    vec2 p = vUv;
    float pixel = max(length(dFdx(p)), length(dFdy(p)));
    float r = length(p);
    if (r >= 1.) discard;

    // Low-frequency light survives the transition to the wide-field view.
    // The unresolved texture averages out rather than sparkling at distance.
    float detail = 1. - smoothstep(.28, 1., pixel * 106.);
    float grain = (field(p * 106.) - .5) * detail;
    float radius = length(p * vec2(1.04, .96));
    float host = 1.75 * exp(-8.4 * radius) + .21 * exp(-4.5 * radius);
    vec3 light = host * vec3(1.04, .85, .67) * (1. + .32 * grain);

    // The two folds share a warped midplane. Break them into streaks and
    // intervening windows; the host, not the entire background, is absorbed.
    vec2 q = mat2(.8, .6, -.6, .8) * p;
    q.y -= .045 * sin(6.4 * q.x) + .095 * q.x * abs(q.x);
    float cloud = field(q * vec2(9., 14.) + 5.3) - .5;
    float whorl = field(q * vec2(17., 31.) + 2.5 * cloud) - .5;
    float streak = field(q * vec2(29., 72.) + 2. * whorl) - .5;
    float textureField = cloud + .65 * whorl + .45 * streak + .33 * grain;
    float y = q.y + .065 * textureField;
    float lane = 1. - smoothstep(.032, .135, abs(y));
    float fold = bell((y + .083 - .20 * q.x + .024 * whorl) * 34.);
    float extent = 1. - smoothstep(.36, .81, abs(q.x));
    float depth = extent * (lane * (4.8 + 3.8 * textureField) + fold * (1.8 + whorl));
    light *= .009 + .991 * exp(-vec3(.81, 1., 1.24) * depth);

    // Scattered red emission and young blue clusters on the near dust face.
    float rim = bell((abs(y) - .083) * 22.) * extent;
    float complexes = smoothstep(.51, .89, field(q * 21. - 7.) + .4 * streak);
    float clusters = smoothstep(.69, .94, field(q * 52.) + grain) * (1. - smoothstep(.39, .96, pixel * 52.));
    light += rim * complexes * (vec3(.16, .023, .033) + vec3(.24, .46, .85) * clusters);

    if (uCenaBand == 1) {
      // MIRI-inspired sketch, not photometry. Retain the optical warp and
      // grain so the dark strip and the emitting disc can be compared in
      // place. The inclined far/near folds and skewed ends make the
      // parallelogram distinct from both an edge-on ring and a plane stripe.
      float slant = -.040 * q.x + .024 * sin(4.1 * q.x);
      float offset = .031 * textureField + .012 * streak;
      float h = (q.y - slant + offset);
      float side = q.x + 1.01 * h;
      float longFade = 1. - smoothstep(.39, .65, abs(side));
      float shortFade = 1. - smoothstep(.079, .153, abs(h));
      float filament = sqrt(.019*.019 + pixel*pixel*.50);
      float nearFold = bell((h - .106 + .009 * whorl) / filament);
      float farFold = bell((h + .101 + .009 * cloud) / (filament*1.15));
      float skewEnds = bell((abs(side) - .54) / (filament*1.7)) * shortFade;
      float cloudKnots = clamp(.68 + .82 * cloud + .57 * whorl + .25 * streak + .33 * grain, .25, 1.35);
      float ridge = (.83*nearFold + .69*farFold) * longFade + .35*skewEnds;
      float diffuseDust = shortFade * longFade * cloudKnots;
      float warmFilaments = ridge * cloudKnots;
      light = .135 * host * vec3(.47,.27,.59);
      light += diffuseDust * vec3(.64,.36,.59) * (.75 + .20*complexes);
      light += warmFilaments * vec3(1.10,.70,.66);
      // A subdued pair of projected wisps curves away from the nucleus.
      // No luminous x-ray jet or radio lobes are implied by these colors.
      float sCurve = .191 * sin(7.6 * q.x) + .041 * sin(16. * q.x);
      float ribbons = bell((q.y - sCurve + .015 * streak) / (filament*1.33))
        * smoothstep(.101,.171,abs(q.y)) * (1. - smoothstep(.20,.36,abs(q.x)));
      light += .40 * ribbons * cloudKnots * vec3(.64,.30,.75);
      float center = bell(length(p*vec2(1.,.88)) / sqrt(.041*.041 + pixel*pixel*.40));
      light += 1.88 * center * vec3(1.04,.84,1.10);
    }

    gl_FragColor = vec4(light, 1. - smoothstep(.70, .99, r));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCenaTelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'Centaurus A telescope',
    uniforms: { uCenaBand: { value: 0 } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: CENA_TELESCOPE_FRAGMENT,
  });
}
