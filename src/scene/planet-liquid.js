// Shared, scale-aware water details for bounded planetary surfaces.
export const planetLiquidGLSL = /* glsl */ `
// Coordinates and velocity use the same local units. Two gust phases
// break up the cross-current while leaving the shore mask stationary.
vec2 liquidFlow(vec2 p, float time, vec2 velocity, float scale) {
  vec2 q=p/max(.001,scale);
  float eddy=sin(dot(q,vec2(.42,.23))+.28*time)+.42*sin(q.y-.17*time);
  return p-velocity*time+vec2(-velocity.y,velocity.x)*eddy*2.6;
}
float liquidWave(vec2 p,float time,float scale) {
  vec2 q=p/max(.001,scale);
  float a=sin(dot(q,vec2(1.7,.83))+time*.71);
  float b=sin(dot(q,vec2(-.62,2.13))-time*.93+.8*sin(q.x*.71));
  return .5*a+.32*b+.18*sin(dot(q,vec2(3.7,-2.9))+time*1.27);
}
float liquidShoreFoam(float depth,float wave,float width) {
  float shore=1.-smoothstep(width*.28,width,depth+wave*width*.13);
  float crest=smoothstep(.48,.76,wave);
  return clamp(shore*.72+crest*(1.-smoothstep(width*.25,width*1.8,depth))*.34,0.,1.);
}
vec3 liquidTint(vec3 water,vec3 shore,float wave,float foam,float strength) {
  return mix(water*(1.+strength*wave),shore,clamp(foam,0.,1.));
}
`;
