import * as THREE from 'three';
import {advance,FIXTURES} from './journey.mjs';
import { CITY_TRANSIT_FINISH as rail } from './city-crystal-materials.mjs';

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
function geometry(p,ix) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(ix);g.computeVertexNormals();return g;
}
function petal(w,l,back,h,thickness=.051,rings=24){
  const p=[],ix=[];
  for(let i=0;i<rings;i++){
    const t=i/rings*Math.PI*2,s=Math.sin(t),c=Math.cos(t);
    const x=s*w*(.88+.12*c),z=c*l+(1-c)*back*.5;
    p.push(x,h,z,x,h-thickness,z);
  }
  const center=p.length/3;p.push(0,h,0,0,h-thickness,0);
  for(let i=0;i<rings;i++){
    const a=i*2,b=(a+2)%(rings*2);
    ix.push(center,a,b,center+1,b+1,a+1,a,a+1,b,a+1,b+1,b);
  }
  return geometry(p,ix);
}
// The pressure-free conformal material is paired with the avatar's mounted
// hand pose. This waypoint is board-local, not screen-space decoration.
export const CITY_GLIDE_GRIP=Object.freeze({x:.176,y:1.073,z:.235,radius:.021});
// The open side below the deck is structural. Two narrow curved ends tie a
// pressed pearl deck to an induction keel; no dark opaque motor enclosure.
function keelSection(){
  const p=[],ix=[],rows=28;
  for(let i=0;i<=rows;i++){
    const t=i/rows,phase=Math.PI*t, end=Math.abs(1-2*t)**2.7;
    const z=-.385+.776*t, w=.024+.190*Math.sin(phase)**.65;
    const y=.068+.083*end;
    p.push(-w,y,z,0,y-.020,z,w,y,z,-w*.88,y-.022,z,0,y-.032,z,w*.88,y-.022,z);
    if(i===rows)continue;
    const a=i*6,b=a+6;
    for(const [j,k] of [[0,1],[1,2],[5,4],[4,3],[3,0],[2,5]])ix.push(a+j,b+j,a+k,a+k,b+j,b+k);
  }
  for(const a of [0,rows*6])ix.push(a,a+3,a+4,a,a+4,a+1,a+1,a+4,a+5,a+1,a+5,a+2);
  return geometry(p,ix);
}
function projectedGrip(coords,outer){
  const path=new THREE.CatmullRomCurve3(coords),p=[],ix=[],num=18;
  for(let i=0;i<=num;i++){
    const u=i/num,v=path.getPoint(u);
    const tangent=path.getTangent(u);
    // The stabilizer reads as a shaped plane, not a solid tube. Shape is
    // wider by the foot and narrows to a softly folded edge at hand height.
    const facing=new THREE.Vector3(.13,0,1);
    const cross=new THREE.Vector3().crossVectors(tangent,facing).normalize();
    const halfWidth=outer?(.013+.021*(1-u)**2)*Math.min(1,.24+9*u):.0043+.005*(1-u);
    const a=v.clone().addScaledVector(cross,-halfWidth),b=v.clone().addScaledVector(cross,halfWidth);
    p.push(...a.toArray(),...b.toArray());
    if(i<num){const q=i*2;ix.push(q,q+2,q+1,q+1,q+2,q+3);}
  }
  return geometry(p,ix);
}
export function buildCityGlide(){
  const root=new THREE.Group();root.name='Tide / fold standing hover';
  const pale=make(rail.pearl,{metalness:.16,roughness:.34}),
    paleEdge=make(rail.silver,{metalness:.20,roughness:.43}), cut=make(rail.azure,{metalness:.19,roughness:.49}),
    rest=make(rail.smoke,{roughness:.94}), trace=new THREE.MeshBasicMaterial({color:rail.signal}),
    field=new THREE.MeshBasicMaterial({color:rail.signal,transparent:true,opacity:.29,depthWrite:false,side:THREE.DoubleSide});
  const fieldEdge=new THREE.MeshBasicMaterial({color:rail.softSignal,transparent:true,opacity:.47,depthWrite:false,side:THREE.DoubleSide});
  const skimMat=new THREE.MeshBasicMaterial({color:rail.signal,transparent:true,opacity:.21,depthWrite:false,side:THREE.DoubleSide});
  const msh=(name,geom,mat,x=0,y=0,z=0,parent=root)=>{
    const m=new THREE.Mesh(geom,mat);m.name=name;m.position.set(x,y,z);parent.add(m);return m;
  };
  msh('One continuous pearl platform',petal(.263,.411,-.018,CITY_GLIDE.lift-.009,.030),pale);
  msh('Narrow inset assembly seam',petal(.249,.375,-.018,.151,.024),cut);
  msh('Open arched ceramic induction keel',keelSection(),paleEdge);
  for(const x of [-.102,.102]){
    msh('Paired recessed standing pad',petal(.094,.185,0,CITY_GLIDE.lift+.004),rest,x,0,.01);
  }
  const energy=new THREE.Group();energy.name='Mounted conformal grip with no solid stem';root.add(energy);
  const grip=CITY_GLIDE_GRIP;
  const curve=[new THREE.Vector3(.190,.176,.262),new THREE.Vector3(.296,.327,.246),new THREE.Vector3(.302,.588,.211),
    new THREE.Vector3(.251,.84,.205),new THREE.Vector3(grip.x,grip.y,grip.z)];
  const openSide=[new THREE.Vector3(-.205,.172,-.117),new THREE.Vector3(-.291,.331,-.122),
    new THREE.Vector3(-.307,.446,-.111)];
  msh('Conformal handhold shaped veil',projectedGrip(curve,true),field,0,0,0,energy);
  const bright=msh('Grip contour inside the field',projectedGrip(curve,false),fieldEdge,0,0,.0015,energy);
  bright.renderOrder=2;
  const brace=msh('Short return field beside the free hand',projectedGrip(openSide,true),field,0,0,0,energy);
  brace.renderOrder=1;
  const button=msh('Floating guidance energy surface',petal(.109,.039,0,0,.005,12),trace,0,.251,.276,energy);
  button.rotation.x=-.11;
  const arc=(sign)=>new THREE.CatmullRomCurve3(Array.from({length:9},(_,i)=>{
    const t=i/8;
    return new THREE.Vector3(sign*(.099+.103*Math.sin(Math.PI*t)),.041+.011*Math.sin(Math.PI*t),.286-.59*t);
  }));
  for(const sign of [-1,1])msh('Short civilian conformal lift edge',new THREE.TubeGeometry(arc(sign),10,.0055,4,false),skimMat);
  function update(g,yaw=g.yaw){
    root.position.x=g.x;root.position.z=g.z;
    root.rotation.y=g.riding?yaw:g.yaw;
    energy.visible=g.riding;
    // Keep the surface a steady height so the user's feet have a real frame.
    skimMat.opacity=g.riding?.23:.12;
  }
  update(createCityGlide());
  return {root,update};
}
