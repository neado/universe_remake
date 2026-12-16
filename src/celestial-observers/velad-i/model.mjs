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
const calls=REMNANT_CENTRES.map(({axis,chord,depth})=>
  '  hit += riCrater(p,vec3('+f(axis)+'),'+f([chord,depth])+',warp);').join('\n');
export const REMNANT_GLSL=/* glsl */ `
float riSq(float x){return x*x;}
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
// Large bowls, flat overprinted floors, outer deposits. Direction-space
// masks avoid UV seams and pole singularities.
vec3 riCrater(vec3 p,vec3 c,float r,float depth,float warp) {
  float d=distance(p,c);
  if(d>r*1.85) return vec3(0.);
  float s=d/r+.085*warp;
  float floorMask=1.-smoothstep(.20,.79,s);
  float inner=-.027*depth*(1.-smoothstep(.35,.96,s));
  float wall=(.009+.017*r)*exp(-riSq((s-.97)*10.0));
  float shoulder=.0046*exp(-riSq((s-.82)*9.1));
  float rebound=step(.133,r)*.012*exp(-riSq((s-.12)*8.1));
  float ejecta=smoothstep(.98,1.09,s)*(1.-smoothstep(1.20,1.80,s));
  return vec3(inner+wall+shoulder+rebound,floorMask,ejecta*depth);
}
vec3 riShade(vec3 p, vec3 n, vec3 l, vec3 v, int band, float fineQuality) {
  float footprint=length(fwidth(p));
  float warp=riNoise(p*22.7+8.2)-.5;
  float macro=riFbm(p*3.6+vec3(7.1,0.,1.9));
  float micro=riNoise(p*54.3+vec3(2.9,19.3,53.2));
  float detail=0.;
  // One extra octave is only useful when it covers multiple screen pixels.
  if(fineQuality>.5 && footprint<.0055)
    detail=(riNoise(p*153.+12.7)-.5)*(1.-smoothstep(.0015,.0055,footprint));
  vec3 hit=vec3(0.);${calls}
  // Broken longitudinal fault with a parallel offset and oblique section.
  float z=dot(p,normalize(vec3(.84,.16,.48)))+.114*sin(p.y*7.5+1.15*p.z)+.10*(macro-.5)+.025*warp;
  float other=.080*sin(p.y*9.8+.5)+.047*cos(p.x*6.9);
  float envelope=smoothstep(-.49,.09,p.y+.44*p.z);
  float f=min(abs(z),abs(z-other)+.026*(1.-envelope));
  float canyon=exp(-riSq(f/.024))*envelope;
  float wall=exp(-riSq((f-.033)/.014))*envelope;
  float shear=sin(p.y*27.+p.z*21.+7.*macro);
  float bands=.5+.5*sin(3.6*shear+10.3*dot(p,vec3(.43,.69,-.17))+.78*warp);
  float bed=hit.x-.019*canyon+.0073*wall+.010*(macro-.5)+.00062*warp;
  vec3 dx=dFdx(n),dy=dFdy(n);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(a,dx);
  vec3 perturb=(dFdx(bed)*a+dFdy(bed)*b)*sign(det)/max(abs(det),1.e-10);
  vec3 shadeN=normalize(n-.72*perturb);
  float provinces=smoothstep(.22,.74,.87*macro+.13*micro);
  vec3 slate=mix(vec3(.040,.066,.092),vec3(.31,.37,.42),provinces);
  vec3 deposit=mix(vec3(.105,.097,.086),vec3(.40,.302,.204),provinces);
  vec3 albedo=mix(slate,deposit,wall*(.23+.44*bands));
  albedo = mix(albedo,vec3(.067,.083,.091),clamp(hit.y*.45+canyon*.47,0.,.87));
  albedo += vec3(.10,.11,.125)*(min(hit.z,.75)*(.51+.48*bands));
  albedo *= .91+.10*micro+.08*bands+.085*detail;
  float mu=dot(n,l);
  float day=smoothstep(-.031,.047,mu);
  float illumination=max(dot(shadeN,l),0.);
  float vis=max(dot(shadeN,v),.025);
  float lunar=illumination/max(illumination+vis,.02);
  float exposure=.0055+day*(.71*lunar+.43*illumination);
  if(band==1) {
    // Static visualization of modeled relief, not a laser-altimeter scan.
    albedo=vec3(.24,.30,.33)*(.64+.72*smoothstep(-.028,.014,bed));
    exposure=.014+day*(.47*lunar+.82*illumination);
  } else if(band==2) {
    float proxy=clamp(.45*provinces+.27*bands+.42*wall-.30*canyon-.23*hit.y,0.,1.);
    vec3 cold=mix(vec3(.042,.106,.177),vec3(.09,.49,.49),smoothstep(.12,.60,proxy));
    albedo=mix(cold,vec3(.64,.288,.072),smoothstep(.45,.79,proxy));
    exposure=.015+day*(.81*lunar+.47*illumination);
  }
  return albedo*exposure*vec3(1.,.965,.925);
}
`;
