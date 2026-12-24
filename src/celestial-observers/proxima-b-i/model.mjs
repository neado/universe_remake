// One fictional airless companion. Terrain, radiometry and composition are artist models.
export const CEN_MOON_ID = 'proxima-b-i';
export const CEN_MOON_PARENT = 'proxima-b';
export const CEN_MOON_SYSTEM = 'alpha-centauri';
export const CEN_MOON_ROUTE = 'atlas-orbit:proxima-b-i';

export function isCenMoon({ id, parentId, systemId, isMoon, route, isStar, procedural } = {}) {
  return id === CEN_MOON_ID && parentId === CEN_MOON_PARENT
    && systemId === CEN_MOON_SYSTEM && isMoon === true && !isStar && !procedural
    && (route == null || route === CEN_MOON_ROUTE);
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
  // atan(0,0) is undefined at the mesh poles.
  float phi=dot(n.xz,n.xz)<1.e-12 ? 0. : atan(n.x,n.z);
  return vec2(.5+phi/6.28318530718,.5+asin(clamp(n.y,-1.,1.))/3.14159265359);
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
// Central differences on the same spherical height field as the silhouette.
// Derivatives of screen-space height were constant over fragment quads and
// smudged the terraced walls; reserve derivatives for the footprint only.
float cmHeightUV(vec2 uv,float lod) {
  return cmHeight(texture2DLodEXT(uCenTerrain,uv,lod).rgb);
}
vec3 cmNormal(vec3 p,vec2 uv,float h,float lod,out float sky) {
  float scale=.83*exp2(lod);
  vec2 ds=scale/vec2(1536.,768.);
  float east=cmHeightUV(uv+vec2(ds.x,0.),lod);
  float west=cmHeightUV(uv-vec2(ds.x,0.),lod);
  float north=cmHeightUV(uv+vec2(0.,ds.y),lod);
  float south=cmHeightUV(uv-vec2(0.,ds.y),lod);
  float arc=scale*(3.14159265359/768.);
  float latitudeRadius=length(p.xz);
  vec3 E=vec3(p.z,0.,-p.x)/max(latitudeRadius,.00001);
  vec3 N=cross(p,E);
  vec3 slope=((east-west)*E/max(latitudeRadius,.08)+(north-south)*N)/ (2.*arc);
  slope*=smoothstep(.012,.06,latitudeRadius);
  slope/=sqrt(1.+.18*dot(slope,slope));
  // First-order sky occlusion in concave rubble pockets, not a painted rim.
  float enclosure=(.25*(east+west+north+south)-h)/arc;
  sky=1.-.30*smoothstep(.018,.30,enclosure);
  return normalize(p-slope/max(.92,1.+h));
}
vec3 cmShade(vec3 p,vec3 L,vec3 V,vec3 parentL,float fill,int mode) {
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  float lod=clamp(log2(max(1.,footprint*244.462))-.16,0.,2.75);
  vec2 uv=cmUV(p);
  vec3 samplePx=texture2DLodEXT(uCenTerrain,uv,lod).rgb;
  float h=cmHeight(samplePx);
  float tex=samplePx.b;
  float detail=1.-smoothstep(.0008,.0032,footprint);
  float grit=.5*(cmGrain(p*428.)+cmGrain(p*761.));
  float rho=mix(.17,.065+.34*tex,uCenReady)*(1.+.065*(grit-.5)*detail);
  // Cooler dark infill and pale warm ejecta share the same reflectance map.
  vec3 mineral=rho*mix(vec3(.736,.803,.924),vec3(1.125,1.032,.923),smoothstep(.16,.64,tex));
  if(mode==2)return mineral*.89;
  float sky;
  vec3 N=cmNormal(p,uv,h,lod,sky);
  float mu=dot(p,L), nl=max(0.,dot(N,L)), nv=max(.009,dot(N,V));
  float direct=0.;
  if(mu>-.105 && nl>.001){
    float vis=mu<.57 ? cmVisibility(p,L,h,lod) : 1.;
    float ls=nl/max(.014,nl+nv);
    float edge=smoothstep(-.105,-.020,mu);
    direct=(.55*ls+.56*nl)*(.065+.935*vis)*edge;
  }
  // Preserve the actual stage direction and capped incident irradiance.
  // Integrate a soft-edged, extended source across a horizon instead of a
  // point light. Its modeled angular width is illustrative, not measured.
  float cosine=dot(N,parentL);
  const float halfWidth=.23;
  float transition=clamp(cosine+halfWidth,0.,2.*halfWidth);
  float disc=max(0.,cosine-halfWidth)+transition*transition/(4.*halfWidth);
  // The native ACES toe clipped virtually all of the weak bounce. Only the
  // optional reflected-light channel gets a shadow exposure lift (up to
  // three stops), never the main light or the unlit reflectance view.
  float shadow=1.-smoothstep(.018,.22,direct);
  float parent=fill*disc*(1.+7.*shadow)*(1.-.78*clamp(direct,0.,1.));
  vec3 dark=vec3(.0030,.0033,.0039);
  return mineral*sky*(direct*vec3(1.018,.992,.957)+parent*vec3(.70,.86,1.)+dark);
}
`;
