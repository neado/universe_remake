// Optional image-space experiments for M13/M16 and an optically thin model for M57.
// None is a calibrated exposure. The exploration sky's ordinary shaders are untouched.
const optics = /* glsl */ `
  varying vec2 vUv;
  float triadHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float triadNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(triadHash(i), triadHash(i + vec2(1.0,0.0)), f.x),
               mix(triadHash(i + vec2(0.0,1.0)), triadHash(i + 1.0), f.x), f.y);
  }
  float triadCloud(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; ++i) { v += a * triadNoise(p); p *= 2.1; a *= 0.5; }
    return v;
  }
  float triadBell(float x) { return exp(-x * x); }
  void triadLight(vec3 light, float envelope) {
    gl_FragColor = vec4(light, envelope);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const m13 = /* glsl */ `
  // Reuse the game view's star placement, colors and three random layers.
  // A wider PSF spreads each point's flux into neighboring cells.
  uniform float uTriadMode;
  void main() {
    vec2 p = vUv;
    float pixel = max(length(dFdx(p)), length(dFdy(p)));
    float r = length(p);
    if (r >= 1.0) discard;
    vec3 light = vec3(1.05, 0.92, 0.72) * (1.32 * exp(-9.4 * r * r / (r + 0.10)));
    vec2 sky = p;
    for (int i = 0; i < 3; ++i) {
      sky = mat2(0.8, 0.6, -0.6, 0.8) * sky;
      float freq = 25.0 + 18.0 * float(i);
      vec2 grid = sky * freq + 0.72 * sin(sky.yx * 7.5);
      float blur = uTriadMode * freq;
      // The example PSF is 0.017 in local image coordinates. At the
      // highest layer its wings contribute beyond the nearest cell.
      for (int y = -2; y <= 2; ++y) {
        for (int x = -2; x <= 2; ++x) {
          vec2 offset = vec2(float(x), float(y));
          vec2 cell = floor(grid) + offset + float(i) * 11.7;
          vec2 center = 0.18 + 0.64 * vec2(triadHash(cell + 4.5), triadHash(cell - 6.2));
          vec2 delta = fract(grid) - offset - center;
          if (dot(delta, delta) > 7.3) continue;
          float flux = triadHash(cell + 3.1);
          float width = 0.068 + 0.055 * flux;
          float footprint = pixel * freq;
          float area = width * width + blur * blur + 0.16 * footprint * footprint;
          float glow = exp(-dot(delta, delta) / area) * width * width / area;
          float fade = 1.0 - smoothstep(0.36, 0.85, footprint);
          vec3 tint = mix(vec3(0.67, 0.83, 1.24), vec3(1.18, 0.78, 0.39),
                          pow(triadHash(cell - 2.6), 3.0));
          light += tint * exp(-3.25 * r) * 3.6 * flux * flux * flux * glow * fade;
        }
      }
    }
    triadLight(light, 1.0 - smoothstep(0.42, 0.98, r));
  }
`;

const m16 = /* glsl */ `
  uniform float uTriadMode;
  float projectedStars(vec2 p, float scale, float pixel, float seed) {
    vec2 j = p * scale + seed, cell = floor(j);
    vec2 centre = 0.22 + 0.56 * vec2(triadHash(cell + 1.9), triadHash(cell - 7.0));
    float energy = triadHash(cell + 3.4);
    vec2 d = fract(j) - centre;
    float width = 0.07 + 0.054 * energy;
    float footprint = pixel * scale;
    float area = width * width + 0.18 * footprint * footprint;
    return width * width / area * exp(-dot(d,d) / area) * pow(energy, 7.0);
  }
  float m16PillarEdge(vec2 p, float n, float grain) {
    // Same three heads and taper as telescope kind 4.
    float drift = 0.18 * (n - 0.46) - 0.034 * grain;
    float roots = smoothstep(0.0, 0.56, -p.y);
    float shelf = smoothstep(0.14, 0.29, p.y);
    vec3 dx = p.x + drift - vec3(-0.267, 0.035, 0.313) + vec3(0.21, 0.30, 0.35) * p.y;
    vec3 dy = max(p.y + drift * 0.48 + dx * vec3(0.69, -0.22, 0.32) - vec3(0.292, 0.184, 0.036), 0.0);
    vec3 radius = vec3(0.086, 0.056, 0.051) + vec3(0.216, 0.079, 0.068) * roots
                + vec3(0.055, 0.0, 0.0) * shelf;
    vec3 shape = sqrt(dx * dx + dy * dy) - radius - grain * 0.095;
    return min(shape.x, min(shape.y, shape.z));
  }
  void main() {
    vec2 p = vUv;
    float r = length(p);
    float pixel = max(length(dFdx(p)), length(dFdy(p)));
    if (r >= 1.0) discard;
    float n = triadCloud(p * 4.2 + vec2(0.6, 1.2));
    float grain = triadCloud(vec2(p.x * 21.0 + n, p.y * 17.0 - n)) - 0.46;
    float edge = m16PillarEdge(p, n, grain);

    float nir = step(1.5, uTriadMode);
    float edgeWidth = max(0.014, pixel);
    float dense = smoothstep(edgeWidth, 0.18 + edgeWidth, -edge);
    float dust = (1.0 - smoothstep(-edgeWidth, edgeWidth, edge))
               * (0.75 + 3.38 * dense + 0.66 * n + 0.50 * grain);
    // NIR lets the background through, without erasing the densest heads.
    float transmission = exp(-dust * mix(1.68, 0.47, nir));
    float stars = 0.72 * projectedStars(p, 28.0, pixel, 2.42)
                + 0.68 * projectedStars(p, 57.0, pixel, 8.73);
    float buried = projectedStars(p, 16.0, pixel, 6.63)
                 * (1.0 - smoothstep(-edgeWidth, edgeWidth, edge));
    float width = 0.020 + pixel;
    float rim = triadBell((edge - 0.012) / width) * smoothstep(-0.42, 0.37, p.y)
              * (0.45 + 0.55 * smoothstep(-0.7, 0.5, 0.62 * p.x + p.y));
    float gas = exp(-2.6 * r * r) * (0.16 + 0.27 * n + 0.12 * grain);
    vec3 background = mix(vec3(0.075, 0.35, 0.52), vec3(0.15, 0.096, 0.24), nir) * gas;
    vec3 light = (background + vec3(0.82, 0.87, 1.0) * stars * mix(0.56, 1.23, nir))
               * transmission;
    // Illumination and absorption are different terms. The rim remains
    // outside the silhouette; the mapped colors are filter illustrations.
    light += mix(vec3(0.68, 1.04, 1.14), vec3(0.46, 0.31, 0.68), nir)
             * rim * mix(0.73, 0.15, nir);
    light += vec3(1.36, 0.59, 0.33) * buried * transmission * nir * 1.7;
    triadLight(light, 1.0 - smoothstep(0.66, 0.97, r));
  }
