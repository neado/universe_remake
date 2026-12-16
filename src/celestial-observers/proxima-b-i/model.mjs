// One fictional airless companion. Terrain, radiometry and composition are artist models.
export const CEN_MOON_ID = 'proxima-b-i';
export const CEN_MOON_PARENT = 'proxima-b';
export const CEN_MOON_SYSTEM = 'alpha-centauri';
export const CEN_MOON_ROUTE = 'atlas-orbit:proxima-b-i';

export function isCenMoon({ id, parentId, systemId, isMoon } = {}) {
  return id === CEN_MOON_ID && parentId === CEN_MOON_PARENT
    && systemId === CEN_MOON_SYSTEM && isMoon === true;
}

export const CEN_MOON_MODES=Object.freeze(['natural','grazing','albedo']);
export const CEN_MOON_SUN=Object.freeze({
  natural:Object.freeze([-.79,.315,.503]),
  grazing:Object.freeze([-.928,.279,.217]),
});
export const CEN_MOON_MAX_PARENT_LIGHT=.035;

// RG: linear fixed-point displacement. B: model diffuse reflectance.
// The 3-D locality of every summit/floor is identical in all three modes.
export const CEN_MOON_MAP_GLSL = /* glsl */ `
uniform sampler2D uCenTerrain;
uniform float uCenReady;
vec2 cmUV(vec3 n) {
  return vec2(.5+atan(n.x,n.z)/6.28318530718,.5+asin(clamp(n.y,-1.,1.))/3.14159265359);
}
float cmHeight(vec3 samplePx) {
  return (dot(samplePx.rg,vec2(.996108949,.003891051))*.142-.083)*uCenReady;
}
vec3 cmTexture(vec3 n) {
  return texture2D(uCenTerrain,cmUV(n)).rgb;
}
`;

export const CEN_MOON_GLSL = /* glsl */ `
float cmGrain(vec3 p) {
  p=fract(p*vec3(.1031,.1137,.1388));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
// Ray against the same displaced radial height field used to show relief,
// not an artist-painted black rim. Tall walls can occlude a sun-facing
// crater floor. Geometrically spaced probes cover both local and broad relief.
vec3 cmFilteredSample(vec3 n,float lod){return texture2DLodEXT(uCenTerrain,cmUV(n),lod).rgb;}
float cmVisibility(vec3 p, vec3 L, float h,float lod) {
  vec3 start=p*(1.+h);
  float t=.0021;
  float horizon=-.18;
  for(int i=0;i<17;i++){
    vec3 ray=start+L*t;
    float r=length(ray);
    float terrain=1.+cmHeight(cmFilteredSample(ray/r,lod));
    horizon=max(horizon,(terrain-r-.00064)/t);
    t*=1.373;
  }
  return 1.-smoothstep(-.013,.057,horizon);
}
vec3 cmShade(vec3 p,vec3 L,vec3 V,vec3 parentL,float fill,int mode) {
  float lod=clamp(log2(max(.8,length(fwidth(p))*210.)),.94,2.15);
  vec3 samplePx=cmFilteredSample(p,lod);
  float h=cmHeight(samplePx);
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 sx=cross(dy,p),sy=cross(p,dx);
  float det=dot(dx,sx);
  vec3 dh=(dFdx(h)*sx+dFdy(h)*sy)*sign(det)/max(abs(det),1.e-10);
  dh/=sqrt(1.+.12*dot(dh,dh));
  vec3 N=normalize(p-dh*.94/max(.92,1.+h));
  float tex=samplePx.b;
  float detail=1.-smoothstep(.0013,.0055,length(fwidth(p)));
  float grit=.5*(cmGrain(p*428.)+cmGrain(p*761.));
  float rho=mix(.17,.065+.34*tex,uCenReady)*(1.+.09*(grit-.5)*detail);
  vec3 mineral=rho*mix(vec3(.875,.917,.985),vec3(1.04,1.,.955),smoothstep(.16,.61,tex));
  if(mode==2)return mineral*.89;
  float mu=dot(p,L), nl=max(0.,dot(N,L)), nv=max(.009,dot(N,V));
  float direct=0.;
  if(mu>-.105 && nl>.001){
    float vis=mu<.57 ? cmVisibility(p,L,h,lod) : 1.;
    float ls=nl/max(.014,nl+nv);
    float edge=smoothstep(-.105,-.020,mu);
    direct=(.55*ls+.56*nl)*(.065+.935*vis)*edge;
  }
  // Low-order diffuse planetshine; deliberately faint and subordinate
  // to direct stellar light. No glow, no specular coat, no atmospheric rim.
  float parent=fill*max(0.,dot(N,parentL))*(1.-.75*clamp(direct,0.,1.));
  vec3 dark=vec3(.0030,.0033,.0039);
  return mineral*(direct*vec3(1.018,.992,.957)+parent*vec3(.78,.88,1.)+dark);
}
`;
