import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Mars-only outer service court. The tall garden stays completely inside
// the east pier's pre-existing collision cylinder. The court is a surface
// finish, not a new flat collider or a self-contained atmosphere.
export const MARS_NURSERY_NAME='Mars / N1 sealed nursery & survey service';
export function installMarsEcoService(hall,{x,z,bottom,yaw,sampleGround}) {
  const root=new THREE.Group();
  root.name=MARS_NURSERY_NAME;root.position.set(x,bottom,z);
  root.rotation.y=yaw;hall.add(root);
  const work=new THREE.Group();
  work.name='N2 / protected agricultural and utility stack';root.add(work);
  const standard=(color,roughness=.76,emissive=0,emissiveIntensity=0)=>
    new THREE.MeshStandardMaterial({color,roughness,metalness:.09,emissive,emissiveIntensity});
  const ceramic=standard(0xe4ddca,.69), rail=standard(0x718a83);
  const dark=standard(0x505c56), stone=standard(0xa9a795,.88),
    spring=standard(0xa3b574,.82,0x7c8849,.18), moss=standard(0x647840,.76,0x4c6522,.26),
    garnet=standard(0x9b703c,.78,0x7b4d31,.18),
    limestone=standard(0xe1d6bd,.8,0xb0a286,.13);
  const amber=new THREE.MeshBasicMaterial({color:0xd6b989});
  const datum=standard(0x91aaa0,.87,0x485f53,.10);
  const mesh=(parent,name,geometry,material,x=0,y=0,z=0)=>{
    const m=new THREE.Mesh(geometry,material);m.name=name;m.position.set(x,y,z);parent.add(m);return m;
  };
  const panel=(p,n,m,x,y,z,w,h,d,r=0)=>mesh(p,n,
    r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d),m,x,y,z);
  const round=(n,m,x,y,z,rx,rz,h)=>{
    const o=mesh(work,n,new THREE.CylinderGeometry(1,1,h,24),m,x,y,z);
    o.scale.set(rx,1,rz);return o;
  };
  // Same mathematical section defines the roof, stepped tray guards and
  // low outpost foundations. It reads as one protected instrument, not a
  // gallery of stacked glass boxes.
  const footprint=(theta)=>{
    const s=Math.sin(theta),c=Math.cos(theta);
    return [Math.sign(c)*Math.abs(c)**.84,Math.sign(s)*Math.abs(s)**.84];
  };
  function loop(name,m,y,rx,rz,zc,width,tilt=0) {
    const p=[],i=[],N=40;
    for(let k=0;k<=N;k++){
      const t=k/N*2*Math.PI,[lx,lz]=footprint(t);
      for(const w of [0,width])p.push(lx*(rx-w),y+tilt*lz,zc+lz*(rz-w));
      if(k<N){const a=k*2;i.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(i);g.computeVertexNormals();return mesh(work,name,g,m);
  }
  // A narrow tangible field lip, plus a very faint continuous membrane.
  // Film is most legible on the grazing face by alpha and short seams, not
  // a shiny greenhouse bulb; it gives the player no atmosphere or permissions.
  function membrane(){
    const g=new THREE.BufferGeometry(),p=[],alpha=[],indices=[],rows=8,N=64;
    for(let i=0;i<=rows;i++)for(let j=0;j<=N;j++){
      const h=i/rows,t=j/N*2*Math.PI,[lx,lz]=footprint(t);
      const belly=Math.sin(Math.PI*h),phase=t+Math.PI*.16;
      p.push(lx*(.602+.083*belly),.49+h*1.84,.613+lz*(.143+.060*belly));
      const boundary=Math.abs(h-.5)*2, accent=Math.abs(Math.cos(phase))**8;
      const opacity=(.012+.037*boundary**6+.037*accent*boundary**3);
      alpha.push(.81,.94,.86,opacity);
      if(i<rows&&j<N){const v=i*(N+1)+j,d=v+N+1;indices.push(v,d,v+1,v+1,d,d+1);}
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(alpha,4));
    g.setIndex(indices);g.computeVertexNormals();
    // One sorted normal-alpha pass: no additive glare or dynamic lights.
    const m=new THREE.MeshBasicMaterial({color:0xb2cabc,vertexColors:true,opacity:.64,side:THREE.DoubleSide,
      forceSinglePass:true,transparent:true,depthWrite:false,toneMapped:false});
    // The glTF preview retains subdued vertex-alpha colors. The browser
    // additionally fades the clear head-on face, with no per-frame CPU work.
    m.onBeforeCompile=(shader)=>{
      shader.vertexShader='varying vec3 vFieldPos,vFieldNormal;\n'+shader.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
          vFieldPos=(modelMatrix*vec4(transformed,1.)).xyz;
          vFieldNormal=mat3(modelMatrix)*normal;`);
      shader.fragmentShader='varying vec3 vFieldPos,vFieldNormal;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>', `float grazing=pow(1.-abs(dot(normalize(vFieldNormal),normalize(cameraPosition-vFieldPos))),3.);
          diffuseColor.a*=mix(.38,1.9,grazing);
          #include <opaque_fragment>`);
    };
    const o=mesh(work,'Civilian forming edge / closed crop court',g,m);
    o.renderOrder=3;
  }
  const rim=new THREE.MeshBasicMaterial({color:0xa1baa4,transparent:true,opacity:.31,
    depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  round('Low sealed service plinth',ceramic,0,.325,.472,.703,.281,.285);
  round('Faceted daylight ejector cap',ceramic,0,2.361,.601,.674,.211,.093);
  round('Broad daylight reflector underside',limestone,0,2.302,.610,.641,.206,.066);
  loop('Tapered crown field seam',rim,2.329,.649,.197,.605,.023,.014).renderOrder=4;
  loop('Curving dock-side field footing',rim,.489,.635,.183,.610,.025,-.009).renderOrder=4;
  // Opaque rear mechanical backup, partly wrapped around the plant terraces.
  panel(work,'Closed pressure-backup spine',stone,0,1.403,.448,1.12,1.867,.051,.023);
  for(const wing of [-1,1]){
    const o=panel(work,'Splayed load-bearing field frame',rail,wing*.591,1.416,.570,.043,1.85,.051,.019);
    o.rotation.z=wing*.077;
  }

  const strata=[.58,.998,1.416,1.834];
  for(const [i,y] of strata.entries()){
    const f=Math.sin(Math.PI*(i+.5)/4), w=.601+.068*f, d=.150+.035*f;
    round('Nested sealed growth terrace '+(i+1),ceramic,0,y,.617,w,d,.086);
    round('Dark planting medium '+(i+1),dark,0,y+.049,.617,w-.033,d-.019,.024);
    loop('Mineral terrace lip '+(i+1),rail,y+.068,w-.003,d-.006,.617,.021);
  }
  // An original leaf profile, with a raised vein and two faces. 4 strata
  // of 9 visible plants; three stylized cultivars and soft reflected light,
  // without individual draw calls or animated leaf transforms.
  const plantGeo=new THREE.BufferGeometry();
  plantGeo.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0,-.62,.38,-.018,-.51,.76,-.027, 0,1,.06,.54,.73,-.03,.57,.37,-.018,0,.5,.15,
  ],3));
  const leafFace=[0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6];
  plantGeo.setIndex(leafFace);plantGeo.computeVertexNormals();
  [moss,spring,garnet].forEach(m=>m.side=THREE.DoubleSide);
  const canopy=[
    new THREE.InstancedMesh(plantGeo,moss,72),
    new THREE.InstancedMesh(plantGeo,spring,72),
    new THREE.InstancedMesh(plantGeo,garnet,48),
  ];
  const names=['Deep olive / fan leaves','Pale green / upright sails','Amber / small folded fronds'];
  const cursor=[0,0,0];
  canopy.forEach((m,i)=>{m.name='Nursery / '+names[i];work.add(m);});
  const leaf=new THREE.Object3D();leaf.rotation.order='YXZ';
  for(let shelf=0;shelf<4;shelf++) {
    const yy=strata[shelf]+.071;
    for(let c=0;c<9;c++){
      const row=c<5?0:1, k=row?c-5:c;
      const cell=(k-(row?1.5:2))*(row?.219:.188);
      const zz=row?.558:.627;
      const species=(c+(shelf%2===0?0:2))%3;
      const n=species===2?4:6;
      for(let j=0;j<n;j++){
        const a=j*2.399963+c*.77+shelf*.44;
        const height=species===2?.123+.013*(j%2):species===1?.218-.021*(j%3):.184+.024*(j%2);
        leaf.position.set(cell+Math.cos(a)*.018,yy+.011*(j%2),zz+Math.sin(a)*.015);
        leaf.rotation.set(Math.PI*(species===1?.075:.135)+.081*Math.sin(j),a,.20*Math.cos(a));
        leaf.scale.set(species===1?.104:.118,height,.12);
        leaf.updateMatrix();
        canopy[species].setMatrixAt(cursor[species]++,leaf.matrix);
      }
    }
  }
  canopy.forEach((m,i)=>{m.count=cursor[i];m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();});
  membrane();

  // Water turnaround and provisions are tied to the same plinth/load path.
  // These compact exterior fixtures don't open and are not interaction targets.
  round('Reclaimed-water sealed side reserve',rail,.586,.218,.140,.171,.205,.326);
  round('Filtered water status collar',amber,.586,.359,.140,.167,.202,.024);
  panel(work,'Water return / physical bypass manifold',stone,.449,.361,.322,.327,.07,.081,.025);
  panel(work,'Exchange drawer and recessed proxy readout',dark,-.295,.316,.715,.461,.114,.103,.029);
  panel(work,'Material replenishment slot',ceramic,-.295,.328,.773,.411,.084,.028,.012);
  panel(work,'Low docking interface',rail,.303,.143,.559,.448,.197,.208,.044);
  panel(work,'Dock alignment mark',amber,.303,.220,.666,.263,.021,.017);

  // Retain terrain height, obstacle/quest paths and terrain material. This
  // surface relief is only ~16-27 mm above ground and spans the safe east
  // side. Sampling in both axes avoids a floating platform over the soil.
  const world=new THREE.Vector3();
  function gradedSurface(name,m,range,pieces,rows,height) {
    const [left,right,a,b]=range,p=[],ind=[];
    for(let zi=0;zi<=rows;zi++){
      const u=zi/rows,z=a+(b-a)*u;
      const taper=THREE.MathUtils.clamp((z-.55)/3.07,0,1);
      const flare=.87+.145*Math.sin(Math.PI*taper)-.30*taper**4;
      for(let xi=0;xi<=pieces;xi++){
        const x=(left+(right-left)*xi/pieces)*flare;
        world.set(x,0,z);root.localToWorld(world);
        world.y=sampleGround(world.x,world.z)+height;
        root.worldToLocal(world);p.push(world.x,world.y,world.z);
        if(zi<rows&&xi<pieces){const i=zi*(pieces+1)+xi,q=i+pieces+1;ind.push(i,q,i+1,i+1,q,q+1);}
      }
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setIndex(ind);geo.computeVertexNormals();
    const o=mesh(root,name,geo,m);o.userData.surfaceOffset=height;return o;
  }
  gradedSurface('Flush mineral load court',stone,[-1.15,1.15,.55,3.62],15,27,.016);
  gradedSurface('Flush angled ceramic access strip',ceramic,[-.80,.80,2.02,3.60],12,15,.021);
  gradedSurface('Flush sheltered equipment run',dark,[.85,1.12,.57,2.24],3,13,.022);
  gradedSurface('Flush protected water and power routing',datum,[.921,.953,.61,2.22],1,13,.026);
  gradedSurface('Flush navigation seam left',datum,[-.77,-.741,.60,3.58],1,26,.026);
  gradedSurface('Flush navigation seam right',datum,[.743,.772,.60,3.58],1,26,.026);
  gradedSurface('Flush survey pickup / charging berth',rail,[-.48,.47,.61,1.43],10,8,.023);
  for(const [k,x] of [[0,-.31],[1,.29]])gradedSurface('Flush induction contact '+(k+1),ceramic,[x-.055,x+.055,.68,1.34],2,8,.028);
  root.userData.occupiedRadius=.96;root.userData.growingPositions=36;
  return root;
}
