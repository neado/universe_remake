// Atlas Drift only: Cen-Moon I is a fictional, airless rocky companion.
// No measured radii, materials, phase, terrain, or parent light are implied.
export const CEN_MOON_ID = 'proxima-b-i';
export const CEN_MOON_PARENT = 'proxima-b';
export const CEN_MOON_SYSTEM = 'alpha-centauri';
export const CEN_MOON_ROUTE = 'atlas-orbit:proxima-b-i';

export function isCenMoon({ id, parentId, systemId, isMoon } = {}) {
  return id === CEN_MOON_ID && parentId === CEN_MOON_PARENT
    && systemId === CEN_MOON_SYSTEM && isMoon === true;
}

// Latitude, longitude and angular (render-space) radius in degrees; depth is
// relative/illustrative. Fixed impacts keep landmarks invariant across views.
const impacts = [
  [ 12,  -4,16.5,1.00], [ 40, -71,10.6,.74], [-36,  41, 9.8,.63],
  [ -9,  84,13.2,.79], [ 61,  47, 7.3,.78], [-47,-117,12.2,.72],
  [ 21,-111, 6.9,.95], [ -6, -60, 5.6,.88], [-29, -26, 8.2,.81],
  [ 34,  28, 4.2,.86], [ 65,-145, 6.6,.56], [-64, -20, 6.4,.76],
  [ 40, 133,10.6,.87], [-12, 158,14.9,.94], [-55, 121, 7.8,.64],
  [ 12,-162, 5.2,.98], [ 30,  68, 4.8,.87], [-45,  94, 5.6,.59],
  [ 57, 102, 4.0,.71], [ 78,   9, 3.8,.94], [-62,  72, 4.0,.78],
  [-15,-135, 7.2,.85], [ 16, 114, 4.3,.90], [-21,  19, 3.4,.95],
];

const rad = Math.PI / 180;
export const CEN_MOON_IMPACTS = Object.freeze(impacts.map(([lat,lon,r,d]) => {
  const a = lat * rad, b = lon * rad;
  return Object.freeze({ axis: Object.freeze([Math.cos(a)*Math.sin(b), Math.sin(a), Math.cos(a)*Math.cos(b)]),
    radius: 2 * Math.sin(r * rad * 0.5), depth: d });
}));
const components = values => values.map(value => value.toFixed(8)).join(',');
const impactCalls = CEN_MOON_IMPACTS.map(({axis,radius,depth}) =>
  '  c += cmImpact(p, vec3(' + components(axis) + '), ' + components([radius,depth]) + ', lod, n);'
).join('\n');

