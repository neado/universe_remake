import * as T from 'three';
import { LAYOUT } from './journey.mjs';
import { CITY_TRANSIT_FINISH as rail } from './city-crystal-materials.mjs';

export const CITY_EDGE=Object.freeze({
  approach:Object.freeze({x:3.32,from:-9.87,to:10.47,height:1.02}),
  outerEnd:Object.freeze({z:10.47,height:1.02}),
  ribStations:Object.freeze([.91,2.38,4.08,5.88]),
  service:Object.freeze({x:-2.75,from:8.87,to:10.20,height:1.09,readerX:-2.40,readerZ:9.42,reach:.68}),
});
const side=CITY_EDGE.service;
const eps=.004;
export function createCityEdge(){ return {released:false}; }
export function inServiceRecess(p){
  return p.x<side.x+LAYOUT.avatar && p.z>side.from-LAYOUT.avatar && p.z<side.to+LAYOUT.avatar;
}
export function edgeOffer(edge,journey,riding) {
  if(!journey.passed||journey.door!=='open'||riding||
     Math.hypot(journey.x-side.readerX,journey.z-side.readerZ)>side.reach) return null;
  if(edge.released && inServiceRecess(journey))return {enabled:false,label:'先离开凹位再恢复能量闸'};
  return {enabled:true,label:edge.released?'恢复检修凹位的能量闸':'释放检修凹位的能量闸'};
}
export function useCityEdge(edge,journey,riding) {
  if(!edgeOffer(edge,journey,riding)?.enabled)return false;
  edge.released=!edge.released;
  return true;
}
// The field release only grants a shallow, existing walkable inspection
// recess. Main deck rails, floor limits and all original arrivals stay put.
export function respectCityEdge(edge,prior,next) {
  if(edge.released||!inServiceRecess(next)||inServiceRecess(prior))return next;
  const guardedX=side.x+LAYOUT.avatar;
  if(prior.x>=guardedX)return {...next,x:guardedX+eps};
  if(prior.z<=side.from-LAYOUT.avatar)return {...next,z:side.from-LAYOUT.avatar-eps};
  if(prior.z>=side.to+LAYOUT.avatar)return {...next,z:side.to+LAYOUT.avatar+eps};
  return prior;
}
const tint=new T.Color(rail.signal);
function geo(positions,indices,colors){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const clay=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.50,metalness:.11,...extra});
const flat=(color,extra={})=>new T.MeshBasicMaterial({color,...extra});
function membrane(x,z0,z1,h,phase=0){
  const p=[],ix=[],colors=[];
  const heights=[0,.052,.10,.42,.79,.915,.965,1],alpha=[.52,.285,.085,.07,.086,.126,.36,.095],n=Math.ceil((z1-z0)*1.10);
  const nY=heights.length, pale=new T.Color(rail.softSignal);
  for(let j=0;j<=n;j++){
    const t=j/n,z=z0+(z1-z0)*t;
    for(let k=0;k<nY;k++){
      const f=heights[k],wave=Math.cos(t*4*Math.PI+f*3+phase), sway=Math.sin(f*Math.PI);
      p.push(x+.018*sway*wave,.026+h*f,z);
      const tone=tint.clone().lerp(pale,(k===6?.65:.13)+.075*wave);
      colors.push(tone.r,tone.g,tone.b,alpha[k]*(.82+.18*wave));
      if(j<n&&k<nY-1){const a=j*nY+k,b=a+nY;ix.push(a,a+1,b,b,a+1,b+1);}
    }
  }
  return geo(p,ix,colors);
}
const signedPow=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
function contours(isLine){
  const p=[],ix=[],N=34,W=isLine?2:4, stations=CITY_EDGE.ribStations;
  for(let j=0;j<stations.length;j++){
    const z=stations[j],base=p.length/3;
    const radiusX=3.285-.025*j,radiusY=3.19-.050*j;
    for(let i=0;i<=N;i++){
      const t=(i/N)*Math.PI,shrink=1.-.10*Math.sin(t)**2,
        s=Math.sin(t),c=Math.cos(t),x=-radiusX*signedPow(c,.61);
      const y=.028+radiusY*s**.73, angle=Math.atan2(s/radiusY,-c/radiusX),taper=(.73+.27*s)*shrink;
      const width=(isLine?.009:.050)*taper;
      const depth=isLine?.006:.053;
      const zc=z+.045*Math.sin(t)**2+(isLine?-.041:0);
      const profile=isLine?[[-width,-depth],[width,-depth]]:[[-width,-depth],[width,-depth],[width,depth],[-width,depth]];
      for(const [r,d] of profile){
        p.push(x+r*Math.cos(angle),y+r*Math.sin(angle),zc+d);
      }
      if(i<N)for(let k=0;k<(isLine?1:W);k++){
        const a=base+i*W+k,b=base+i*W+(k+1)%W;
        ix.push(a,b,b+W,a,b+W,a+W);
      }
    }
    if(!isLine)for(const a of [base,base+N*W])ix.push(a,a+1,a+2,a,a+2,a+3);
  }
  return geo(p,ix);
}
export function buildCityEnergyEdge(){
  const root=new T.Group();root.name='Fold Tide / conformal boundaries and independent service release';
  const owned=[],materials=[];
  const add=(name,g,m,x=0,y=0,z=0,parent=root)=>{
    const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);parent.add(o);owned.push(g);if(!materials.includes(m))materials.push(m);
    return o;
  };
  const bar=(name,m,x,y,z,w,h,d,parent)=>add(name,new T.BoxGeometry(w,h,d),m,x,y,z,parent);
  const pearl=clay(rail.crystal,{metalness:.31,emissive:rail.azure,emissiveIntensity:.08,side:T.DoubleSide});
  const luminous=flat(rail.silver,{side:T.DoubleSide});
  const trace=flat(rail.signal);
  const damped=clay(rail.azure,{roughness:.64});
  const shell=flat(0xffffff,{vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
  const gateShell=shell.clone();
  function floorBatch(name,mat,segments){
    const p=[],ix=[];
    for(const [x,y,z,w,h,d] of segments){
      const g=new T.BoxGeometry(w,h,d).translate(x,y,z),start=p.length/3;
      p.push(...g.attributes.position.array);
      for(const n of g.index.array)ix.push(start+n);
      g.dispose();
    }
    return add(name,geo(p,ix),mat);
  }
  const {x,from,to,height}=CITY_EDGE.approach;
  const walls=[], bases=[], markers=[];
  for(const a of [-1,1]){
    walls.push(add(a>0?'Unbroken clear shore field; no post or top rail':'Unbroken clear rail-side field; no post or top rail',
      membrane(a*x,from,to,height,a>0?0:2.0),shell));
    bases.push([a*x,.011,(from+to)/2,.079,.024,to-from]);
    markers.push([a*x,.026,(from+to)/2,.026,.009,to-from]);
  }
  const end=add('Unbroken civic end field; no post or top rail',membrane(0,-x,x,CITY_EDGE.outerEnd.height,1.3),shell,0,0,CITY_EDGE.outerEnd.z);
  end.rotation.y=Math.PI/2;
  bases.push([0,.011,CITY_EDGE.outerEnd.z,x*2,.024,.076]);
  markers.push([0,.026,CITY_EDGE.outerEnd.z,x*2,.009,.025]);
  walls.push(end);
  add('Four spatial elliptic structural shapes',contours(false),pearl);
  add('Conformal continuity seam in four ribs',contours(true),luminous);
  const door=add('Independent release field protecting inspection recess',membrane(side.x,side.from,side.to,side.height,.90),gateShell);
  const position=(side.from+side.to)/2;
  bases.push([side.x,.012,position,.065,.024,side.to-side.from]);
  markers.push([side.x,.025,position,.020,.012,side.to-side.from-.075]);
  floorBatch('Shore field embedded emitter for all edges',damped,bases);
  floorBatch('Shore field height marker for all edges',trace,markers);
  const receiver=new T.Group();receiver.name='Slim independent field release';root.add(receiver);
  const rx=side.x+.007, rz=side.to-.05;
  const stem=add('Recessed field-coupling skin',new T.CylinderGeometry(.037,.072,.91,12),pearl,rx,.455,rz,receiver);
  bar('Release control recess',damped,rx+.033,.855,rz-.017,.034,.144,.097,receiver);
  const status=flat(rail.champagne);
  const light=bar('Release control touch indicator',status,rx+.054,.863,rz-.017,.006,.055,.040,receiver);
  const stance=bar('Release control walking-side inlay',trace,side.readerX,.015,side.readerZ,.095,.010,.19,receiver);
  // raycast is disabled when the membrane is powered down: Three's direct
  // intersectObjects calls do not interpret its display state automatically.
  const query=door.raycast;
  door.raycast=function(ray,hits){if(this.visible)query.call(this,ray,hits);};
  door.renderOrder=2;for(const wall of walls)wall.renderOrder=2;
  function update(edge){
    door.visible=!edge.released;
    stance.visible=!edge.released;
    light.material.color.set(edge.released?rail.softSignal:rail.champagne);
  }
  function dispose(){owned.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}
  return {root,cameraStops:[...walls,door,stem],update,dispose};
}
