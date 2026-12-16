// Remnant I in Atlas Drift is fictional: a slate-grey, fractured moon.
// Geometry, spectral modes, and albedo are illustrative, not measurements.
export const REMNANT_I = Object.freeze({ id:'velad-i', name:'Remnant I', parentId:'vela-d',
  systemId:'vela-pulsar', route:'atlas-orbit:velad-i' });
export const REMNANT_BANDS = Object.freeze([
  Object.freeze({ id:'natural', title:'自然色', description:'模拟可见光反照率' }),
  Object.freeze({ id:'relief', title:'低角度地形', description:'模型地形阴影；使用同一照明方向' }),
  Object.freeze({ id:'strata', title:'层理假色', description:'程序生成色带，不代表实测光谱' }),
]);
export function matchesRemnantI({ id, parentId, systemId, isMoon, route } = {}) {
  return id===REMNANT_I.id && parentId===REMNANT_I.parentId && systemId===REMNANT_I.systemId
    && isMoon===true && (route==null || route===REMNANT_I.route);
}
export function remnantBandIndex(id) { return REMNANT_BANDS.findIndex(b=>b.id===id); }

const craters = [
  [ -9, -49,19.3,.98], [ 33,  32,11.4,.76], [-36,  43,10.3,.79],
  [ 19,  77,13.6,.60], [  8, -91, 7.8,.96], [ 48, -24, 6.6,.78],
  [ 17,   0, 5.5,.80], [-41, -18, 7.6,.89], [-63,  32, 5.0,.57],
  [ 54,  85, 7.0,.72], [-30,-132, 8.9,.97], [ 13, 154,12.8,.87],
  [ 47,-145, 9.6,.83], [-42, 127,11.6,.62], [62, -96, 4.0,.88],
  [-17,  13, 3.6,.77], [ 20, -46, 3.9,.80], [-54, -70, 6.8,.85],
];
const radians=Math.PI/180;
export const REMNANT_CENTRES=Object.freeze(craters.map(([lat,lon,r,depth])=>{
  const a=lat*radians,b=lon*radians;
  return Object.freeze({axis:Object.freeze([Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)]),
    chord:2*Math.sin(r*radians*.5),depth});
}));
const f=xs=>xs.map(x=>x.toFixed(8)).join(',');
// The vertex and fragment stages share this *same* radial field. Coarse
// ridges and depressions affect the limb, not just a screen-space normal.
const calls=REMNANT_CENTRES.map(({axis,chord,depth})=>
  '  hit += riCrater(p,vec3('+f(axis)+'),'+f([chord,depth])+',jag);').join('\n');
