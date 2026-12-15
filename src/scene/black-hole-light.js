// Shared by the light-chase composition and both navigable scales.
// The radiance is in display space. Combine the images before the shoulder.
export const blackHoleLight = /* glsl */ `
  vec3 diskFire(float side) {
    return mix(vec3(1.12,.38,.095), vec3(1.09,.86,.56), .5-.47*side);
  }
  float diskBoost(float side) { return 1.02-.44*side; }
  float diskPower(float rings, float dust, float fine) {
    return (.24+sq(rings)*2.1+sq(dust)*1.9)*(.78+.41*fine);
  }
  float arcOffset(vec2 q, float inc) {
    return length(vec2(q.x*.82,q.y)) - 1.113 - .29*inc;
  }
  float arcLight(float offset, float strata) {
    return exp(-abs(offset)*8.9)*(.36+sq(strata)*3.4);
  }
`;
