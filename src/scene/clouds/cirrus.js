export const cirrusGLSL = /* glsl */ `
// Curved streamlines across a continuous upper-air moisture field. Ice
// trails stretch into combs, widen in the shear and thin at their ends.
float cirrusFilaments(vec2 p,float level,float footprint) {
  vec2 q=rot*p;
  float veil=cloudNoise(q/998000.+.21,footprint,998000.);
  float bend=cloudNoise(q/266000.+.49,footprint,266000.)-.5;
  float turn=cloudNoise(rot*q/123000.+.34,footprint,123000.)-.5;
  q.x+=bend*13500.+level*1760.;
  q.y+=bend*25500.+turn*6200.+(veil-.5)*38700.+level*640.;
  float band=cloudNoise(q/vec2(142000.,76000.)+.27,footprint,76000.);
  float moisture=smoothstep(.495,.71,.36*veil+.64*band);
  if(moisture<.002) return 0.;
  float comb=cloudNoise(q/vec2(43000.,15500.)+.52,footprint,15500.);
  vec2 flow=q+vec2(955.,1260.)*(comb-.47);
  float thread=cloudNoise(flow/vec2(23300.,3830.)+.38,footprint,4200.);
  float hairs=cloudNoise((flow+vec2(370.,210.)*thread)/vec2(9600.,1520.)+.76,footprint,1520.);
  float fibers=smoothstep(.425,.681,.42*comb+.39*thread+.19*hairs);
  return moisture*(.08+.92*fibers);
}
vec4 cirrus(vec3 v,float B,float finish,vec3 air,float towerT,out vec4 front) {
  front=vec4(0.);
  vec2 segment=cloudInterval(B,9280.,10020.,finish);
  if(segment.y<=segment.x) return vec4(0.);
  float span=segment.y-segment.x;
  vec4 ice=vec4(0.);
  vec2 wind=iceWind();
  // Integrate wisps across the slab instead of projecting a single sheet.
  const int iceSteps=8;
  float ds=span/float(iceSteps);
  float opticalStep=min(span,7300.)/float(iceSteps);
  for(int i=0;i<iceSteps;i++){
    float t=segment.x+(float(i)+.5)*ds;
    vec3 pt=cloudPoint(v,t);
    vec3 n=normalize(pt);
    float level=(length(pt)-R-9650.)/740.;
    // A grazing step spans many kilometres of ice. Filter along the ray
    // as well as across the pixel, and thin both edges of the ice layer.
    float footprint=max(pixel*t,.23*ds);
    float d=cirrusFilaments(mapPoint(n)+wind,level,footprint);
    d*=1.-smoothstep(.28,.50,abs(level));
    float a=(1.-ice.a)*(1.-exp(-d*opticalStep*.000197*cloudMix.z));
    vec4 layer=vec4(mix(air,cloudLight(dot(n,sun),dot(v,sun),.21,.89),deckVisibility(t,h)),1.)*a;
    ice+=layer;
    front+=layer*sat(.5+(towerT-t)/ds);
  }
  return ice;
}
`;
