/**
 * Reusable procedural flight materials distilled from existing observer scenes.
 * Derived from acen-i/rigil-i.mjs (sampleRigilTerrain, three benches)
 * and gargantua-edmunds/orbit-globe.mjs (cloudP, cFlow and cWisp).
 * Only the weather snippet needs flightStyleNoise(vec3) in [0,1].
 */
export const rigilStrataGLSL = /* glsl */ `
vec3 rigilStrata(vec3 base, float elevationM, float steepness, float erosion, float strataMask) {
  float s = clamp(steepness, 0.0, 1.0);
  float e = clamp(erosion, 0.0, 1.0);
  float m = clamp(strataMask, 0.0, 1.0);
  // Map metres up the canyon wall to the eroded basin's radial terraces.
  float wall = .99 + elevationM * .000055 + (e-.5)*.06;
  vec3 benches=smoothstep(vec3(.60,.73,.85),vec3(.658,.78,.892),vec3(wall))
              -smoothstep(vec3(.690,.828,.936),vec3(.735,.87,.989),vec3(wall));
  vec3 cuts=(wall-vec3(.648,.773,.889))/vec3(.024,.028,.029);
  float terraces=dot(benches,vec3(.61,.78,.89))*(.78+.22*e);
  float scarps=dot(exp(-cuts*cuts),vec3(.50,.74,.73));
  float exposure=clamp(.68*terraces+.50*scarps+.42*s,0.,1.)*m*(.42+.58*e);
  vec3 exposedRock=mix(vec3(.46,.19,.12),vec3(.88,.55,.32),e);
  return mix(base,exposedRock,exposure*.68);
}`;

export const edmundsWeatherGLSL = /* glsl */ `
float edmundsWeather(vec3 sphereDirection, float seconds) {
  vec3 p = normalize(sphereDirection) * vec3(3.2, 6.2, 3.2)
    + vec3(seconds * 0.009, 0.0, -seconds * 0.007);
  float flow = 0.5;
  float amp = 0.52;
  vec3 q = p * 1.9 + flightStyleNoise(p * 4.5) * 0.8;
  for (int i = 0; i < 4; ++i) {
    flow += (flightStyleNoise(q) - 0.5) * amp;
    q = q * 2.06 + vec3(9.3, 14.7, 5.1);
    amp *= 0.52;
  }
  float wisp = flightStyleNoise(p * 9.5 + flow * 1.6);
  float cloud = smoothstep(0.62, 0.86, 0.58 * flow + 0.42 * wisp);
  return clamp(0.5 + (cloud - 0.5) * 0.68, 0.0, 1.0);
}`;
