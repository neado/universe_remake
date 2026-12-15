import * as THREE from 'three';
import { ANGLES, BOUNDARIES, SAMPLE_RADII, regionAt, depthAt, sample, radiusAt, transmission } from './model.js';

const originKm=107750, scaleKm=8200;
const xAt=r=>(r-originKm)/scaleKm;
const plot={y:.52,z:-4.72,h:2.14};
const colors={
  c:[0x213349,0x819caa],b:[0x45362f,0xffd297],a:[0x378089,0xecd3a0],
  cassini:[0x182538,0x9b996f],f:[0x425764,0xffdbab],roche:[0x112533,0x2e4050],
};
function makeSector() {
  const pos=[], tint=[], ix=[], lo=new THREE.Color(), hi=new THREE.Color(), c=new THREE.Color();
  for(let j=0;j<BOUNDARIES.length-1;j++) {
    const start=BOUNDARIES[j],end=BOUNDARIES[j+1], feature=regionAt((start+end)/2);
    const palette=colors[feature.id];
    if(!palette) continue;
    lo.setHex(palette[0]);hi.setHex(palette[1]);
    const rows=Math.ceil((end-start)/480), steps=30;
    for(let k=0;k<rows;k++){
      const r1=start+(end-start)*k/rows, r2=start+(end-start)*(k+1)/rows;
      const base=pos.length/3;
      c.copy(lo).lerp(hi,Math.min(.91,.24+.62*Math.sqrt(depthAt((r1+r2)/2,feature)/3.8)));
      for(const r of [r1,r2]) for(let i=0;i<=steps;i++){
        const a=(i/steps-.5)*.43;
        pos.push(xAt(r*Math.cos(a)),0,r*Math.sin(a)/scaleKm);
        tint.push(c.r,c.g,c.b);
      }
      for(let i=0;i<steps;i++){
        const a=base+i,b=a+steps+1;
        ix.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  return new THREE.BufferGeometry().setIndex(ix)
    .setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    .setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
}
export function createSaturnOccultationInstrument(){
  const root=new THREE.Group();root.name='saturn-uvis-stellar-occultation';
  const map=new THREE.Mesh(makeSector(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  map.name='teaching-ring-sector';root.add(map);
  const mark=(geometry,color,name,parent=root)=>{
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,toneMapped:false}));
    mesh.name=name;parent.add(mesh);return mesh;
  };
  const newLine=(n,color,name,{opacity=1,segments=false,positions}={})=>{
    const geom=new THREE.BufferGeometry();
    const data=new THREE.BufferAttribute(positions?Float32Array.from(positions):new Float32Array(n*3),3);
    if(!positions) data.setUsage(THREE.DynamicDrawUsage);
    geom.setAttribute('position',data);
    const mat=new THREE.LineBasicMaterial({color,opacity,transparent:opacity<1,toneMapped:false,depthWrite:false});
    const line=new (segments?THREE.LineSegments:THREE.Line)(geom,mat);line.name=name;
    if(!positions) line.frustumCulled=false;
    root.add(line);return line;
  };
  const inLine=newLine(2,0xffda92,'incident-starlight',{opacity:.84});
  const outLine=newLine(2,0x87f9eb,'transmitted-starlight',{opacity:.65});
  newLine(2,0xedc785,'radial-traverse',{opacity:.65,positions:[xAt(72000),.024,0,xAt(143500),.024,0]});
  const source=mark(new THREE.OctahedronGeometry(.10),0xffe2a0,'schematic-background-star');
  const receiver=mark(new THREE.CylinderGeometry(.11,.13,.17,12),0x8494a8,'robotic-photometer');
  const lamp=mark(new THREE.SphereGeometry(.078,12,8),0x94ffe6,'photometer-flux-lamp',receiver);
  lamp.position.y=.134;
  const pointer=mark(new THREE.TorusGeometry(.17,.019,7,24).rotateX(-Math.PI/2),0xffe3a9,'ring-plane-intersection');
  const datum=mark(new THREE.SphereGeometry(.075,12,8),0xadfff2,'transmission-reading');
  const ref=newLine(SAMPLE_RADII.length,0xffc984,'high-angle-reference',{opacity:.55});
  const chart=newLine(SAMPLE_RADII.length,0x89f4ed,'stellar-transmission-curve');
  const sweep=newLine(2,0xe7ba79,'profile-readout-cursor',{opacity:.85});
  const grid=[];
  for(let i=0;i<=4;i++){const y=plot.y+plot.h*i/4;grid.push(xAt(72000),y,plot.z-.01,xAt(143500),y,plot.z-.01);}
  for(const r of [72000,91975,117500,122050,136770,143500]){
    const x=xAt(r);grid.push(x,plot.y,plot.z-.01,x,plot.y+plot.h,plot.z-.01);
  }
  newLine(grid.length/3,0x7093a6,'transmission-grid',{opacity:.56,segments:true,positions:grid});
  const d=new THREE.Vector3(),p=new THREE.Vector3(),q=new THREE.Vector3(),r=new THREE.Vector3();
  const lampLow=new THREE.Color(0x17242c),lampHigh=new THREE.Color(0x9affee);
  let angle='high',phase=NaN,reading,disposed=false;
  function drawProfile(line,deg){
    const a=line.geometry.attributes.position;
    for(let i=0;i<SAMPLE_RADII.length;i++){
      const r=SAMPLE_RADII[i];
      a.setXYZ(i,xAt(r),plot.y+plot.h*transmission(depthAt(r),deg),plot.z);
    }
    a.needsUpdate=true;
  }
  function join(line,from,to){
    const a=line.geometry.attributes.position;
    a.setXYZ(0,from.x,from.y,from.z);a.setXYZ(1,to.x,to.y,to.z);a.needsUpdate=true;
  }
  function setPhase(value){
    if(disposed) return null;
    const next=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
    if(next===phase&&reading) return reading;
    phase=next;reading=sample(radiusAt(phase),ANGLES[angle]);
    const t=reading.elevationDeg*Math.PI/180, x=xAt(reading.radiusKm), f=reading.transmission;
    p.set(x,0,0);d.set(.12*Math.cos(t),Math.sin(t),Math.sqrt(1-.12**2)*Math.cos(t));
    source.position.copy(p).addScaledVector(d,-3.1);
    receiver.position.copy(p).addScaledVector(d,4.4);
    join(inLine,source.position,p);join(outLine,p,receiver.position);
    outLine.material.opacity=.04+.83*f**.72;
    lamp.material.color.copy(lampLow).lerp(lampHigh,Math.sqrt(f));
    lamp.scale.setScalar(.44+.84*Math.sqrt(f));
    pointer.position.set(x,.024,0);datum.position.set(x,plot.y+f*plot.h,plot.z+.014);
    join(sweep,q.set(x,plot.y,plot.z+.006),r.set(x,plot.y+plot.h,plot.z+.006));
    return reading;
  }
  function setAngle(mode){
    if(disposed||!Object.hasOwn(ANGLES,mode)) return null;
    if(mode===angle) return reading;
    const prev=phase;angle=mode;phase=NaN;
    ref.visible=mode!=='high';drawProfile(chart,ANGLES[mode]);return setPhase(prev);
  }
  function frameCamera(camera,aspect=camera.aspect){
    camera.aspect=Math.max(.35,Number.isFinite(aspect)?aspect:1);
    camera.fov=camera.aspect<.85?58:47;
    const v=camera.fov*Math.PI/360,a=Math.min(v,Math.atan(Math.tan(v)*camera.aspect));
    const distance=Math.max(15.8,7.45/Math.sin(a));
    q.set(0,.91,-.75);camera.position.set(-.05,.74,.673).normalize().multiplyScalar(distance).add(q);
    camera.lookAt(q);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function dispose(){
    if(disposed) return;
    disposed=true;root.removeFromParent();
    root.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});
  }
  drawProfile(ref,ANGLES.high);drawProfile(chart,ANGLES.high);ref.visible=false;setPhase(0);
  return {root,setPhase,setAngle,frameCamera,dispose,get phase(){return phase;},
    get angle(){return angle;},get readout(){return reading;}};
}
