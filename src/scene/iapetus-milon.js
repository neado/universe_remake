// USGS feature 3905: Milon is 119 km across at 67.9°N, 270.2°W.
// Keep Cassini Regio on +X (90°W), north on +Y. This is a spherical
// approximation; the worn rim and floor profile are illustrative.
const lat = 67.9 * Math.PI / 180;
const west = 270.2 * Math.PI / 180;
export const MILON_AXIS = Object.freeze([
  Math.cos(lat) * Math.sin(west), Math.sin(lat), -Math.cos(lat) * Math.cos(west),
]);
const radiusKm = 734.3; // JPL mean radius
const rimChord = 2 * Math.sin(119 / (4 * radiusKm));

// Only the direct orbit uses this object-space height term. The existing
// satellite normal, lighting and two-tone albedo remain the sole shading path.
export const milonRelief = /* glsl */ `
        float milon = length(p - vec3(${MILON_AXIS.map(x => x.toFixed(8)).join(', ')})) / ${rimChord.toFixed(8)};
        if (milon < 1.5) {
          float wear = noise3(p * 64.) - .5;
          float cut = noise3(p * 157.) - .5;
          float r = milon + .088 * wear + .036 * cut;
          float lip = 1. - smoothstep(0., .23, abs(r - 1.));
          float wall = 1. - smoothstep(.62, .965, r);
          float terrace = 1. - smoothstep(.42, .66, r);
          float peak = 1. - smoothstep(.045, .26, r + .12 * cut);
          float debris = (1. - smoothstep(.91, 1.43, milon)) * (.044 * wear + .021 * cut);
          height += lip * (.074 + .038 * wear) - wall * .244 - terrace * .065 + peak * .098 + debris;
        }`;
