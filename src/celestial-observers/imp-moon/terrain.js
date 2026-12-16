export const TERRAIN=/* glsl */ `
float paHash(vec3 p) {
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float paNoise(vec3 q) {
  vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  return mix(mix(mix(paHash(i),paHash(i+vec3(1,0,0)),f.x),mix(paHash(i+vec3(0,1,0)),paHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(paHash(i+vec3(0,0,1)),paHash(i+vec3(1,0,1)),f.x),mix(paHash(i+vec3(0,1,1)),paHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float paFbm(vec3 p) {return .61*paNoise(p)+.27*paNoise(p*2.13+4.)+.12*paNoise(p*4.28-5.);}
float rim(float v,float at,float width){return 1.-smoothstep(width*.23,width,abs(v-at));}
float bowl(vec3 p,vec3 v,float r,float dep) {
  vec3 dv=(p-normalize(v))/r;
  float scallop=sin(dot(dv,vec3(8.7,-4.7,5.5))+23.*v.x);
  float cut=smoothstep(-.38,.48,sin(dot(dv,vec3(-3.1,5.8,5.9))+16.*v.y));
  float d=length(dv*vec3(1.+.12*v.y,1.-.15*v.x,1.))+.055*scallop;
  return dep*(mix(.055,.29,cut)*rim(d,.99,.22)-(1.-smoothstep(.21,.99,d))*(.73+.27*cut));
}
float paleRay(float angle,float d,float bearing,float reach,float width) {
  float twist=.042*sin(1.74*d+2.4*bearing)+.022*d*sin(2.6*bearing);
  float a=angle-bearing-twist;
  float da=abs(atan(sin(a),cos(a)));
  float w=width*mix(1.13,.56,smoothstep(1.3,reach,d));
  return (1.-smoothstep(.30*w,w,da))*smoothstep(1.00,1.24,d)*(1.-smoothstep(reach*.62,reach,d));
}
vec4 paleTerrain(vec3 p) {
  float t=paFbm(p*7.5+7.2), wear=paNoise(p*25.+8.2);
  vec2 q=vec2(p.x,p.y);
  float vis=smoothstep(.29,.65,p.z);
  // A broad dark plain in one side of the face, irregular rather than an
  // imposed painted hemisphere. A long low wrinkle crosses its interior.
  vec2 mare=q-vec2(-.37,.16);
  float ang=atan(mare.y+.0001,mare.x);
  float dm=length(mare*vec2(.93,1.16))/(.65+.054*sin(5.*ang)+.035*sin(8.*ang+.71)+.075*(t-.5));
  float plain=(1.-smoothstep(.85,1.07,dm))*vis;
  float plainBow=exp(-pow((q.y+.44*q.x-.195+.07*sin(q.x*10.))/.053,2.))*plain;
  float craterField=0.;
  craterField+=bowl(p,vec3(.55,.41,.72),.142,.044)+bowl(p,vec3(.70,-.49,.56),.132,.040)
    +bowl(p,vec3(.35,.69,.61),.112,.043)+bowl(p,vec3(.12,.67,.74),.126,.037)
    +bowl(p,vec3(.54,.17,.82),.074,.030)+bowl(p,vec3(.67,.04,.73),.096,.037)
    +bowl(p,vec3(-.12,-.62,.77),.139,.041)+bowl(p,vec3(-.47,-.51,.71),.131,.037)
    +bowl(p,vec3(.15,-.76,.63),.085,.033)+bowl(p,vec3(.78,.45,.39),.090,.029)
    +bowl(p,vec3(.33,-.48,.81),.072,.034)+bowl(p,vec3(.23,.43,.87),.066,.031)
    +bowl(p,vec3(-.63,-.08,.75),.089,.023)+bowl(p,vec3(-.25,.29,.93),.073,.018)
    +bowl(p,vec3(.45,-.53,-.60),.185,.049)+bowl(p,vec3(-.83,-.21,-.51),.145,.045)
    +bowl(p,vec3(-.33,.62,-.74),.138,.039);
  float height=(t-.5)*mix(.058,.016,plain)+craterField*(1.-.76*plain)+.009*plainBow;
  height+=rim(dm,1.0,.14)*(.012+.009*wear)*vis;
  // The fresh crater sits astride the boundary. Soft stepped rim and a small
  // off-centre peak keep the rays' source readable in the close low-Sun view.
  vec2 b=q-vec2(.16,-.245);
  float a=atan(b.y+.0001,b.x);
  float d=length(b*vec2(1.01,.94))/(.213+.014*sin(5.*a)+.011*(wear-.5));
  float rockBreak=(.36+.64*smoothstep(.28,.73,wear+.18*sin(5.*a)))*(.72+.28*sin(2.*a+.45));
  float freshRim=rim(d,1.0,.164)*vis*rockBreak;
  float ledge=rim(d,.76+.037*sin(5.*a),.133)*vis*(.47+.53*smoothstep(-.50,.28,cos(1.92*a-1.0)));
  float pit=(1.-smoothstep(.33,1.,d))*vis;
  float peaks=exp(-dot(b-vec2(.018,.004),b-vec2(.018,.004))*420.)*vis;
  height+=.046*freshRim+.023*ledge-.053*pit+.043*peaks;
  height+=rim(d,.95,.23)*wear*.004;
  // Separate rays of varying length with faded grains, bridging old relief
  // and plain. This field changes albedo, never adds an emitter or line mesh.
  float ray0=paleRay(a,d,2.47,5.36,.144);
  float ray1=paleRay(a,d,2.22,4.53,.079)*smoothstep(1.25,2.30,d);
  float ray2=paleRay(a,d,1.57,4.34,.113);
  float ray3=paleRay(a,d,.60,4.02,.129);
  float ray4=paleRay(a,d,-2.17,3.63,.134);
  float ray5=paleRay(a,d,-.60,2.75,.078);
  float ejecta=exp(-max(0.,d-1.)*2.02)*smoothstep(.98,1.22,d);
  float texture=.64+.36*paNoise(p*52.);
  float rays=vis*texture*(1.19*ray0+.70*ray1+.99*ray2+.85*ray3+.74*ray4+.58*ray5+.37*ejecta);
  return vec4(height,plain,clamp(rays,0.,.90),freshRim);
}
`;
export const SURFACE=/* glsl */ `
vec3 paleShade(vec3 p,vec3 L,vec3 eye,int optics){
  vec4 m=paleTerrain(p);
  float coarse=paNoise(p*43.+3.);
  float grain=paNoise(p*121.-14.);
  float h=m.x+(.56*coarse+.44*grain-.50)*mix(.0031,.0008,m.y);
  vec3 dx=dFdx(p),dy=dFdy(p),su=cross(dy,p),sv=cross(p,dx);
  float g=dot(su,dx);
  vec3 D=(dFdx(h)*su+dFdy(h)*sv)*sign(g)/max(abs(g),1e-8);
  vec3 N=normalize(p-.74*D/(1.+.31*length(D)));
  vec3 rock=mix(vec3(.148,.160,.175),vec3(.391,.376,.340),paFbm(p*18.3+3.)*.69+.31*grain);
  vec3 smoothPlain=mix(vec3(.032,.045,.065),vec3(.101,.118,.137),.51*coarse+.49*grain);
  vec3 albedo=mix(rock,smoothPlain,m.y);
  albedo=mix(albedo,vec3(.735,.709,.646),m.z);
  albedo=mix(albedo,vec3(.656,.646,.612),m.w*.23);
  if(optics==3)return albedo*(.62+.22*max(dot(eye,p),0.));
  float geo=dot(p,L), nl=max(dot(N,L),0.);
  float shade=(.045+1.02*pow(nl,.94))*smoothstep(-.065,.078,geo);
  float ambient=.018+.060*smoothstep(-.38,.47,geo);
  return albedo*(shade*vec3(1.08,1.035,.97)+ambient*vec3(.74,.82,.98))*(1.-.13*max(0.,-m.x*7.)*(1.-nl));
}
`;
