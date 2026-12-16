export const ID='car-gas',SYSTEM='carina-pillars',ROUTE='deep-approach:car-gas';
export const BOUNDARY='这颗船底座巨星及其云层、环纹和光深都是虚构建模，不是对船底座星域的观测。亮度变化不能鉴定冰的纯度或粒径。';
export const SOURCES=Object.freeze([
 ['NASA / Cassini · 透光环面与较暗的密带（PIA07559）','https://science.nasa.gov/photojournal/luminescent-rings/'],
 ['NASA / Cassini · 穿越环面看向光、背光两侧（PIA21886）','https://science.nasa.gov/resource/cassinis-inside-out-rings-movie/'],
 ['NASA / Cassini · 识别真空隙与遮光环带（PIA08250）','https://science.nasa.gov/resource/seeing-the-difference/'],
]);
export const TAG='虚构 · 同一组环粒 · 向光反射与背光透射';
export const META=Object.freeze({id:'body:car-gas',bodyId:ID,name:'船底座带环气态巨星',subtitle:'穿越环面 · 同一组环粒的亮暗会倒转',dur:24,fovRange:[42,59],isBodyShowcase:true});
export const exact=(system,w)=>system===SYSTEM&&w?.id===ID&&w.planetType==='gas'&&w.ring===true&&!w.parentId&&!w.procedural&&!w.isStarAnchor&&(w.route==null||w.route===ROUTE);
export const INNER=1.32,OUTER=2.42,OBLATE=.923;
export const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const smooth=(a,b,x)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v);};
export const MODES=Object.freeze({
 native:[0,'随船光照','实际星向随飞行几何变化；密带和薄幕并非实测。'],
 reflection:[1,'向光面 · 反射','同机位模型灯置于视线同侧。稠密珠带比薄幕反射更亮。'],
 transmission:[2,'背光面 · 透射','同机位模型灯移到环面另一侧；密带遮住光，薄幕仍散透过来的光。'],
 depth:[3,'垂直光深示意','不是显色照片。暖白为模型高光深，青灰为低光深；空隙继续露出背景。']
});
export const VIEWS=Object.freeze({
 wide:[.19,'环盘全景'],detail:[.38,'穿过云缘'],side:[.53,'端面斜掠'],
 edge:[.64,'近环面'],under:[.78,'透过环底'],polar:[.92,'背面远景'],
});
// r is normalized annulus radius, independent of lighting method.
export function depthAt(r){
 const gate=(a,b,f=.025)=>smooth(a-f,a+f,r)*(1-smooth(b-f,b+f,r));
 const inner=gate(.07,.263,.037)*(.22+.049*Math.sin(r*155)+.039*Math.sin(r*50));
 const core=gate(.284,.552,.010)*(2.43+.37*Math.cos(r*72)+.24*Math.sin(r*171)+.18*Math.cos(r*303));
 const braid=gate(.60,.885,.016)*(.47+.22*Math.sin(r*88)+.084*Math.cos(r*218));
 const veil=gate(.888,.968,.026)*(.15+.055*Math.sin(r*175));
 const groove=(1-.91*(1-smooth(.004,.011,Math.abs(r-.438))))*(1-.95*(1-smooth(.006,.011,Math.abs(r-.749))));
 return Math.max(0,(inner+core+braid+veil)*groove);
}
export function singleScatter(tau,muView=.5,muLight=.5){
 if(!Number.isFinite(tau)||tau<=0)return {reflection:0,transmission:0};
 const a=1/clamp(muLight,.065,1),b=1/clamp(muView,.065,1),q=Math.abs(a-b);
 return {reflection:-Math.expm1(-(a+b)*tau)/(a+b)*b,
  transmission:Math.exp(-Math.min(a,b)*tau)*(q<1e-6?tau:-Math.expm1(-q*tau)/q)*b};
}
const TRACK=[
 [0,8.40,-.88,.39,47,.02,.19],
 [.19,4.62,-.15,.52,49,.02,-.32],
 [.38,2.47,.32,.39,51,.13,-.41],
 [.53,3.15,1.37,.34,49,.05,-.27],
 [.64,3.48,1.19,.075,45,.09,-.20],
 [.78,4.33,.73,-.45,49,.00,.28],
 [.92,4.79,-.60,-.69,49,.03,.35],
 [1,6.12,-1.06,-.37,53,.00,.25],
];
export function pose(T,center,toStar,spec,u,aspect=1.6){
 const N=new T.Vector3(0,0,1).applyEuler(new T.Euler(...spec.ringTilt)).normalize();
 const D=toStar.clone().addScaledVector(N,-toStar.dot(N));
 if(D.lengthSq()<1e-8)D.set(Math.abs(N.x)<.8?1:0,Math.abs(N.x)<.8?0:1,0).addScaledVector(N,-(Math.abs(N.x)<.8?N.x:N.y));
 D.normalize();
 const A=new T.Vector3().crossVectors(N,D);
 const t=clamp(Number(u)||0),i=Math.max(1,TRACK.findIndex(row=>row[0]>=t));
 const p=TRACK[i-1],q=TRACK[i],f=smooth(p[0],q[0],t);
 let [range,az,el,fov,offset,roll]=p.slice(1).map((v,k)=>v+(q[k+1]-v)*f);
 const narrow=1-clamp((aspect-.45)/.88);
 range+=narrow*(.84+.39*smooth(2.35,4.62,range));fov+=narrow*19;
 const eye=D.multiplyScalar(Math.cos(az)*Math.cos(el)).addScaledVector(A,Math.sin(az)*Math.cos(el)).addScaledVector(N,Math.sin(el));
 const camWorld=center.clone().addScaledVector(eye,range*spec.radius);
 const lookWorld=center.clone().addScaledVector(N,offset*spec.radius);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const camUpWorld=N.clone().addScaledVector(fwdWorld,-N.dot(fwdWorld)).normalize().applyAxisAngle(fwdWorld,roll);
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5.3).addScaledVector(camUpWorld,-3.55);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,fov,bank:roll*.4,thrustBoost:.30};
}
