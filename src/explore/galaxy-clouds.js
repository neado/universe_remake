// Shared, static, pixel-filtered fields for the two telescope plates.
export const GALAXY_CLOUDS_GLSL = /* glsl */ `
  float hash(vec2 p) {
    vec3 h = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }
  float cloud(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0 - 2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.0),f.x), f.y) - 0.5;
  }
  float lobe(float x) { return exp(-x*x); }

  // Irregularly spaced cluster knots. Broaden instead of aliasing as the
  // field of view increases; the extended stellar light remains visible.
  float knots(vec2 grid, float footprint) {
    vec2 cell = floor(grid);
    vec2 c = 0.19 + 0.62 * vec2(hash(cell+3.0), hash(cell-9.7));
    vec2 d = fract(grid) - c;
    float shine = hash(cell + 7.1);
    float area = 0.008 + 0.16 * footprint * footprint;
    return shine * shine * shine * shine * exp(-dot(d,d)/area) * (0.008 / area)
         * (1.0 - smoothstep(0.40,0.88,footprint));
  }
`;