export const CEN_MOON_GLSL = /* glsl */ `
float cmHash(vec3 p) {
  p = fract(p * vec3(.1031,.11369,.13787));
  p += dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float cmNoise(vec3 p) {
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  vec3 X=vec3(1,0,0),Y=vec3(0,1,0),Z=vec3(0,0,1);
  return mix(mix(mix(cmHash(i),cmHash(i+X),f.x),mix(cmHash(i+Y),cmHash(i+Y+X),f.x),f.y),
             mix(mix(cmHash(i+Z),cmHash(i+Z+X),f.x),mix(cmHash(i+Z+Y),cmHash(i+Z+Y+X),f.x),f.y),f.z);
}
float cmFbm(vec3 p) {
  float a=cmNoise(p);
  float b=cmNoise(mat3(0.,.8,.6,0.,-.6,.8,1.,0.,0.) * p * 2.05 + 4.1);
  return a*.69+b*.31;
}
// Return relief, glass-bearing impact melt, bright ejecta and roughness mask.
vec4 cmImpact(vec3 p, vec3 axis, float r, float depth, float lod, float n) {
  vec3 delta=p-axis;
  float d=length(delta);
  if (d > 2.45*r) return vec4(0.);
  vec3 east=normalize(cross(abs(axis.y)>.97 ? vec3(1,0,0) : vec3(0,1,0),axis));
  vec3 north=cross(axis,east);
  vec2 local=vec2(dot(delta,east),dot(delta,north));
  float span=length(local);
  float twist=dot(local/max(.00001,span),vec2(cos(depth*9.),sin(depth*9.)));
  float ray=.57 + .23*cos(twist*31. + depth*19.) + .15*cos(twist*73.-n*1.6);
  float w=max(.025,lod/max(r,.001));
  float x=d/r+n*.045;
  float bowl=-(.012 + .105*r)*depth*(1.-smoothstep(.21,1.04,x));
  float ring=(x-1.)/(.112+w*.40);
  float rim=(.008 + .025*r)*depth*exp(-ring*ring);
  float bench=(.002 + .009*r)*smoothstep(.42,.63,x)*(1.-smoothstep(.66,.92,x))*depth;
  float core=x-.14-n*.06;
  float peak=(.002+.023*r)*depth*exp(-26.*core*core);
  float apron=smoothstep(.98,1.11+w,x)*(1.-smoothstep(1.32,2.34,x));
  float ejecta=apron*ray*depth*(.86+.15*n);
  float melt=(1.-smoothstep(.29,.85,x))*depth;
  return vec4(bowl+rim+bench+peak,melt,ejecta,exp(-18.*(x-1.)*(x-1.)));
}
vec4 cmRelief(vec3 p, float lod) {
  float n=cmFbm(p*24.+vec3(12.3,7.2,3.8))-.5;
  vec4 c=vec4(0.);
${impactCalls}
  float plate=cmFbm(p*4.1+vec3(14.1,2.,.8));
  float mm=cmNoise(p*119.+48.5);
  float grit=(cmNoise(p*364.+31.2)-.5) * (1.-smoothstep(.0017,.0052,lod));
  // Very fine relief fades with footprint, not with view angle.
  c.x+=.010*(plate-.5)+.0017*n+.00024*(mm-.5);
  c.w+=.12*grit;
  return c;
}
vec3 cmShade(vec3 p, vec3 n, vec3 L, vec3 V, vec3 fillDir, float fill) {
  float lod=length(fwidth(p));
  vec4 land=cmRelief(p,lod);
  vec3 dx=dFdx(n),dy=dFdy(n);
  vec3 sx=cross(dy,n),sy=cross(n,dx);
  float det=dot(dx,sx);
  vec3 perturb=(dFdx(land.x)*sx+dFdy(land.x)*sy)*sign(det)/max(abs(det),1e-10);
  vec3 N=normalize(n-perturb*.67);
  float strata=cmFbm(p*6.1+vec3(4.,11.3,39.0));
  float rock=cmFbm(p*47.4+vec3(17.,19.,7.));
  float grit=cmNoise(p*188.+1.3);
  float ground=smoothstep(.21,.73,.72*strata+.28*rock);
  vec3 basalt=vec3(.095,.105,.128), breccia=vec3(.34,.315,.293);
  vec3 mineral=mix(basalt,breccia,ground);
  mineral=mix(mineral,vec3(.066,.071,.083),min(.73,land.y*.50));
  mineral+=vec3(.22,.235,.25)*min(.83,land.z)*.64;
  mineral*=.80+.26*rock+.12*grit;
  float mu=dot(n,L);
  float geometricDay=smoothstep(-.027,.039,mu);
  float lit=max(dot(N,L),0.);
  float seen=max(dot(N,V),.006);
  float ls=lit/max(.01,lit+seen);
  float opposition=.86+.14*pow(max(0.,dot(L,V)),18.);
  float reliefShade=clamp(1.-.12*land.y-.09*land.w,.64,1.);
  vec3 warm=vec3(1.,.883,.793);
  float back=clamp(fill,0.,.15)*max(0.,dot(N,fillDir));
  return mineral*(warm*(.76*ls+.38*lit)*geometricDay*opposition*reliefShade
    + vec3(.44,.65,1.)*back + vec3(.0055,.007,.012));
}
`;
