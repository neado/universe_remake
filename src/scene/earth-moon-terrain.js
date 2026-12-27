import { watershedHeight } from './earth-watershed.js';
import { addEstate, inEstate, estateFootprints } from './earth-estate.js';
import * as THREE from 'three';
import { addAlpineGrove } from './alpine-grove.js';

const { smoothstep, lerp } = THREE.MathUtils;
const tau=2*Math.PI;

// Continue the 380 m playable grid, using every vertex along its four edges.
// No extra collision surface in the walkable area. In the distance only
// silhouettes need fine angular sampling, so radial spacing grows with range.
function skyline(lunar, seed, heightAt, rng) {
  const geometry=new THREE.BufferGeometry();
  const vertices=[], colors=[], indices=[];
  const rock=new THREE.Color(lunar?'#88837e':'#646863');
  const low=new THREE.Color(lunar?'#565352':'#6ea643');
  const peak=new THREE.Color(lunar?'#acaaa4':'#e9eeef');
  const tint=new THREE.Color();
  const noise=Float32Array.from({length:128*128},rng);
  const value=(i,j)=>noise[(i&127)+((j&127)<<7)];
  function sample(x,z) {
    const i=Math.floor(x),j=Math.floor(z),u=smoothstep(x-i,0,1),v=smoothstep(z-j,0,1);
    return lerp(lerp(value(i,j),value(i+1,j),u),lerp(value(i,j+1),value(i+1,j+1),u),v);
  }
  const side=190, row=4*side, rings=34;
  for(let i=0;i<=rings;i++) {
    const f=i/rings, extent=380+(lunar?1820:650)*f**1.68;
    for(let j=0;j<row;j++) {
      const edge=Math.floor(j/side), u=(j%side)*4-380;
      const x0=edge===0?u:edge===1?380:edge===2?-u:-380;
      const z0=edge===0?-380:edge===1?u:edge===2?380:-u;
      const x=x0*extent/380, z=z0*extent/380, d=Math.hypot(x,z);
      const a=sample(x*.0018,z*.0018),b=sample(x*.0046+3,z*.0046+7);
      const c=sample(x*.011+16,z*.011+11),fine=sample(x*.044,z*.044);
      const strength=smoothstep(extent,380,585);
      const ridge=1-Math.abs(2*a-1);
      const base=strength<1 ? heightAt(x,z,seed) : 0;
      const ridgeLine=1060+360*a+220*b;
      let y;
      if(lunar) {
        // Broken, low walls around a mare, with softened ballistic slopes.
        y=6+24*a+13*b+7*c+2*fine
          +(24+82*b+22*c)*Math.exp(-(((d-ridgeLine)/325)**2));
      } else {
        // The far relief continues inside the flight shader. Keep only
        // the foothill apron here so it cannot cover the glacial lake.
        y=watershedHeight(x,7-z)+5*(a-.5)-smoothstep(d,640,960)*230;
      }
      y=lerp(base,y,strength);
      vertices.push(x,y,z);
      tint.copy(low).lerp(rock,smoothstep(y,lunar?0:50,lunar?68:210));
      const frost=lunar ? .25*ridge : smoothstep(y+117*(c-.5)+148*(fine-.5),345,489);
      tint.lerp(peak,frost).multiplyScalar(.71+.23*b+.23*fine);
      colors.push(tint.r,tint.g,tint.b);
      if(i) {
        const k=(i-1)*row+j,l=(i-1)*row+(j+1)%row;
        indices.push(k,l,k+row,l,l+row,k+row);
      }
    }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.99});
  if (!lunar) {
    // Break up the rock faces in world space, independent of the radial mesh.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vTerrain;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nvTerrain=position;');
      shader.fragmentShader=`
        varying vec3 vTerrain;
        float grit(vec2 p){
          vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float rough(vec2 p){
          vec2 i=floor(p),u=fract(p);
          u=u*u*(3.-2.*u);
          return mix(mix(grit(i),grit(i+vec2(1.,0.)),u.x),
            mix(grit(i+vec2(0.,1.)),grit(i+1.),u.x),u.y);
        }
        `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 wall=vTerrain.xz+vTerrain.y*vec2(.43,.38);
        float facets=rough(wall*.033)+.56*rough(wall*.14)+.26*rough(wall*.35);
        float altitude=vTerrain.y+26.*(facets-.72);
        float scree=smoothstep(118.,265.,altitude)*(1.-smoothstep(710.,970.,altitude));
        float snow=smoothstep(1030.,1435.,altitude+92.*(facets-.75));
        float meadow=smoothstep(56.,205.,altitude);
        vec3 turf=mix(vec3(.105,.205,.091),vec3(.265,.344,.136),
          smoothstep(.42,1.18,facets+rough(wall*.01)*.45));
        vec3 stone=mix(vec3(.235,.254,.246),vec3(.405,.425,.418),
          smoothstep(.43,1.25,facets));
        vec3 alpine=mix(turf,stone,scree);
        alpine=mix(alpine,vec3(.82,.856,.868),snow);
        alpine*=.83+.22*facets;
        diffuseColor.rgb=mix(vec3(.068,.118,.064),alpine,meadow);
        // Blend the skirt into the ray-cast valley well before its last ring.
        diffuseColor.a*=1.-smoothstep(384.,701.,max(abs(vTerrain.x),abs(vTerrain.z)));
        `);
    };
  }
  const mesh=new THREE.Mesh(geometry,m);
  mesh.name=lunar?'Mare rim':'Alpine watershed';
  return mesh;
}

// Keep the same seeded forest and contact shadows. Each cell can be culled
// as a whole and can resolve its crown at the local eye distance.
function forestCells(source) {
  const forest=new THREE.Group(), cells=new Map();
  forest.name='Subalpine forest';
  const matrix=new THREE.Matrix4(), tint=new THREE.Color();
  for(let i=0;i<source.count;i++) {
    source.getMatrixAt(i,matrix);
    const e=matrix.elements;
    const key=Math.floor((e[12]+375)/150)+5*Math.floor((e[14]+375)/150);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(i);
  }
  for(const indices of cells.values()) {
    // Draw ranges are local, attributes and their GPU buffers are shared.
    const geometry=new THREE.BufferGeometry();
    for(const [key,attribute] of Object.entries(source.geometry.attributes))geometry.setAttribute(key,attribute);
    geometry.setIndex(source.geometry.index);
    const cell=new THREE.InstancedMesh(geometry,source.material,indices.length);
    indices.forEach((index,i)=>{
      source.getMatrixAt(index,matrix);
      source.getColorAt(index,tint);
      cell.setMatrixAt(i,matrix);
      cell.setColorAt(i,tint);
    });
    cell.computeBoundingSphere();
    cell.receiveShadow=true;
    forest.add(cell);
  }
  forest.userData.resolveCrowns=(x,y,z)=>{
    for(const cell of forest.children) {
      const {center,radius}=cell.boundingSphere;
      const distance=Math.hypot(x-center.x,y-center.y,z-center.z)-radius*.62;
      const sprays=Math.round(83-63*smoothstep(distance,42,320)-9*smoothstep(distance,320,650));
      cell.geometry.setDrawRange(0,18+sprays*9);
    }
  };
  return forest;
}

// A tapered trunk and uneven whorls of boughs share an instanced mesh.
function conifers(seed,heightAt,rng,terrain,grove) {
  const positions=[],colors=[];
  const bark=new THREE.Color('#493628'), leaf=new THREE.Color('#297548');
  function point(a,y,r,tint,gain) {
    positions.push(Math.cos(a)*r,y,Math.sin(a)*r);
    colors.push(tint.r*gain,tint.g*gain,tint.b*gain);
  }
  for(let j=0;j<6;j++) {
    point(tau*j/6,-.16,.022,bark,.77);
    point(0,.98,0,bark,1);
    point(tau*(j+1)/6,-.16,.022,bark,.93);
  }
  // Each branch fans out from a raised spine to two smaller sprays.
  for(let j=0;j<83;j++){
    const t=j/83,a=2.39996*j;
    const r=(.048+.179*(1-t)**.81)*(.66+.46*rng());
    const y=.127+.808*t+.029*rng();
    const gain=(.57+1.22*t)*(.78+.41*rng());
    for(const sign of [-1,1]){
      point(a,y+.063,0,leaf,gain*.48);
      point(a+sign*.58,y-.054,r*.64,leaf,gain*.72);
      point(a,y-.031,r,leaf,gain*1.4);
    }
    point(a-.34,y-.046,r*.49,leaf,gain*.81);
    point(a,y+.035,r*.62,leaf,gain*1.68);
    point(a+.38,y-.065,r*.82,leaf,gain*.98);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  // The first sprays in the old buffer were all at the foot of the tree.
  // Distribute a prefix over its whole crown, keeping every original
  // vertex and seed. Height now controls the submitted index count.
  const order=Array.from({length:18},(_,i)=>i);
  for(let j=0;j<83;j++){
    const start=18+9*((j*32)%83);
    for(let k=0;k<9;k++)order.push(start+k);
  }
  g.setIndex(order);
  const trees=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.98,side:THREE.DoubleSide,
  }),1900);
  trees.material.forceSinglePass=true;
  // Store canopy occlusion in world space so a moving landing grid does
  // not drag the shade along with the player. The terrain owns the map.
  const size=768,shade=new Uint8Array(size*size);
  function shadow(x,z,radius) {
    const u=x+size/2,v=z+size/2;
    for(let j=Math.max(0,Math.floor(v-radius));j<Math.min(size,v+radius);j++)
      for(let i=Math.max(0,Math.floor(u-radius));i<Math.min(size,u+radius);i++){
        const w=1-((i+.5-u)**2+(j+.5-v)**2)/(radius*radius);
        if(w>0)shade[j*size+i]=Math.min(255,shade[j*size+i]+210*w*w);
      }
  }
  const transform=new THREE.Object3D(), tint=new THREE.Color();
  let count=0;
  for(let i=0;i<74;i++) {
    const angle=tau*rng(),distance=68+254*rng();
    const cx=Math.sin(angle)*distance,cz=Math.cos(angle)*distance;
    const hue=rng(),extent=14+44*rng();
    for(let k=0;k<25;k++) {
      const a=tau*rng(),r=extent*rng()**.66;
      const x=cx+r*Math.sin(a),z=cz+r*Math.cos(a);
      if(Math.hypot(x,z)<53 || inEstate(x,z) || Math.max(Math.abs(x),Math.abs(z))>367)continue;
      if(z<0 && Math.abs(x)<16 && -z<95)continue;
      const h=2.7+8*rng()**1.4, w=h*(.86+.74*rng());
      shadow(x,z,1.76+w*.46);
      transform.position.set(x,heightAt(x,z,seed)-.35,z);
      transform.rotation.set(.055*(rng()-.5),tau*rng(),.09*(rng()-.5));
      transform.scale.set(w,h,w);
      transform.updateMatrix();
      trees.setMatrixAt(count,transform.matrix);
      trees.setColorAt(count,tint.setRGB(.58+2.94*hue,.71+.47*hue+.23*rng(),1.04-.49*hue));
      count++;
    }
  }
  trees.count=count;
  if(terrain){
    // The farm is outside the moving high-resolution shadow camera.
    // Ground its structures in the same contact mask as the distant forest.
    for(const [x,z,r] of estateFootprints())shadow(x,z,r*1.46+1.35);
    const pose=new THREE.Matrix4();
    for(const trees of grove.children) for(let i=0;i<trees.count;i++) {
      trees.getMatrixAt(i,pose);
      const e=pose.elements;
      shadow(e[12],e[14],.68+Math.abs(e[5])*.3);
    }
    const tex=new THREE.DataTexture(shade,size,size,THREE.RedFormat);
    tex.minFilter=tex.magFilter=THREE.LinearFilter;
    tex.needsUpdate=true;
    terrain.material.map=tex;
  }
  return forestCells(trees);
}

export function addLandingLandscape(group,world,seed,heightAt,rng,terrain,{futureOnly=false}={}) {
  const lunar=world==='moon';
  const distant=skyline(lunar,seed,heightAt,rng);
  group.add(distant);
  if (!lunar) {
    const grove=addAlpineGrove(seed,heightAt);
    const forest=conifers(seed,heightAt,rng,terrain,grove);
    group.add(forest,grove);
    distant.userData.forest=forest;
    if (!futureOnly) distant.userData.rotor=addEstate(group,(x,z)=>heightAt(x,z,seed));
  }
  return distant;
}
