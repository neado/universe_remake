// The flight mesh bakes SculptedRibbon + ThickerSection. The explorer keeps
// the adjustable GLB and uses the same finish, braid and core selection.
export const FROST_PRESET = Object.freeze({
  profile: 2, thickness: 1, lighting: 'pearl-star', motion: 'readable',
  speed: 1, pattern: 7, core: 'filigree-star',
});

// Work in linear light, before tone mapping. The two reflections are tied to
// the curved hull normal, so a turning ship catches a moving band of light.
export const hullLightGLSL = /* glsl */ `
  uniform vec2 uRibbonPulse;
  uniform vec3 uTonesA, uTonesB;
  vec3 lightFlightHull(vec3 base, vec3 n, vec3 v, vec3 sun, vec2 st, float drive, float time) {
    vec3 r = reflect(-v,n);
    float grazing = 1.0-clamp(abs(dot(n,v)),0.,1.);
    float rim = grazing*grazing;
    float lit = smoothstep(-.48,.86,dot(n,sun));
    float roll = dot(r,normalize(vec3(-.20,.85,.42)+.46*sun));
    float width = min(.18,fwidth(roll)*.50);
    float curtain = 1.-smoothstep(.035,.18+width,abs(roll-.41));
    float filament = 1.-smoothstep(.004,.035+width,abs(roll-.53));
    float halo = pow(max(0.,dot(r,sun)),18.);
    float dusk = 1.-smoothstep(.06,.36,abs(roll+.11));
    float edge = abs(st.y-.5);
    float filterWidth = max(.002,fwidth(st.y));
    float lip = (1.-smoothstep(.003,.011+filterWidth,abs(edge-.421)))
        * (1.-smoothstep(.04,.28,filterWidth));
    float beacon = pow(.5+.5*cos(6.28318*(3.*st.x-time*.64)),7.);
    vec3 pearl = base*mix(vec3(.48,.61,.83),vec3(1.04,1.015,.98),lit);
    pearl *= 1.-dusk*.31;
    vec3 reflection = vec3(.51,.72,1.)*(curtain*.33+rim*.20)*(1.-lit*.62)
      + vec3(1.,.79,.48)*(filament*.35+halo*.88+rim*rim*.36);
    reflection += vec3(.07,.56,1.)*(lip*(.19+drive*(.42+.58*beacon))+
      rim*drive*.26*(1.-lit));
    // The two moving caustics share their azimuth with the orbiting spark heads.
    if (uRibbonPulse.y > .001) {
      vec2 offsets = fract(st.x - vec2(uRibbonPulse.x,.49-uRibbonPulse.x) + .5)-.5;
      vec2 beam = exp(-offsets*offsets*540.);
      vec3 bounce = uTonesA*beam.x + uTonesB*beam.y;
      reflection += bounce*uRibbonPulse.y*(.28 + .7*edge + .45*rim + .56*lip);
    }
    return pearl + reflection/(1.+.62*pearl);
  }
`;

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
