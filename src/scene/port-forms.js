import * as THREE from 'three';
import {
  createElysanthemCeramic, createElysanthemAzureGlass,
  createElysanthemGoldTrim, createElysanthemSubframe, createElysanthemGuideLight,
} from './elysanthem-palette.js';

export function portFinishes() {
  return {
    pearl:createElysanthemCeramic(), glass:createElysanthemAzureGlass(),
    trim:createElysanthemGoldTrim(), base:createElysanthemSubframe(),
    guide:createElysanthemGuideLight(),
  };
}

export function solid(parent, geometry, material, x=0, y=0, z=0) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

// Cross section in the normal plane. The only inlay crosses the broad
// ceramic face just inside its leading edge. The dark reveal is recessed.
const section=[
  [1,0,0],[.97,.48,0],[.83,.85,0],[.72,.92,1],[.68,.94,0],
  [.18,1,0],[-.70,.94,0],[-.92,.78,0],[-1,.5,0],[-.98,.24,2],
  [-.91,.16,2],[-.91,-.33,2],[-.99,-.44,0],[-.95,-.68,0],
  [-.69,-.89,0],[.36,-.91,0],[.85,-.71,0],[.98,-.4,0],
];

// Sweep a closed section along a planar spine in local XY, with optional
// depth offset. Use independent widths at the root and the two tips.
export function blade(parent, finishes, curve, width, depth, {
  name='Port arc', root=0, tip=0, steps=48, inlay=true,
}={}) {
  const positions=[], faces=[[],[],[]], n=section.length;
  const centers=Array.from({length:steps+1},(_,i)=>curve(i/steps));
  for(let i=0;i<=steps;i++){
    const t=i/steps, [x,y,z=0]=centers[i];
    const a=centers[Math.max(0,i-1)], b=centers[Math.min(steps,i+1)];
    const dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy);
    const taper=Math.pow(Math.sin(Math.PI*t),.78);
    const w=Math.max(.009,taper+(1-taper)*(root*(1-t)+tip*t));
    for(let j=0;j<n;j++){
      const [u,v,mat]=section[j];
      positions.push(x-u*w*width*dy/len,y+u*w*width*dx/len,z+v*depth*Math.sqrt(w));
      if(i===steps) continue;
      const k=i*n+j, l=i*n+(j+1)%n;
      faces[inlay?mat:0].push(k,l,k+n,l,l+n,k+n);
    }
  }
  const end=steps*n;
  for(let i=1;i<n-1;i++) faces[0].push(0,i+1,i,end,end+i,end+i+1);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(faces.flat());
  let offset=0;
  faces.forEach((f,i)=>{if(f.length)g.addGroup(offset,f.length,i);offset+=f.length;});
  g.computeVertexNormals();
  const m=solid(parent,g,[finishes.pearl,finishes.trim,finishes.glass]);
  m.name=name;
  return m;
}

// Open ends face along local X. Roll the whole pair to expose the aperture
// from ground level without adding a separate crown.
export function twinArc(parent,f,{span,bow,width,depth,lift=0,roll=0,name='Harbour',gap=.16}){
  return [-1,1].map(side=>{
    const arc=blade(parent,f,t=>{
      const angle=(t-.5)*Math.PI*(1-gap);
      return [span*Math.sin(angle)*side,bow*Math.cos(angle)*side,0];
    },width,depth,{name:name+(side<0?' lower':' upper')});
    arc.rotation.x=roll;
    arc.position.y=side*lift;
    return arc;
  });
}
