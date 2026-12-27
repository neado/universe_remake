// Only the terrain is simplified while the detailed scene links. The air,
// cloud distribution, shell intersections and lighting use the flight library.
export const transferGroundGLSL = /* glsl */ `
uniform sampler2D watershed;
float relief(vec2 p) { return textureLod(rock,p,0.).r; }
float field(vec2 p) {
  return .54*texture2D(rock,p).r+.29*texture2D(rock,rot*p*2.67+.23).r+.17*texture2D(rock,p*7.5+.1).r;
}
vec3 flightGround(vec3 n,vec3 v,float t,vec2 p) {
  vec2 s=vec2(relief(p/12600000.),relief(rot*p/12600000.+.39))-.5;
  vec2 b=p*.00000067+s*.53;
  vec2 a=vec2(relief(b+.13),relief(rot*b+.41))-.5;
  vec2 c=vec2(relief(p/470000.+.14),relief(rot*p/580000.+.75))-.5;
  vec2 q=(p+a*317000.+c*101000.)/8020000.+s*.2;
  float coast=.64*relief(q)+.36*relief(rot*q*2.39+vec2(.29,.66))+.035*c.x+.021*c.y;
  float land=smoothstep(.509,.529,coast);
  float ridge=field(p/460000.+a);
  float daylight=smoothstep(-.14,.17,dot(n,sun));
  vec3 earth=mix(vec3(.09,.235,.177),vec3(.63,.49,.294),smoothstep(.32,.72,ridge));
  earth=mix(earth,vec3(.87,.91,.96),smoothstep(.656,.78,ridge));
  vec3 ocean=mix(vec3(.027,.114,.24),vec3(.1,.42,.52),smoothstep(.48,.517,coast));
  ocean+=vec3(1.,.89,.68)*.75*pow(max(0.,dot(reflect(v,n),sun)),58.);
  vec3 col=mix(ocean,earth,land)*(.042+daylight*(.66+.42*max(0.,dot(n,sun))));
  if(h<26000. && max(abs(p.x),abs(p.y))<18400.){
    vec4 m=textureLod(watershed,p/36864.+.5,0.);
    vec3 slope=mix(vec3(.165,.347,.208),vec3(.53,.5,.41),smoothstep(.06,.52,m.r));
    slope=mix(slope,vec3(.9,.94,.97),smoothstep(.47,.69,m.r));
    float blend=(1.-smoothstep(9800.,18200.,max(abs(p.x),abs(p.y))))*(1.-smoothstep(9200.,24500.,h));
    col=mix(col,mix(slope,vec3(.064,.28,.39),m.b)*(.075+.91*daylight),blend);
  }
  return col;
}
`;
