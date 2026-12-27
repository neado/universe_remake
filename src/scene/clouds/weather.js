export const weatherGLSL = /* glsl */ `
// Coordinates are metres in the landing tangent chart. These are sampling
// offsets (opposite to advection), including the offsets used by shadows.
vec2 lowWind() { return vec2(8.5,-2.1)*cloudElapsed; }
vec2 middleWind() { return vec2(15.,-3.4)*cloudElapsed; }
vec2 iceWind() { return vec2(16.5,-4.5)*cloudElapsed; }
// X controls humidity across fronts, Y transitions from stable sheets
// through broken stratocumulus to isolated convection.
vec2 cloudWeather(vec2 p) {
  vec2 q=rot*p/4320000.;
  vec2 shear=vec2(textureLod(rock,q+.34,0.).r,textureLod(rock,rot*q-.41,0.).r)-.5;
  vec2 front=rot*(p+shear*386000.);
  float broad=textureLod(rock,front/2460000.+.23,0.).r;
  float band=textureLod(rock,front/vec2(970000.,368000.)+.47,0.).r;
  float instability=textureLod(rock,p/162000.+.24,0.).r;
  return vec2(.56*broad+.44*band,smoothstep(.42,.66,instability));
}


// A sheared, broken street pattern. Avoid a periodic sine mask and keep
// the dry gaps between adjacent cloud families in the same map as the sun.
float cloudStreets(vec2 p,float footprint) {
  vec2 q=mat2(.97,.24,-.24,.97)*p;
  q.y+=8700.*(cloudNoise(q/228000.+.12,footprint,228000.)-.5);
  float lane=cloudNoise(q/vec2(166000.,26700.)+.43,footprint,26700.);
  float region=cloudNoise(rot*p/308000.-.14,footprint,308000.);
  return mix(.5,lane,smoothstep(.33,.63,region));
}

// Kilometre-scale rolls remain visible when the camera can no longer
// resolve individual lobes. Both representations follow this same mask.
float bankCoverage(vec2 p,vec2 climate,float footprint) {
  float lanes=cloudStreets(p,footprint);
  float banks=province(rot*p/42000.+.36);
  float front=province(p/118000.+vec2(.73,.22));
  float humidity=.36*climate.x+.24*banks+.18*lanes+.22*front;
  return smoothstep(.32,.66,humidity);
}
`;
