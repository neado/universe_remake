// The flight mesh bakes SculptedRibbon + ThickerSection. The explorer keeps
// the adjustable GLB and uses the same finish, braid and core selection.
export const FROST_PRESET = Object.freeze({
  profile: 2, thickness: 1, lighting: 'pearl-star', motion: 'readable',
  speed: 1, pattern: 7, core: 'filigree-star',
});

// Filter the two diagonals separately. Below pixel resolution the braid
// resolves to a silver lip instead of flashing white as the shoulder turns.
export const frostBraidGLSL = /* glsl */ `
  vec3 frostBraid(vec3 pearl, vec2 coord) {
    float aa = max(0.004, fwidth(coord.y));
    float edge = 1.0 - smoothstep(0.057, 0.078 + aa, abs(coord.y - 0.10));
    edge *= 1.0 - smoothstep(0.12, 0.38, aa);
    vec2 d = vec2(coord.x * 75.0) + vec2(12.0, -12.0) * (coord.y - 0.1);
    vec2 width = max(fwidth(d), vec2(0.016));
    vec2 lines = 1.0 - smoothstep(vec2(0.024), vec2(0.024) + width, abs(fract(d + 0.5) - 0.5));
    lines *= 1.0 - smoothstep(vec2(0.24), vec2(0.86), width);
    vec3 silver = mix(pearl, vec3(0.25, 0.31, 0.40), 0.45);
    vec3 braid = mix(silver, vec3(0.93, 0.86, 0.74), 0.83 * max(lines.x, lines.y));
    return mix(pearl, braid, edge);
  }
`;
