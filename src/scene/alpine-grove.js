import * as THREE from 'three';
import { inEstate } from './earth-estate.js';

const TAU=Math.PI*2;
const lerp=(a,b,t)=>a+(b-a)*t;

function spherePatch(target,cx,cy,cz,rx,ry,rz,color,segments=7,rings=5) {
  const base=target.positions.length/3;
  for(let y=0;y<=rings;y++) {
    const v=y/rings,phi=Math.PI*v;
    for(let x=0;x<=segments;x++) {
      const u=x/segments,a=TAU*u;
      const wobble=1+.055*Math.sin(a*3+v*7)+.035*Math.sin(a*5-v*9);
      target.positions.push(cx+Math.cos(a)*Math.sin(phi)*rx*wobble,
        cy+Math.cos(phi)*ry*wobble,cz+Math.sin(a)*Math.sin(phi)*rz*wobble);
      const band=.82+.22*(1-v)+.09*Math.sin(a*4+v*13);
      target.colors.push(color.r*band,color.g*band,color.b*band);
      if(y<rings&&x<segments) {
        const i=base+y*(segments+1)+x;
        target.indices.push(i,i+segments+1,i+1,i+1,i+segments+1,i+segments+2);
      }
    }
  }
}

function speciesGeometry(kind) {
  const data={positions:[],colors:[],indices:[]};
  const bark=new THREE.Color('#493b31');
  spherePatch(data,0,.43,0,.024,.51,.024,bark,6,3);
  const needle=[new THREE.Color('#173f34'),new THREE.Color('#285b43'),new THREE.Color('#3b7048')];
  const leaf=[new THREE.Color('#315d3d'),new THREE.Color('#507344'),new THREE.Color('#718047')];
  if (kind < 2) {
    // Staggered branch fans preserve light gaps between the boughs and
    // taper towards the crown. No closed spheres are needed for needles.
    const count = kind ? 49 : 67, palette = kind ? leaf : needle;
    for (let j = 0; j < count; j++) {
      const t = j/(count-1), a = j*2.39996 + Math.sin(j*3.7)*.11;
      const radius = (.025+(kind ? .185 : .236)*(1-t)**.81)*(.89+.2*Math.cos(j*4.3));
      const y = (kind ? .27 : .17) + (kind ? .69 : .82)*t;
      const drop = (.065+.047*Math.sin(j*2.7))*(1.22-.66*t);
      const color = palette[j%palette.length];
      const base = data.positions.length/3;
      const point = (r,angle,h,shade) => {
        data.positions.push(Math.cos(a+angle)*r*radius, y+h, Math.sin(a+angle)*r*radius);
        const gain = shade*(.78+.49*t+.09*Math.cos(3*a));
        data.colors.push(color.r*gain,color.g*gain,color.b*gain);
      };
      point(0,0,.047,.55);
      point(.52,0,.021,.90);
      point(.71,-.48,-drop*.85,.62);
      point(.8,.42,-drop,.82);
      point(1.08,0,-drop*.56,1.38);
      point(.9,-.27,-drop*.82,1.18);
      point(.88,.22,-drop*.7,1.12);
      for (const index of [0,1,2,0,3,1,1,5,2,1,3,6,1,4,5,1,6,4]) data.indices.push(base+index);
    }
  } else {
    // Compact broadleaf crowns add a second outline and lighter canopy hue.
    for(let b=0;b<6;b++) {
      const a=TAU*b/6;
      spherePatch(data,Math.cos(a)*.19,.73+(b%2)*.045,Math.sin(a)*.19,
        .25,.26,.24,leaf[b%leaf.length],7,5);
    }
    spherePatch(data,0,.89,0,.245,.25,.23,leaf[1],7,5);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  return g;
}

function makeRandom(seed) {
  let s=(Number(seed)||38017)>>>0;
  return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
}

function placeSpecies(group,kind,placements) {
  const geometry=speciesGeometry(kind);
  const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.96,side:THREE.DoubleSide,
  }),placements.length);
  mesh.name=['subalpine-spruce','golden-larch','mountain-broadleaf'][kind];
  const pose=new THREE.Object3D(),color=new THREE.Color();
  placements.forEach((p,i)=>{
    pose.position.set(p.x,p.y,p.z);
    pose.rotation.set(0,p.yaw,.025*Math.sin(i*1.7));
    pose.scale.set(p.scale,p.scale*(.96+.09*Math.sin(i*2.2)),p.scale);
    pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    color.setRGB(p.tint,p.tint*(.97+.06*Math.sin(i)),p.tint*(.88+.1*Math.cos(i*1.8)));
    mesh.setColorAt(i,color);
  });
  mesh.castShadow=false;
  mesh.receiveShadow=true;
  mesh.frustumCulled=true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

export function addAlpineGrove(seed,heightAt) {
  const group=new THREE.Group();
  group.name='Alpine grove and forest edge';
  const rand=makeRandom(typeof seed==='number' ? seed : [...String(seed)].reduce((n,v)=>Math.imul(n,31)+v.charCodeAt(0),17)),placements=[[],[],[]];
  // Broad irregular belts leave the central north sightline open near the
  // base, then gather into overlapping, varied stands beyond the lawn.
  for(let stand=0;stand<58;stand++) {
    const angle=rand()*TAU, distance=108+rand()*235;
    const cx=Math.sin(angle)*distance,cz=-Math.cos(angle)*distance;
    const spread=13+rand()*29;
    const count=9+Math.floor(rand()*12);
    for(let i=0;i<count;i++) {
      const a=rand()*TAU,r=spread*Math.sqrt(rand());
      const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r*.83;
      const d=Math.hypot(x,z);
      if(d<78||d>365||inEstate(x,z)||Math.abs(x)<10&&z<0&&-z<82)continue;
      const slope=(rand()-.5)*.12;
      const type=d<172?(rand()<.78?0:1):(rand()<.57?0:rand()<.74?1:2);
      const scale=type===0?lerp(3.5,7.7,rand()):type===1?lerp(3.2,6.3,rand()):lerp(3,5.6,rand());
      placements[type].push({x,y:heightAt(x,z,seed)-.16,z,yaw:rand()*TAU,
        scale:scale*(1-Math.max(0,d-275)*.00125),tint:.89+rand()*.2+slope});
    }
  }
  placements.forEach((items,type)=>placeSpecies(group,type,items));
  group.userData.stats={stands:58,trees:placements.reduce((n,p)=>n+p.length,0),species:3};
  return group;
}

export { speciesGeometry };