export const REMNANT_GRID=Object.freeze([224,144]);
export const REMNANT_LAND=/* glsl */ `
float riSq(float x){ return x*x; }
float riHash(vec3 p) {
  p=fract(p*vec3(.12715,.11671,.1031));
  p+=dot(p,p.zyx+39.39);
  return fract((p.x+p.z)*p.y);
}
float riNoise(vec3 p) {
  vec3 a=floor(p),m=fract(p); m=m*m*(3.-2.*m);
  vec3 x=vec3(1,0,0),y=vec3(0,1,0),z=vec3(0,0,1);
  return mix(mix(mix(riHash(a),riHash(a+x),m.x),mix(riHash(a+y),riHash(a+x+y),m.x),m.y),
    mix(mix(riHash(a+z),riHash(a+z+x),m.x),mix(riHash(a+z+y),riHash(a+x+y+z),m.x),m.y),m.z);
}
float riFbm(vec3 p) {
  return .7*riNoise(p)+.3*riNoise(p.zxy*2.071+vec3(9.7,17.3,2.7));
}
// Orthogonal octave rotation, so no cardinal grid is visible at the poles.
const mat3 riR=mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
vec4 riCrater(vec3 p,vec3 c,float r,float depth,float jag) {
  vec3 delta=p-c;
  float d2=dot(delta,delta);
  if(d2>r*r*10.24) return vec4(0.);
  float s=max(0.,sqrt(d2)/r+.101*jag);
  float basin=1.-smoothstep(.48,.98,s);
  float terrace=1.-smoothstep(.73,.81,s);
  float scarp=exp(-riSq((s-.984)*7.));
  float apron=smoothstep(.94,1.04,s)*exp(-riSq((s-1.)*2.));
  float peak=exp(-riSq((s-.075)*7.))*smoothstep(.08,.21,r);
  float h=pow(r,.78)*depth*(-.065*basin-.021*terrace+.035*scarp+.012*apron+.057*peak);
  // Ejecta breaks into radial fans instead of a perfect uniform ring.
  vec3 ray=delta-c*dot(delta,c);
  vec3 radial=ray*inversesqrt(max(dot(ray,ray),1.e-6));
  float plume=riNoise(radial*13.+c*14.);
  float streak=riNoise(radial*60.+c*5.);
  float rays=smoothstep(.28,.87,plume)*(.10+.79*streak)*smoothstep(.83,1.08,s)*(1.-smoothstep(1.04,2.81,s));
  return vec4(h,basin,scarp+.74*peak,depth*(rays+.18*apron));
}
struct RiLand { float h; float province; float split; float extent; vec4 hit; };
RiLand riLand(vec3 p) {
  vec3 q=riR*p;
  float q0=riNoise(q*2.9+vec3(7.1,1.,4.7))-.5;
  float q1=riNoise(p*6.1+q0*1.32+36.)-.5;
  float q2=riNoise(q*13.7+q1*1.1+85.)-.5;
  float q3=riNoise(p*29.+q2*1.5+14.)-.5;
  float rugged=.64*q0+.33*q1+.18*q2+.11*q3;
  float jag=q2+.4*q3;
  vec4 hit=vec4(0.);
${calls}
  // One oblique rupture. It arcs across the near hemisphere, offsets
  // along strike and dies out over the older far-side highlands.
  float split=dot(p,normalize(vec3(.65,-.72,.12)))+.077*sin(6.*p.y+2.6*p.x)
             +.19*q1+.091*q2+.043*q3;
  float reach=smoothstep(-.31,.58,p.z+.47*p.y);
  float basinWeight=1.-.81*min(hit.y,1.);
  reach*=basinWeight;
  float cut=(1.-smoothstep(.003,.057,abs(split)))*reach;
  float plate=(smoothstep(-.072,.066,split)-.5)*reach;
  float wall=exp(-riSq((split-.071)*20.))*reach;
  float mantle=.072*(p.y*p.y-.4)-.057*p.x*p.z+.020*q0;
  float h=mantle+.035*rugged+(.010*q2+.0048*q3)*basinWeight
        -.025*cut+.017*plate+.010*wall+hit.x;
  return RiLand(h,rugged,split,reach,hit);
}
float riRadius(vec3 p) { return 1.+clamp(riLand(p).h,-.14,.14); }
// Coarse, two-tap approximation of the terrain horizon. Probe *toward*
// the key in local space at the vertex; keep the fine normal per fragment.
// Interpolate clearance, not a binary visibility or a screen-space offset.
float riClearance(vec3 p,vec3 toKey,float fineQuality) {
  float mu=dot(p,toKey);
  if (fineQuality<.5 || mu>.66 || mu<-.16) return 1.;
  vec3 a=p+.056*toKey;
  vec3 b=p+.142*toKey;
  float ca=length(a)-riRadius(normalize(a));
  float cb=length(b)-riRadius(normalize(b));
  return min(ca,cb)+smoothstep(.51,.66,mu)*.08;
}
`;
export const REMNANT_GLSL=/* glsl */ `
${REMNANT_LAND}
// A sparse distribution in 3-space restricted to a thin spherical shell.
// Evaluate the nearest eight lattice points. Each disk plus jitter lies
// entirely within that support, including across longitude and poles.
vec4 riSeed(vec3 cell) {
  vec4 h=fract(cell.xyzx*vec4(.1031,.1030,.0973,.1099));
  h+=dot(h,h.wzxy+33.33);
  return fract((h.xxyz+h.yzzw)*h.zywx);
}
vec3 riImpacts(vec3 p,float density,float warp) {
  vec3 seed=floor(p*density);
  vec3 sum=vec3(0.);
  for(int i=0;i<8;i++){
    vec3 cell=seed+vec3(float(i&1),float((i>>1)&1),float(i>>2));
    vec4 seed4=riSeed(cell);
    vec3 center=cell+.48*(seed4.xyz-.5);
    float radius=.077+.26*seed4.w*seed4.w;
    vec3 delta=center-p*density;
    float off=dot(p,delta);
    float influence=1.-smoothstep(.12,.28,abs(off));
    vec3 tangent=delta-p*off;
    if(abs(off)>.28||dot(tangent,tangent)>3.*radius*radius) continue;
    float x=length(tangent)/radius+.14*warp;
    float bowl=1.-smoothstep(.31,.99,x);
    float rim=exp(-riSq((x-1.)*6.));
    float halo=1.-smoothstep(.98,1.55,x);
    sum+=vec3(radius*(.045*rim-.126*bowl)/density,bowl,rim+.21*halo)*influence;
  }
  return sum;
}
// One function for both the visible crust and adjacent normal taps.
// Only a sample's height contributes to the two neighboring evaluations.
struct RiCrust { float bed; float height; float cavity; vec3 albedo; float proxy; };
RiCrust riCrust(vec3 p,float fineQuality,float footprint) {
  RiLand land=riLand(p);
  vec3 q=riR*p;
  float a=riNoise(q*47.+land.province*3.+8.)-.5;
  float b=riNoise(p*93.+1.7*a+5.)-.5;
  float c=(riNoise(q*193.+b*1.4+17.)-.5)*(1.-smoothstep(.0018,.0088,footprint));
  float fine=(1.-smoothstep(.0011,.0058,footprint))*fineQuality;
  float d=0.;
  if(fine>0.) d=(riNoise(p*424.+.94*c+26.)-.5)*fine;
  float grit=.67*a+.42*b+.28*c+.21*d;
  float regolith=smoothstep(.008,.31,land.province+.15*grit);
  vec3 pits=riImpacts(p,7.8,grit);
  float middle=1.-smoothstep(.004,.014,footprint);
  if (fineQuality>.5&&middle>0.) pits+=middle*riImpacts(p,19.2,grit);
  if(fine>0.) pits+=fine*riImpacts(p,45.,grit);
  float weathering=smoothstep(-.12,.21,land.province+.28*grit);
  float inBasin=min(1.,land.hit.y);
  pits*=mix(.31,1.,weathering)*(1.-.74*inBasin);
  float split=land.split+.016*a+.008*b+.004*c+.002*d;
  float reach=land.extent;
  float width=.022+.017*smoothstep(-.26,.22,land.province+.11*grit);
  float fault=(1.-smoothstep(.002,width,abs(split)))*reach;
  float f2=split+.067+.024*sin(p.y*22.-.3)+.012*grit;
  float offset=(1.-smoothstep(.0004,.012,abs(f2)))*reach;
  float crest=(1.-smoothstep(.002,.017,abs(split-width)))*reach;
  float veins=sin(split*465.+19.*grit+2.1*sin(37.*p.x));
  float terrace=.5+.5*cos(split*161.+6.2*grit);
  float eroded=exp(-riSq(split*6.))*reach;
  float banding=(terrace+.17*veins*fine)*eroded;
  float bed=land.h+pits.x-.006*fault-.0038*offset+.0024*crest+.0011*banding;
  bed+=(.0047*a+.0028*b+.0014*c+.00075*d)*(.32+.59*regolith+.23*land.hit.z+.32*eroded)*(1.-.56*inBasin);
  float cavity=clamp(.62*land.hit.y+.23*pits.y+.74*fault+.34*offset,0.,1.);
  float rims=clamp(land.hit.z+.34*pits.z,0.,1.);
  float high=smoothstep(-.11,.15,land.province+.17*grit+.14*land.hit.z);
  float blanket=clamp(land.hit.w*(.75+grit*.76)*2.0,0.,1.);
  vec3 basalt=mix(vec3(.014,.038,.068),vec3(.21,.29,.367),high);
  vec3 frost=mix(vec3(.374,.454,.58),vec3(.72,.79,.865),regolith);
  vec3 albedo=mix(basalt,frost,clamp(.58*regolith+.74*blanket+.48*rims,0.,1.));
  vec3 rubble=mix(vec3(.079,.142,.178),vec3(.53,.45,.32),smoothstep(-.1,.55,grit));
  albedo=mix(albedo,rubble,.21*weathering);
  float stained=eroded*smoothstep(-.24,.27,.62*land.province+.12*grit+.37*banding);
  albedo=mix(albedo,vec3(.57,.229,.063)*(.77+.37*terrace),stained*.81);
  albedo=mix(albedo,vec3(.82,.70,.50),crest*(.49+.32*grit));
  albedo*=clamp(1.+.46*grit-.46*cavity,.18,1.34);
  float proxy=clamp(.63*high+.26*blanket+.27*rims+.31*stained-.33*cavity+.11*grit,0.,1.);
  return RiCrust(bed,land.h,cavity,albedo,proxy);
}
vec3 riShade(vec3 p, vec3 n, vec3 l, vec3 v, int band, float fineQuality, float clearance) {
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  RiCrust crust=riCrust(p,fineQuality,footprint);
  float bed=crust.bed, cavity=crust.cavity;
  vec3 albedo=crust.albedo;
  // Recover world-space slopes from the tangent plane of the undeformed
  // normal. Clamp the steepest sub-pixel slopes before the grazing limit.
  vec3 dx=dFdx(n),dy=dFdy(n);
  vec3 x=cross(dy,n),y=cross(n,dx);
  float det=dot(x,dx);
  vec3 pu=dFdx(p),pv=dFdy(p);
  float du=dFdx(bed),dv=dFdy(bed);
  // Derivatives alone repeat a slope over a fragment quad. Near the limb
  // this creates two-pixel blocks, particularly on moving scarps.
  float sharp=fineQuality*(1.-smoothstep(.009,.021,footprint))*smoothstep(-.03,.12,dot(n,l));
  sharp*=1.-smoothstep(.52,.77,dot(n,l));
  if(sharp>0.){
    float hu=riCrust(normalize(p+pu),fineQuality,footprint).bed;
    float hv=riCrust(normalize(p+pv),fineQuality,footprint).bed;
    du=mix(du,hu-bed,sharp);
    dv=mix(dv,hv-bed,sharp);
  }
  vec3 slope=(du*x+dv*y)*sign(det)/max(abs(det),1.e-10);
  slope/=sqrt(1.+.50*dot(slope,slope));
  vec3 shadeN=normalize(n-slope);
  float mu=dot(n,l),eye=clamp(dot(n,v),0.,1.);
  // Geometric day/penumbra, rough lunar scattering and faint directional
  // blue fill (art-directed planetshine, not a second glowing shell).
  float incidence=max(dot(shadeN,l),0.);
  float visibility=max(dot(shadeN,v),.12);
  float ambient=clamp(.90-.47*cavity,.31,1.);
  float horizon=smoothstep(-.065+.075*cavity,.20+.11*cavity,mu+.047*max(incidence,0.));
  horizon*=.10+.90*smoothstep(-.006,.007,clearance+crust.height);
  float single=incidence/(incidence+visibility);
  float direct=horizon*(.92*single+.76*incidence);
  float back=clamp(-dot(n,l)*.71+.25,0.,1.);
  float earthshine=(.004+.025*back)*ambient;
  if(band==1) {
    albedo=vec3(.37,.43,.47)*(.73+.35*smoothstep(-.045,.040,bed));
    direct=horizon*(.27*single+1.26*incidence);
  } else if(band==2) {
    float proxy=crust.proxy;
    albedo=mix(vec3(.032,.06,.143),vec3(.022,.374,.404),smoothstep(.08,.49,proxy));
    albedo=mix(albedo,vec3(.885,.355,.103),smoothstep(.47,.92,proxy));
  }
  vec3 fill=earthshine*vec3(.32,.57,1.)*(1.+.9*pow(1.-eye,3.));
  vec3 lit=albedo*(direct*vec3(1.,.933,.858)+fill);
  return lit/(1.+.30*lit);
}
`;