`;

const m57 = /* glsl */ `
  uniform float uTriadAngle;
  void main() {
    vec2 p = vUv;
    float px = max(length(dFdx(p)), length(dFdy(p)));
    float r = length(p);
    if (r >= 1.0) discard;

    // Optically thin, integral of two densities: dense equatorial shell and
    // a longer, fainter bipolar interior. vUv remains centred on the remnant.
    float c = cos(uTriadAngle), s = sin(uTriadAngle);
    vec3 light = vec3(0.0);
    float detail = 1.0 - smoothstep(0.007, 0.024, px);
    for (int i = 0; i < 68; ++i) {
      float t = -0.90 + (float(i) + 0.5) * (1.80 / 68.0);
      vec3 local = vec3(p.x, p.y * c - t * s, p.y * s + t * c);
      vec2 oval = local.xy * vec2(1.0, 1.18);
      float polar = local.z, d = length(oval);
      float theta = atan(oval.y + 0.00001, oval.x);
      float ridge = 0.421 + 0.028 * sin(3.0 * theta + 0.35)
                         + 0.024 * cos(6.0 * theta - 0.15)
                         + 0.009 * sin(15.0 * theta + 7.0 * polar);
      float warp = 0.037 * sin(2.0 * theta - 0.58) + 0.026 * sin(3.0 * theta + 1.6);
      float sheet = triadBell((d - ridge) / 0.050) * triadBell((polar - warp) / 0.147);
      float folds = 0.82 + 0.14 * cos(11.0 * theta + 8.5 * polar) + 0.13 * cos(21.0 * theta);
      float beads = 1.0 + detail * 0.13 * sin(47.0 * theta - 11.0 * polar);
      vec3 band = mix(vec3(0.76, 0.20, 0.077), vec3(0.50, 0.80, 0.38), 1.0 - smoothstep(ridge - 0.063, ridge + 0.030, d));
      float jet = dot(local, vec3(-0.050, 0.018, 1.0));
      float side = smoothstep(-0.23, 0.23, jet);
      vec2 crossSection = oval + vec2(-0.055, 0.019) * jet;
      float axial = (abs(jet) - 0.168) / mix(0.428, 0.475, side);
      float ripple = 0.016 * sin(9.3 * jet + 8.6 * oval.y) * sin(5.7 * oval.x + 12.3 * jet);
      float lobe = length(vec2(length(crossSection) / mix(0.191, 0.209, side), axial)) + ripple;
      float lobeEnvelope = 1.0 - smoothstep(0.76, 1.18, lobe);
      float twist = 0.91 + 0.11 * sin(5.3 * theta + 11.3 * jet)
                         + 0.10 * detail * sin(11.2 * theta - 14.7 * jet);
      float lobeWall = triadBell((lobe - 0.82) / 0.24) * twist;
      float belt = smoothstep(0.02, 0.24, abs(polar));
      light += (3.2 * band * sheet * folds * beads
             + vec3(0.11, 0.50, 1.12) * (0.121 + 0.37 * lobeWall) * lobeEnvelope * (0.61 + 0.39 * belt))
             * (1.80 / 68.0);
    }
    float core = 0.000032;
    float footprint = core + 0.20 * px * px;
    float dwarf = exp(-dot(p,p) / footprint) * core / footprint;
    light += vec3(0.92, 0.97, 1.09) * 2.1 * dwarf;
    triadLight(light, 1.0 - smoothstep(0.79, 0.99, r));
  }
`;

const FRAGMENTS = { 'obs-m13': m13, 'obs-m16': m16, 'obs-m57': m57 };
export function createStellarTriadDiagnostic(target) {
  if (!Object.hasOwn(FRAGMENTS, target?.id)) return null;
  const source = target.mesh?.material;
  if (!source?.isShaderMaterial || typeof source.clone !== 'function') return null;
  const diagnostic = source.clone();
  diagnostic.name = 'Telescope diagnostic: ' + target.id;
  diagnostic.uniforms = { uTriadMode: { value: 0 }, uTriadAngle: { value: 7 * Math.PI / 180 } };
  diagnostic.fragmentShader = optics + FRAGMENTS[target.id];
  diagnostic.needsUpdate = true;
  return diagnostic;
}
