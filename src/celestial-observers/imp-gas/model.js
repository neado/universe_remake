export const ID='imp-gas', SYSTEM='imperial-core', ROUTE='deep-approach:imp-gas';
export const BOUNDARY='奥林匹斯是虚构的带环气态巨行星，不是木星或土星。云带、涡旋、相位与角位移都是模型，不是对这颗天体的观测或风速测量。';
export const SOURCES=Object.freeze([
 ['NASA · JunoCam 实际追踪木星云团','https://science.nasa.gov/photojournal/tracking-clouds-on-jupiter/'],
 ['NASA · 卡西尼看见木星急流里的 V 形纹理传播','https://science.nasa.gov/svs/jupiters-jet-streams/'],
 ['NASA · 哈勃实拍条带与椭圆风暴','https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/'],
]);
export const META=Object.freeze({id:'body:imp-gas',bodyId:ID,name:'奥林匹斯带环巨星',subtitle:'并排急流 · 同一经线看云团分开',dur:22,fovRange:[43,62],isBodyShowcase:true});
export const exact=(system,w)=>system===SYSTEM&&w?.id===ID&&w.planetType==='gas'&&w.ring===true&&!w.parentId&&!w.procedural&&!w.isStarAnchor&&[w.route].every(x=>x==null||x===ROUTE);
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const zone=(x,b,s)=>Math.exp(-Math.pow((x-b)/s,2));
export const OBLATE=.930, REFERENCE=1.465, LAT_A=.265, LAT_B=-.062;
export const DEFAULT=Object.freeze({phase:0,reference:'shear',guides:false});
export function normalize(s){
 return {phase:clamp(Number.isFinite(s?.phase)?s.phase:0,-1,1),reference:s?.reference==='solid'?'solid':'shear',guides:s?.guides===true};
}
export function jetRate(lat){
 return .435*zone(lat,LAT_A,.138)-.399*zone(lat,LAT_B,.123)+.275*zone(lat,-.39,.20)-.210*zone(lat,.62,.17)-.088*zone(lat,-.77,.20);
}
export function driftAt(lat, s){
 const n=normalize(s);
 return n.phase*(n.reference==='solid'?.135:jetRate(lat));
}
export function sampleTracers(s){
 const A=driftAt(LAT_A,s),B=driftAt(LAT_B,s),D=180/Math.PI;
 return {A:A*D,B:B*D,separation:(A-B)*D};
}
export const VIEWS=Object.freeze({wide:[.22,'全环广角'],track:[.45,'同经线追云'],limb:[.63,'晨昏线掠影'],pole:[.755,'高纬横看'],low:[.925,'环下斜看']});
const KEYS=Object.freeze([
 [0,   8.60,-.53,.36,47, -.08, .05],
 [.22, 4.50,-.26,.44,55, -.02, .18],
 [.45, 2.23,-.03,.28,54,  .09, .06],
 [.63, 2.70, .86,.36,48,  .12,-.08],
 [.755,3.75, .50,1.02,53, .00,-.11],
 [.925,3.52,-.24,-.26,53, .00,.07],
 [1,   4.55,-.61,-.32,53, -.09,.06],
]);
export function track(uRaw){
 const u=clamp(Number(uRaw)||0),i=KEYS.findIndex(k=>k[0]>=u);
 if(i<=0)return KEYS[0].slice(1);
 const a=KEYS[i-1],b=KEYS[i];
 const p=(u-a[0])/(b[0]-a[0]),v=p*p*(3-2*p);
 return a.slice(1).map((x,j)=>x+(b[j+1]-x)*v);
}
export function pose(T,center,toStar,spec,u,aspect=1.6){
 const r=spec.radius;
 const ring=Array.isArray(spec.ringTilt)?new T.Euler(...spec.ringTilt):new T.Euler(-Math.PI*.41,.14,.28,'ZXY');
 const n=new T.Vector3(0,0,1).applyEuler(ring).normalize();
 const d=toStar.clone().addScaledVector(n,-toStar.dot(n));
 if(d.lengthSq()<1e-7)d.set(1,0,0).addScaledVector(n,-n.x);
 d.normalize();
 const t=new T.Vector3().crossVectors(n,d).normalize();
 let [range,az,e,fov,y,roll]=track(u);
 const narrow=1-clamp((aspect-.44)/.84);
 fov+=narrow*25;
 const mixRange=clamp((range-2.60)/1.70);
 range+=narrow*(.62+.63*mixRange*mixRange*(3-2*mixRange));
 const eyeDir=d.clone().multiplyScalar(Math.cos(az)*Math.cos(e)).addScaledVector(t,Math.sin(az)*Math.cos(e)).addScaledVector(n,Math.sin(e));
 const camWorld=center.clone().addScaledVector(eyeDir,r*range);
 const lookWorld=center.clone().addScaledVector(n,r*y);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const camUpWorld=n.clone().addScaledVector(fwdWorld,-n.dot(fwdWorld)).normalize().applyAxisAngle(fwdWorld,roll);
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5.6).addScaledVector(camUpWorld,-3.7);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,bank:roll*.4,fov,thrustBoost:.25};
}
