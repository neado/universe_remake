export const ID='imp-icegiant',SYSTEM='imperial-core';
export const META=Object.freeze({id:'body:imp-icegiant',bodyId:ID,name:'外缘蔚蓝冰巨星',subtitle:'暗涡与高云 · 同一视角换波段',dur:19,fovRange:[36,49],isBodyShowcase:true});
export const SOURCES=Object.freeze([
 ['NASA/JPL · 旅行者 2 号拍到暗斑旁的高云','https://www.jpl.nasa.gov/images/pia02222-neptune-clouds-on-the-dark-spot/'],
 ['NASA · Webb/NIRCam：海王星的高云与暗盘','https://science.nasa.gov/missions/webb/new-webb-image-captures-clearest-view-of-neptunes-rings-in-decades/'],
 ['ESO/VLT · 也有较深层的亮云','https://www.eso.org/public/news/eso2314/'],
 ['NASA/JPL · 旅行者 2 号观测到的暗环','https://www.jpl.nasa.gov/images/pia01997-rings-of-neptune/'],
]);
export const BOUNDARY='外缘蔚蓝是虚构冰巨星。旅行者 2 号拍到海王星暗涡旁的高云；Webb 近红外中，吸收会压暗盘面，高云仍较亮。VLT 光谱也找到较深的亮云，不能只凭白色推断高度。这里的两档是无波长标定的示意，不是光谱测量；云高、色彩、材质、暗涡和环弧均为创作。';
export const BANDS=Object.freeze({
 visible:{label:'反射光示意',lower:1.0,upper:1.0,detail:'能同时看见下层暗涡、蓝色云面和高层白羽。'},
 absorption:{label:'较强吸收示意',lower:.17,upper:.89,detail:'同一机位：压暗下方的蓝色云面，云顶白羽仍清楚。这不是实测波段或云高。'},
});
export const VIEWS=Object.freeze({wide:[.22,'环与风暴'],storm:[.48,'贴近暗涡'],limb:[.70,'晨昏侧翼'],polar:[.86,'高纬看环']});
export function exact(system,spec){return system===SYSTEM&&spec?.id===ID&&spec.planetType==='iceGiant'&&spec.ring===true&&!spec.parentId&&!spec.procedural;}
export function basis(THREE,toStar){
 const x=toStar.clone().normalize();if(x.lengthSq()<.00001)x.set(1,0,0);
 const up=Math.abs(x.y)>.98?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
 const y=up.addScaledVector(x,-up.dot(x)).normalize();
 const z=new THREE.Vector3().crossVectors(x,y).normalize();
 return {x,y,z};
}
const keys=[
 [0,2.42,.87,8.0, .00,.05,0, 43],
 [.22,1.76,.55,3.54, .01,.05,0, 42],
 [.48,1.16,.52,1.86, .29,.24,.54, 36],
 [.70,-.69,.62,2.66, .01,.04,0, 47],
 [.86,1.29,2.76,2.62, 0,.02,0, 44],
 [1,2.93,1.50,4.26, 0,.02,0, 45],
];
export function track(u){
 const t=Math.max(0,Math.min(1,Number.isFinite(u)?u:0));
 const i=keys.findIndex(k=>k[0]>=t);if(i<=0)return keys[0].slice(1);
 const a=keys[i-1],b=keys[i];const f=(t-a[0])/(b[0]-a[0]),v=f*f*(3.-2.*f);
 return a.slice(1).map((q,j)=>q+(b[j+1]-q)*v);
}
export function pose(THREE,center,toStar,r,u,aspect=1.5){
 const {x,y,z}=basis(THREE,toStar);
 let [ex,ey,ez,lx,ly,lz,fov]=track(u);
 if(aspect<.95){const f=1.+(.95-Math.max(.36,aspect))*.80;ex*=f;ey*=f;ez*=f;fov+=7*(f-1);}
 const at=(a,b,c)=>center.clone().addScaledVector(x,r*a).addScaledVector(y,r*b).addScaledVector(z,r*c);
 const camWorld=at(ex,ey,ez),lookWorld=at(lx,ly,lz);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),camUpWorld=y;
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5).addScaledVector(y,-2.7);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,bank:0,fov,thrustBoost:.18};
}
