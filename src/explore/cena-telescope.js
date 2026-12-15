// NGC 5128: a warped absorbing disc across a spheroid, not a second
// edge-on Sombrero. Orientation and star-forming knots are illustrative.
// See docs/CENA_TELESCOPE.md for the Hubble references and lens checks.
export const CENA_TELESCOPE_FRAGMENT = /* glsl */ `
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

    gl_FragColor = vec4(light, 1. - smoothstep(.70, .99, r));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
