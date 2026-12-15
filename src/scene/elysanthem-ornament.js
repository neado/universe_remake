import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skiffPetalFrame, skiffSweep, skiffStar } from './elysanthem-skiff.js';
import { createElysanthemCeramic, createElysanthemColdPearl, createElysanthemGoldTrim } from './elysanthem-palette.js';

export function createElysanthemStar() {
  const core = new THREE.Mesh(skiffStar(), new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  core.name = 'Elysanthem suspended star';
  return core;
}

// Use the skiff's ribbon sections, undoing their tilt over the hull for a
// frontal mount. Bake the three copies together per finish, not per petal.
export function createElysanthemCrest() {
  const crest = new THREE.Group();
  crest.name = 'Elysanthem crest';
  const pearl = createElysanthemCeramic();
  const steel = createElysanthemColdPearl();
  const gold = createElysanthemGoldTrim();
  const skins = [[],[]], edging = [];
  const project = p => new THREE.Vector3(p.x * .425, p.y * .775, (p.z + .88 * p.y) * .52);
  const n = 24;
  for (let i=0; i<3; i++) for (let layer=0; layer<2; layer++) {
    const frames = Array.from({length:n+1},(_,j)=>skiffPetalFrame(i,layer,j/n));
    skins[layer].push(skiffSweep(n,8,(t,a)=>{
      const f = frames[Math.round(t*n)];
      return project(f.center.clone().addScaledVector(f.across, f.width * Math.cos(a))
        .addScaledVector(f.normal, f.thickness * Math.sin(a)));
    }));
    if (!layer) for (const edge of [-1,1]) {
      const outline = frames.map(f=>project(f.center.clone().addScaledVector(f.across,edge*f.width)));
      edging.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline),n,.014,5,false));
    }
  }
  for (const [parts,material] of [[skins[0],pearl],[skins[1],steel],[edging,gold]]) {
    const mesh = new THREE.Mesh(mergeGeometries(parts),material);
    mesh.name = material === gold ? 'Champagne edging' : 'Crescent vanes';
    crest.add(mesh);
    for (const part of parts) part.dispose();
  }
  const core = createElysanthemStar();
  core.scale.setScalar(.52);
  core.rotation.set(.16,.34,0);
  crest.add(core);
  crest.userData.core = core;
  return crest;
}
