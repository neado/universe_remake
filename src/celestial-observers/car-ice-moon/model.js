export const ID='car-ice-moon', PARENT='car-gas', SYSTEM='carina-pillars', SIGNATURE='carina-wedge';
export const TAG='虚构冰卫星 · 楔带与旧冰纹';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'冰裂纹伴生卫星 · 楔带巡礼',
 subtitle:'近看暗色楔带 · 合拢几何模型 · 对接两侧旧冰纹',dur:22,fovRange:[51,77],isBodyShowcase:true});
export const SOURCE=Object.freeze([
 ['NASA/JPL · Galileo 木卫二楔带近照','https://science.nasa.gov/photojournal/pj-europa-wedge-region/'],
 ['USGS · Galileo 成像团队的板块分离研究','https://pubs.usgs.gov/publication/70020722'],
]);
export const BOUNDARY='这颗船底座冰卫星是虚构天然天体。Galileo 实拍的是木卫二；楔带、位移、尺度和颜色是几何模型。合拢只检验本模型的旧冰纹能否对接；不能由暗带判断成分、地下海洋、喷流、形成速度或真实板块活动。';
export const LEVELS=Object.freeze({open:[1,'展开'],half:[.46,'半合'],join:[0,'合拢']});
export const VIEWS=Object.freeze({wide:[.41,'冰月全景'],near:[.58,'楔带近察'],side:[.74,'错纹斜视'],tip:[.88,'收尖月缘'],context:[.235,'母星环弧']});
export function exact(sys,s){
 return sys===SYSTEM&&s?.id===ID&&s.parentId===PARENT&&s.planetType==='ice'&&s.terrainSignature===SIGNATURE
  &&!s.procedural&&!s.isComet&&!s.isStar&&!s.isStarAnchor&&!s.isStation;
}
const unit=x=>Math.max(0,Math.min(1,x));
const soft=(a,b,x)=>{const v=unit((x-a)/(b-a));return v*v*(3-2*v);};
export function seam(y){return -.065+.18*y+.091*Math.sin(3.7*y+.51)+.019*Math.sin(11*y-1.18)+.0055*Math.sin(37*y+.39);}
export function wedgeSpan(y,z){return soft(-.88,-.67,y)*(1-soft(.48,.83,y))*soft(.19,.58,z);}
export function halfWidth(y,z,gap){
 return unit(gap)*wedgeSpan(y,z)*(.118+.053*Math.cos(3.7*y+.79)+.026*Math.sin(7*y+.1))*(1+.090*Math.sin(24*y+.4)+.049*Math.cos(71*y+.6));
}
export function restoredX(x,y,z,gap){
 const d=x-seam(y), w=halfWidth(y,z,gap);
 const local=Math.sign(d)*Math.min(Math.abs(d),w)* (1-soft(.36,.72,Math.abs(d)));
 return x-local;
}
export function widthReading(gap){return (200*halfWidth(-.18,.94,gap)).toFixed(1);}

export function wedgeBasis(T,light){
 const z=light.clone().normalize();if(z.lengthSq()<1e-7)z.set(1,0,0);
 const x=new T.Vector3(0,1,0).cross(z).normalize();if(x.lengthSq()<1e-7)x.set(1,0,0);
 z.addScaledVector(x,.69).add(new T.Vector3(0,.105,0)).normalize();
 x.set(0,1,0).cross(z).normalize(); if(x.lengthSq()<1e-7)x.set(1,0,0);
 return {x,y:new T.Vector3().crossVectors(z,x).normalize(),z};
}
const KEYS=Object.freeze([
 [0,      -4.15, 1.60,5.05, .1,.0,.0,51],
 [.235,   -1.9, .72,3.15, .14,.05,0,76],
 [.41,     1.26, .30,2.38, -.03,.045,.0,57],
 [.58,     .89, .16,1.98, -.09,-.095,.16,58],
 [.74,     1.26, .57,2.,  -.10,-.07,.27,65],
 [.88,     .45,1.39,1.95, -.18,.365,.22,64],
 [1,      -1.83,.66,3.26, -.12,.14,.18,67],
]);
const interp=(a,b,t)=>a+(b-a)*t;
function track(u){
 const t=unit(Number(u)||0), i=KEYS.findIndex(k=>k[0]>=t);
 if(i<=0)return KEYS[0].slice(1);
 const p=KEYS[i-1],q=KEYS[i],k=soft(p[0],q[0],t);
 return p.slice(1).map((v,j)=>interp(v,q[j+1],k));
}
export function wedgePose(T,c,light,toMother,r,u,aspect=1.6){
 r=Number.isFinite(r)&&r>0?r:4.8;
 const {x:side,y:up,z:forward}=wedgeBasis(T,light);
 let [x,y,z,a,b,d,fov]=track(u);
 const context=1-soft(0,.085,Math.abs(u-.235));
 const narrow=1-soft(.51,1.15,aspect);
 if(toMother?.lengthSq()>1e-8&&context>0){
  const away=toMother.clone().normalize().negate(), along=up.clone().cross(away).normalize();
  const sign=along.dot(light)<0?-1:1;
  const off=away.clone().multiplyScalar(2.18+.22*narrow)
   .addScaledVector(along,sign*(1.95-1.25*narrow)).addScaledVector(up,.53+1.3*narrow);
  x=interp(x,off.dot(side),context);y=interp(y,off.dot(up),context);z=interp(z,off.dot(forward),context);
  const toward=toMother.clone().normalize(), t=off.clone().normalize();
  toward.addScaledVector(t,-toward.dot(t));
  if(toward.lengthSq()>1e-7)toward.normalize().multiplyScalar(.44);
  a=interp(a,toward.dot(side),context);b=interp(b,toward.dot(up),context);d=interp(d,toward.dot(forward),context);
 }
 if(narrow>.001){
  const scale=1+(1-context)*narrow*.24;x*=scale;y*=scale;z*=scale;fov=Math.min(89,fov+narrow*22);
 }
 const dist=Math.hypot(x,y,z);
 if(dist<1.93){
  if(dist<1e-6){z=2;x=0;y=.17;}else{x*=1.93/dist;y*=1.93/dist;z*=1.93/dist;}
 }
 const at=(x,y,z)=>c.clone().addScaledVector(side,r*x).addScaledVector(up,r*y).addScaledVector(forward,r*z);
 const camWorld=at(x,y,z), lookWorld=at(a,b,d), camUpWorld=new T.Vector3(0,1,0);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,r*.37).addScaledVector(camUpWorld,-r*.31);
 return {camWorld,lookWorld,camUpWorld,fwdWorld,shipWorld,fov,bank:0,thrustBoost:.17};
}
