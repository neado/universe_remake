import * as THREE from 'three';
import { inEstate } from './earth-estate.js';

const tau=Math.PI*2;
const color=hex=>new THREE.Color(hex);

// A coherent gust passes through grass, flowers and the outermost shoots.
// Give thin two-sided leaves the normal of their tuft, not that of a shiny
// flat ribbon. Lighting and fog still come from the expedition scene.
function foliage(wind,instanced=false) {
  const mat=new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:1,envMapIntensity:.12,
  });
  mat.customProgramCacheKey=()=>'alpine-foliage-'+instanced;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uBreeze=wind;
    shader.vertexShader='uniform vec2 uBreeze; attribute float flex;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vec2 bed=${instanced?'instanceMatrix[3].xz':'position.xz'};
      float wave=uBreeze.x*2.1+dot(bed,vec2(.93,-.61));
      float drift=.48+.51*sin(wave+.68*sin(bed.x*.45))+.22*sin(2.32*wave);
      transformed.xz+=vec2(1.,.4)*flex*drift*uBreeze.y;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return mat;
}

// A tuft is a small fan of bowed blades, darkest at the roots. The same
// geometry is instanced with varying height, lean and local meadow colour.
function meadow(group,random,ground,wind,detail) {
  const pos=[],normals=[],flex=[],rgb=[],indices=[];
  for(let i=0;i<5;i++){
    const a=2.4*i,s=Math.sin(a),c=Math.cos(a);
    const height=.65+random()*.42, lean=.15+random()*.44;
    const base=pos.length/3;
    for(const [t,width,light] of [[0,.064,.37],[.57,.076,.81],[1,0,1.16]]){
      const bend=.16+lean*t*t;
      for(const side of (width?[1,-1]:[0])){
        pos.push(c*bend+s*width*side,height*t,s*bend-c*width*side);
        normals.push(.26*c,.94,.26*s);
        rgb.push(light*(.76+.37*t),light,light*(1.22-.44*t));
        flex.push(t*t*.54);
      }
    }
    indices.push(base,base+1,base+2,base+2,base+1,base+3,base+2,base+3,base+4);
  }
  const geometry=new THREE.BufferGeometry();
  for(const [name,data,size] of [['position',pos,3],['normal',normals,3],['color',rgb,3],['flex',flex,1]])
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  geometry.setIndex(indices);
  const material=foliage(wind,true);
  const pose=new THREE.Object3D(),tint=new THREE.Color();
  const shade=color('#339e59'),green=color('#88cd45'),light=color('#e7ea65');
  // No wild tufts on the maintained lawn. Irregular clumps pick out the
  // outer meadow beyond the garden, leaving the farm and terraces clear.
  const blades=new THREE.InstancedMesh(geometry,material,7600);
  blades.name='alpine-meadow-banks';
  let n=0;
  for(let i=0;i<76;i++){
    const a=random()*tau,r=54+random()*94;
    const cx=r*Math.sin(a),cz=r*Math.cos(a);
    for(let j=0;j<100;j++){
      const x=cx+(random()-.5)*19,z=cz+(random()-.5)*11;
      if(Math.hypot(x,z)<48 || inEstate(x,z))continue;
      pose.position.set(x,ground(x,z)-.06,z);
      pose.rotation.set(0,random()*1.8,-.26);
      pose.scale.set(.56,.22+.33*random(),.56);
      pose.updateMatrix();
      blades.setMatrixAt(n,pose.matrix);
      tint.copy(shade).lerp(green,.61+.36*Math.sin(x*.4-z*.1)).lerp(light,.25*random());
      blades.setColorAt(n++,tint);
    }
  }
  blades.count=n;
  blades.receiveShadow=true;
  group.add(blades);
  detail.push(blades);
}

// Match the survey lane in the terrain material. The retaining walls and
// planted surfaces follow the local slope independently on both sides.
function garden(group,random,ground,wind,plantBatch,wildflower){
  const beds=plantBatch(false),flowers=plantBatch();
  const stone=color('#f4e2ba'),wall=color('#c69c68'),trim=color('#ffedc1');
  const green=color('#268352'),leaf=color('#4baa46'),stem=color('#5ba341');
  const petals=['#fff9dd','#ff7150','#ffc035','#fdf7f1'].map(color);
  const gold=color('#ffc12b');
  const intervals=[[2.4,-3.2,3.75,1],[-7.2,-13.9,4.48,0],[-17,-22.9,5.4,2]];
  for(const side of [-1,1]) for(const [start,end,radius,kind] of intervals){
    const center=t=>side*(radius+.73*Math.sin(t*Math.PI)+.25*t)+.5*Math.sin((start+(end-start)*t)*.18);
    const length=start-end;
    const count=44;
    let prev;
    for(let i=0;i<=count;i++){
      const t=i/count,z=start-length*t;
      const edge=Math.min(t,1-t)*length;
      const w=Math.sqrt(Math.max(.0001,1-Math.max(0,1-edge/.74)**2));
      const x=center(t);
      // Pale stone curb, gold inset and a clipped hedge with a rounded crown.
      const profile=[[-.78,-.14,wall],[-.78,.13,wall],[-.74,.18,trim],[-.61,.18,stone],
        [-.58,.16,green],[-.54,.29,green],[-.46,.36,leaf],[0,.385,leaf],
        [.46,.36,leaf],[.54,.29,green],[.58,.16,green],[.61,.18,stone],
        [.74,.18,trim],[.78,.13,wall],[.78,-.14,wall]];
      const row=profile.map(([u,h,c])=>{
        const px=x+u*w;
        return beds.vertex(px,ground(px,z)+h*(.48+.52*w),z,c);
      });
      if(prev) for(let k=1;k<row.length;k++){
        beds.triangle(prev[k-1],prev[k],row[k]);
        beds.triangle(prev[k-1],row[k],row[k-1]);
      }
      prev=row;
    }
    for(let i=0;i<Math.floor((length-1)*4.6);i++){
      const t=(.54+i*.216)/length;
      for(let j=-1;j<=1;j++){
        const z=start-length*t+random()*.06,x=center(t)+.275*j+(random()-.5)*.06;
        const tint=petals[j<0?3:kind];
        wildflower(flowers,x,ground(x,z)+.28,z,i*2.4+j,.21+.055*random()+.05*(j===0),
          stem,tint,gold,1.52);
      }
    }
  }
  const curb=beds.mesh('observatory-parterres',new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:1,side:THREE.DoubleSide}));
  curb.castShadow=curb.receiveShadow=true;
  const heads=flowers.mesh('garden-blossoms',foliage(wind));
  heads.receiveShadow=true;
  group.add(curb,heads);
}

export function addAlpineFlora(group,random,ground,wind,detail,plantBatch,wildflower) {
  meadow(group,random,ground,wind,detail);
  garden(group,random,ground,wind,plantBatch,wildflower);
}
