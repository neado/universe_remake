export const ID='car-desert-far', SYSTEM='carina-pillars';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'赤铁荒漠行星',subtitle:'辨认盆地的阶状内壁与分叉扇缘',dur:20,fovRange:[39,51],isBodyShowcase:true});
export const GUIDE_KIND='虚构 · 赤铁荒漠行星';
export const GUIDE_PHENOMENON='深空飞越 · 盆地与分叉扇缘';
export const SOURCES=Object.freeze([
 ['NASA / HiRISE · 火星 Eberswalde 分汊地貌','https://science.nasa.gov/resource/delta-structure-in-eberswalde-crater/'],
 ['NASA / HiRISE · 成因仍有不同解释的反转扇面','https://science.nasa.gov/photojournal/a-fan-with-inverted-channels/'],
]);
export const BOUNDARY='赤铁荒漠行星是虚构自然行星。HiRISE 拍到的是火星 Eberswalde 的分汊地形与别处的反转扇面。这里仅比较假设形状、照明与材料，不是实测、沉积史、水或矿物证据，也不是着陆。';
export const VIEWS=Object.freeze({wide:[.229,'盆地全盘'],rim:[.419,'侧看阶壁'],fan:[.637,'定点看扇'],scar:[.851,'外环旧岩']});
export const MODES=Object.freeze({
 natural:['自然态','第一眼看阶状内壁和分叉扇缘。色差不等于成分。'],
 low:['固定低角光','固定相机、材质和几何，改为低角度侧光，追踪凹沟的暗边。'],
 inverted:['反凸对照','同一组分叉、同一机位、同一低角度光；只令原来的沟变成凸脊。不是还原侵蚀史。'],
 pigment:['无影材质','移去阴影，该亮的底色仍亮。不是反照率实测或矿物鉴定。'],
});
export function exact(sys,s){return sys===SYSTEM&&s?.id===ID&&s.planetType==='desert'&&!s.parentId&&!s.procedural&&!s.isComet;}
export function optics(k){
 if(!Object.hasOwn(MODES,k))return null;
 return {ray:k==='low'||k==='inverted',amplitude:k==='inverted'?.019:-.015,flat:k==='pigment'};
}
export function basis(T,toStar){
 const s=toStar.clone().normalize(),up=new T.Vector3(0,1,0);
 if(s.lengthSq()<1e-9)s.set(1,0,0);
 const y0=up.clone().cross(s);
 if(y0.lengthSq()<1e-9)y0.set(0,0,1);
 const z=s.clone().multiplyScalar(.82).addScaledVector(y0.normalize(),.57).addScaledVector(up,.08).normalize();
 const x=up.clone().cross(z).normalize(),y=z.clone().cross(x).normalize();
 return {x,y,z};
}
const KEYS=Object.freeze([
 [0,-25,25,104,     0,0,0,    47],
 [.229,-5,2,47,    -.2,-.4,0, 45],
 [.419,-17,4,22,   -3.8,1,8,  42],
 [.637,-3.25,1.9,24.5, -.6,0,7,43],
 [.732,13,12,28,        0,2,9, 45],
 [.851,19,23,24,       1.4,4,5, 45],
 [1,2,21,57,         .1,1,0, 49],
]);
export function track(raw){
 const u=Math.max(0,Math.min(1,Number.isFinite(raw)?raw:0));
 const i=KEYS.findIndex(k=>k[0]>=u);
 if(i===0)return KEYS[0].slice(1);
 const a=KEYS[i-1],b=KEYS[i],z=(u-a[0])/(b[0]-a[0]),e=z*z*(3-2*z);
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*e);
}
export function pose(T,c,toStar,u,aspect=1.6){
 const {x,y,z}=basis(T,toStar);
 const [ex,ey,far,ax,ay,az,fov]=track(u), narrow=Math.min(1,Math.max(.42,aspect));
 const at=(j,k,l)=>c.clone().addScaledVector(x,j).addScaledVector(y,k).addScaledVector(z,l);
 const eye=at(ex,ey,far*(1+.45*(1-narrow))),look=at(ax,ay,az),fwd=look.clone().sub(eye).normalize();
 return {camWorld:eye,lookWorld:look,camUpWorld:y,shipWorld:eye.clone().addScaledVector(fwd,4.1).addScaledVector(y,-2.4),fwdWorld:fwd,bank:0,fov:fov+18*(1-narrow),thrustBoost:.2};
}
