import * as THREE from 'three';
import {advance,FIXTURES,LAYOUT} from './journey.mjs';

// Optional local transport, not the arena collider or progress authority.
// The swept disc contains the complete standing board at any facing.
export const CITY_GLIDE=Object.freeze({x:-1.64,z:4.76,lift:.186,pickup:.61,
  minX:-2.14,maxX:1.93,minZ:1.28,maxZ:9.62,radius:.463,pace:1.19});
const {radius}=CITY_GLIDE;
const guards=[FIXTURES.counter,...FIXTURES.seats,...FIXTURES.supports.flatMap(p=>[
  p.pedestal,{x:p.x,z:p.z,w:Math.abs(Math.cos(p.lean))*p.w+Math.abs(Math.sin(p.lean))*p.height+.028,d:p.d+.028},
])];
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
export function glideClear(x,z) {
  return Number.isFinite(x)&&Number.isFinite(z)&&x>=CITY_GLIDE.minX&&x<=CITY_GLIDE.maxX&&
    z>=CITY_GLIDE.minZ&&z<=CITY_GLIDE.maxZ&&guards.every(g=>{
      const dx=Math.max(0,Math.abs(g.x-x)-g.w/2),dz=Math.max(0,Math.abs(g.z-z)-g.d/2);
      return dx*dx+dz*dz>=radius*radius;
    });
}
export function createCityGlide() {return {riding:false,x:CITY_GLIDE.x,z:CITY_GLIDE.z,yaw:0,blocked:false};}
export function cityGlideOffer(g,s){
  if(g.riding)return '下机 · F';
  if(s.passed&&s.door==='open'&&glideClear(s.x,s.z)&&Math.hypot(g.x-s.x,g.z-s.z)<=CITY_GLIDE.pickup)
    return '踏上悬行台 · F';
  return '';
}
export function toggleCityGlide(g,s,yaw=0){
  if(!cityGlideOffer(g,s))return false;
  g.riding=!g.riding;
  g.blocked=false;
  // Never relocate the person. Boarding aligns the borrowed pad underfoot.
  g.x=s.x;g.z=s.z;g.yaw=Number.isFinite(yaw)?yaw:g.yaw;
  return true;
}
export function moveWithCityGlide(g, state, input, seconds) {
  if(!g.riding)return advance(state,input,seconds);
  const dt=clamp(Number.isFinite(seconds)?seconds:0,0,.05);
  const dx=Number.isFinite(input.x)?input.x:0,dz=Number.isFinite(input.z)?input.z:0;
  let next=state;
  if(dt>0){
    for(let i=0;i<2;i++){
      const attempt=advance(next,{x:dx,z:dz},dt*.5*CITY_GLIDE.pace);
      if(glideClear(attempt.x,attempt.z)){next=attempt;continue;}
      // The larger board cannot use a pedestrian's tight gap.
      const slide=advance(next,Math.abs(dx)>Math.abs(dz)?{x:0,z:dz}:{x:dx,z:0},dt*.5*CITY_GLIDE.pace);
      if(glideClear(slide.x,slide.z))next=slide;
    }
  }
  g.blocked=Math.hypot(dx,dz)>.02&&Math.hypot(next.x-state.x,next.z-state.z)<.001;
  g.x=next.x;g.z=next.z;
  return next;
}
const make=(color,props={})=>new THREE.MeshStandardMaterial({color,roughness:.62,...props});
function petal(w,l,back,h){
  const g=new THREE.BufferGeometry(),p=[],ix=[],rings=24;
  for(let i=0;i<rings;i++){
    const t=i/rings*Math.PI*2,s=Math.sin(t),c=Math.cos(t);
    const x=s*w*(.88+.12*c),z=c*l+(1-c)*back*.5;
    p.push(x,h,z,x,h-.051,z);
  }
  const center=p.length/3;p.push(0,h,0,0,h-.051,0);
  for(let i=0;i<rings;i++){
    const a=i*2,b=(a+2)%(rings*2);
    ix.push(center,a,b,center+1,b+1,a+1,a,a+1,b,a+1,b+1,b);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
  return g;
}
export function buildCityGlide(){
  const root=new THREE.Group();root.name='Tide / fold standing hover';
  const pale=make('#d6dccc',{metalness:.22}), cut=make('#3f5f65',{metalness:.15}),
      rest=make('#20383c'), trace=new THREE.MeshBasicMaterial({color:'#99dad0'});
  const field=new THREE.MeshBasicMaterial({color:'#96d3ca',transparent:true,opacity:.23,depthWrite:false});
  const msh=(name,geom,mat,x=0,y=0,z=0)=>{
    const m=new THREE.Mesh(geom,mat);m.name=name;m.position.set(x,y,z);root.add(m);return m;
  };
  msh('Pearlescent arched deck',petal(.252,.386,-.022,CITY_GLIDE.lift-.009),pale);
  msh('Continuous dark induction edge',petal(.247,.366,-.028,.131),cut,0,-.010,0);
  for(const x of [-.102,.102]){
    msh('Paired recessed standing pad',petal(.094,.185,0,CITY_GLIDE.lift+.004),rest,x,.0,.01);
  }
  const spine=new THREE.CatmullRomCurve3([new THREE.Vector3(0,.164,.325),new THREE.Vector3(0,.34,.31),
    new THREE.Vector3(0,.60,.286),new THREE.Vector3(0,.85,.244),new THREE.Vector3(0,.923,.155)]);
  msh('One-piece pulled control bow',new THREE.TubeGeometry(spine,14,.026,7,false),pale);
  const button=msh('Floating guidance energy surface',petal(.156,.071,0,0),trace,0,.94,.142);
  button.rotation.x=-.28;
  const arc=(sign)=>new THREE.CatmullRomCurve3(Array.from({length:9},(_,i)=>{
    const t=i/8;
    return new THREE.Vector3(sign*(.103+.103*Math.sin(Math.PI*t)),.074+.021*Math.sin(Math.PI*t),.30-.62*t);
  }));
  for(const sign of [-1,1])msh('Short civilian conformal lift edge',new THREE.TubeGeometry(arc(sign),12,.007,5,false),field);
  function update(g,yaw=g.yaw){
    root.position.x=g.x;root.position.z=g.z;
    root.rotation.y=g.riding?yaw:g.yaw;
    // Keep the surface a steady height so the user's feet have a real frame.
    field.opacity=g.riding?.36:.18;
  }
  return {root,update};
}
