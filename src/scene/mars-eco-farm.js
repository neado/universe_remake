import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MARS_FARM_NAME='Mars / transparent three-deck automated farm';
const levels=Object.freeze([.62,1.47,2.32]);
const pi=Math.PI;
const finish=(color,roughness=.72)=>new T.MeshStandardMaterial({color,roughness,metalness:.105});
export function createMarsEcoFarm(anchor) {
  const root=new T.Group();root.name=MARS_FARM_NAME;root.position.set(anchor.x,anchor.ground,anchor.z);
  root.rotation.y=-.58;
  const pearl=finish(0xd7d1bd), stone=finish(0xa6a693,.79), verdigris=finish(0x668782,.63),
    basalt=finish(0x3e595a,.81), bronze=finish(0xb89c70,.67), plate=finish(0x778e82,.74);
  const spring=finish(0x9eac62,.85), deep=finish(0x5b7243,.83), grass=finish(0x708749,.85);
  const marker=new T.MeshBasicMaterial({color:0xb49a73});
  const cool=new T.MeshBasicMaterial({color:0xb6c9b2,transparent:true,opacity:.13,depthWrite:false,
    forceSinglePass:true,side:T.DoubleSide,vertexColors:true});
  const mesh=(owner,name,g,m,x=0,y=0,z=0)=>{
    const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);owner.add(o);return o;
  };
  const box=(own,name,m,x,y,z,w,h,d,r=0)=>mesh(own,name,
    r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  function ellipse(name,m,y,rx,rz,h,top=1) {
    const o=mesh(root,name,new T.CylinderGeometry(top,1,h,36),m,0,y,0);
    o.scale.set(rx,1,rz);return o;
  }
  function curvedStrut(name, material, points,rad=.035,segments=20){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return mesh(root,name,new T.TubeGeometry(path,segments,rad,5,false),material);
  }
  ellipse('Ceramic utility keel',basalt,.17,2.34,1.64,.29,.94);
  ellipse('Pale compressed pressure plinth',pearl,.37,2.28,1.58,.145,.96);
  ellipse('Skyward daylight reflector',stone,3.58,1.57,1.00,.12,.89);
  ellipse('Unbroken ceramic crown',pearl,3.692,1.63,1.06,.13,.88);
  for(const i of [-1,1]){
    const x=i*1.86;
    curvedStrut('Swept ceramic load-bearing ribs',pearl,[[x,.41,0],[i*2.12,1.16,0],[i*2.12,2.46,0],[i*1.77,3.33,0],
      [i*1.30,3.62,0]],.066,20);
  }

  // Four milky rim sections and one light bulk air boundary. The plants
  // remain visible through the glazing, with no multilayer reflections.
  const shape=[
    [.43,2.14,1.49],[.66,2.25,1.55],[1.36,2.29,1.57],[2.22,2.22,1.53],
    [3.00,2.00,1.36],[3.42,1.75,1.16],[3.617,1.50,1.00],
  ];
  const p=[],a=[],index=[],N=58;
  for(let i=0;i<shape.length;i++)for(let j=0;j<=N;j++){
    const [y,x,z]=shape[i], phase=j*2*pi/N;
    const seam=Math.abs(Math.sin(phase*2))**8;
    p.push(x*Math.cos(phase),y,z*Math.sin(phase));
    a.push(.82,.94,.87,.051+.27*seam+.09*(i===0||i===shape.length-1));
    if(i<shape.length-1&&j<N){const b=i*(N+1)+j,c=b+N+1;index.push(b,c,b+1,b+1,c,c+1);}
  }
  const pane=new T.BufferGeometry();pane.setAttribute('position',new T.Float32BufferAttribute(p,3));
  pane.setAttribute('color',new T.Float32BufferAttribute(a,4));
  pane.setIndex(index);pane.computeVertexNormals();
  const glazing=mesh(root,'Laminated forming glass / full sightline',pane,cool);
  glazing.renderOrder=4;
  for(const k of [0,1,2,3]){
    const angle=k*pi/2+.42,c=Math.cos(angle),s=Math.sin(angle);
    curvedStrut('Aligned mullions follow the shell',verdigris,shape.map(([y,x,z])=>[x*c,y,z*s]),.028,13);
  }

  // Dedicate the center tunnel to sealed crates and use the curved floor
  // petals as growing beds, leaving clear view lines through the farm.
  for(let i=0;i<levels.length;i++){
    const y=levels[i];
    ellipse('Mineral crop deck '+(i+1),pearl,y,1.98-.06*i,1.36-.042*i,.095,.98);
    for(const x of [-1.2,1.2]){
      const side=x>0?1:-1;
      const dish=box(root,'Protected crop bed',deep,x,y+.115,.04,.73,.152,1.50,.053);
      dish.rotation.y=side*.07;
      box(root,'Root-loop gantry edge',bronze,x,y+.16,.82,.69,.036,.07,.013);
    }
    const guide=box(root,'Slate transfer rail / pearl join',verdigris,0,y+.044,.17,.062,.066,1.74,.019);
    guide.rotation.y=Math.sin(i)*.05;
  }
  const leafG=new T.IcosahedronGeometry(1,0);
  const plants=[new T.InstancedMesh(leafG,deep,72),new T.InstancedMesh(leafG,spring,72),new T.InstancedMesh(leafG,grass,72)];
  const o=new T.Object3D(), tally=[0,0,0];
  plants.forEach((m,i)=>{m.name='Transparent farm / staggered broadleaf '+(i+1);root.add(m);});
  for(const [i,y] of levels.entries())for(const k of [-1,1])for(let n=0;n<10;n++){
    const row=(n%2)-.5, station=Math.floor(n/2);
    const atX=k*(1.16+row*.31), atZ=-.51+station*.29;
    for(let j=0;j<3;j++){
      const angle=n*2.399+j*2.094+i*.8;
      const variant=(i+n+j)%3;
      o.position.set(atX+.064*Math.cos(angle),y+.209+(j===0?.036:0),atZ+.059*Math.sin(angle));
      o.rotation.set(.25*Math.cos(angle),angle,.33*Math.sin(angle));
      o.scale.set(.10,.138+(variant===1?.044:.019),.079);
      o.updateMatrix();plants[variant].setMatrixAt(tally[variant]++,o.matrix);
    }
  }
  for(const [i,m] of plants.entries()){m.count=tally[i];m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();}
  curvedStrut('Visible feed riser and return loop',verdigris,[[1.85,.46,-.42],[1.71,.78,-.53],[1.61,1.52,-.70],
    [1.58,2.33,-.69],[1.38,3.12,-.65]],.064,22);
  curvedStrut('Pale backup irrigation riser',stone,[[-1.85,.47,-.42],[-1.71,.82,-.54],[-1.68,1.56,-.68],
    [-1.64,2.34,-.69],[-1.41,3.12,-.66]],.051,22);
  box(root,'Protected output bay / ceramic arch',pearl,0,.64,1.32,1.02,.42,.20,.07);
  box(root,'Closed harvest handoff',basalt,0,.66,1.434,.67,.23,.04,.018);
  for(const x of [-.27,.0,.27]){
    box(root,'Health datum holds powering status',marker,x,.862,1.444,.10,.033,.017);
  }
  for(const x of [-.28,.28]){
    box(root,'Sealed lift guide',verdigris,x,1.655,-.244,.055,2.54,.08,.018);
  }
  const lift=new T.Group();lift.name='Automation / vertically moving crate shuttle';root.add(lift);
  box(lift,'Folded linear carriage',plate,0,0,0,.487,.087,.518,.025);
  box(lift,'Sealed harvest cassette',pearl,0,.132,-.012,.371,.193,.376,.045);
  box(lift,'Cassette status latch',bronze,0,.162,.168,.226,.034,.046,.013);
  const picker=new T.Group();picker.name='Automation / horizontal tray inspection arm';root.add(picker);
  box(root,'Upper pick-and-inspect linear beam',verdigris,0,2.894,.14,2.98,.068,.085,.023);
  box(picker,'Quiet transfer head',pearl,0,0,0,.266,.151,.184,.061);
  box(picker,'Down-facing plant sensor',basalt,0,-.126,.015,.139,.132,.124,.026);
  box(picker,'Tray pickup fork',bronze,0,-.227,.032,.213,.047,.133,.015);

  // Keep dynamic mechanisms independent, but batch fixed structural and
  // utility features by material. These parts have no public interaction IDs.
  const buckets=new Map();
  for(const part of root.children){
    if(!part.isMesh||part.isInstancedMesh||part===glazing)continue;
    let group=buckets.get(part.material);
    if(!group)buckets.set(part.material,group=[]);
    group.push(part);
  }
  for(const [material,parts] of buckets){
    if(parts.length===1)continue;
    const geometries=parts.map(part=>{
      part.updateMatrix();
      const g=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      return g.applyMatrix4(part.matrix);
    });
    const combined=mergeGeometries(geometries);
    geometries.forEach(g=>g.dispose());
    if(!combined)continue;
    const batch=mesh(root,'Transparent farm / fixed material batch',combined,material);
    batch.userData.details=parts.map(p=>p.name);
    for(const part of parts){part.removeFromParent();part.geometry.dispose();}
  }
  const solids=new Set();
  root.traverse(o=>{if(o.isMesh&&o!==glazing)solids.add(o.material);});
  for(const m of solids){m.transparent=true;m.forceSinglePass=true;}
  let running;
  const smooth=t=>T.MathUtils.smoothstep(t,0,1);
  function update(time,power,reduced,art=1){
    const active=power>.98;
    if(active!==running){marker.color.setHex(active?0xaac9ae:0xb49a73);running=active;}
    const t=active&&!reduced?time%18:0;
    const u=t/6,j=Math.floor(u),frac=u-j;
    const route=[levels[0],levels[1],levels[2],levels[0]];
    lift.position.set(0,T.MathUtils.lerp(route[j],route[j+1],smooth(Math.min(1,frac/.75)))+.145,-.191);
    const stroke=active&&!reduced?Math.sin(time*.44)*1.20:0;
    picker.position.set(stroke,2.812,.14);
    for(const m of solids)m.opacity=art;
    cool.opacity=.13*art;
  }
  update(0,0,false);
  return {root,update,levels};
}
