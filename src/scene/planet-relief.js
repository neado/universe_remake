// Reusable low-cost planetary mountain / valley field.
// Coordinates are local tangent-plane meters; seed is a stable numeric site seed.
// Return value is elevation in meters. Call with the same world coordinate at
// every altitude so orbital views and descent share one continuous terrain.
export const planetReliefGLSL = /* glsl */ `
float prHash(vec2 p, float seed) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+seed*.000013);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float prNoise(vec2 p,float seed) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(prHash(i,seed),prHash(i+vec2(1.,0.),seed),f.x),
    mix(prHash(i+vec2(0.,1.),seed),prHash(i+1.,seed),f.x),f.y);
}
float planetMountainValleyMeters(vec2 worldMeters,float seed) {
  // Broad provinces, tilted mountain chains, elevated tablelands and a dry
  // dendritic channel system. Fixed samples keep shader cost bounded.
  const mat2 turn=mat2(.819,.574,-.574,.819);
  vec2 p=turn*worldMeters;
  vec2 warp=vec2(prNoise(p/170000.,seed),prNoise(p/170000.+31.7,seed))-.5;
  float province=prNoise(p/235000.+warp*.65,seed+11.);
  float upland=smoothstep(.43,.73,province);
  float basin=1.-smoothstep(.24,.47,province);
  vec2 fault=vec2(prNoise(turn*p/21600.+warp,seed+9.),prNoise(p/17400.,seed+17.))-.5;
  vec2 chainP=p+warp*76000.+fault*17600.;
  float chain=abs(prNoise(chainP/69000.,seed+29.)-.5);
  float foothills=prNoise(p/39000.,seed+47.)-.5;
  float ridges=max(0.,1.-3.6*chain);
  ridges*=ridges*(.85+foothills+.63*fault.y);
  float channels=abs(prNoise(p/27500.+warp*.22+fault*.15,seed+83.)-.5);
  float dryValley=(1.-smoothstep(.008,.079,channels))*(.63+.64*fault.x);
  float detail=prNoise(p/11500.,seed+131.)-.5;
  return 1800.*(upland-.34*basin)+2450.*ridges*smoothstep(.38,.68,province)
    +720.*foothills-930.*dryValley*(.25+.75*upland)+330.*detail;
}
`;
