import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addAlpineGrove, speciesGeometry } from '../src/scene/alpine-grove.js';
import { addLandingLandscape } from '../src/scene/earth-moon-terrain.js';

const checks=[];
function check(name,fn){fn();checks.push(name);}

const ground=(x,z)=>12+Math.sin(x*.009)*22+Math.cos(z*.007)*17;
const grove=addAlpineGrove(8123,ground,()=>.5);
check('three instanced alpine species',()=>{
  assert.equal(grove.children.length,3);
  assert.deepEqual(grove.children.map(x=>x.isInstancedMesh),[true,true,true]);
  assert.ok(grove.userData.stats.trees>700);
  assert.ok(grove.userData.stats.stands===58);
  assert.ok(grove.children.every(mesh=>mesh.count>20&&mesh.count<500), 'forest remains in three bounded instance batches');
});
check('layered height and color variation',()=>{
  const spans=grove.children.map(mesh=>{ const p=mesh.geometry.attributes.position; let lo=Infinity,hi=-Infinity; for(let i=0;i<p.count;i++){lo=Math.min(lo,p.getY(i));hi=Math.max(hi,p.getY(i));} return hi-lo; });
  assert.ok(spans.every(span=>span>.7));
});
check('organic crowns and valid geometry',()=>{
  for(const mesh of grove.children){
    assert.ok(mesh.geometry.attributes.position.count>100);
    assert.ok(mesh.geometry.attributes.color.count===mesh.geometry.attributes.position.count);
    assert.ok(mesh.geometry.index.count>200);
    assert.ok(mesh.frustumCulled&&mesh.boundingSphere&&Number.isFinite(mesh.boundingSphere.radius));
  }
});
check('no collision or terrain callback mutation',()=>{
  assert.deepEqual(Object.keys(grove.userData),['stats']);
  assert.equal(grove.userData.stats.species,3);
});
check('terrain integration preserves lunar separation',()=>{
  const group=new THREE.Group();
  const mesh=addLandingLandscape(group,'earth',8123,ground,()=>.5,null,{futureOnly:true});
  assert.ok(mesh.userData.forest);
  assert.ok(group.children.some(x=>x.name==='Alpine grove and forest edge'));
  const moonGroup=new THREE.Group();
  addLandingLandscape(moonGroup,'moon',8123,ground,()=>.5,null,{futureOnly:true});
  assert.equal(moonGroup.children.some(x=>x.name==='Alpine grove and forest edge'),false);
});
check('tree geometry remains render-only',()=>{
  const g=speciesGeometry(0);
  assert.ok(g.boundingSphere===null);
  g.computeBoundingSphere();
  assert.ok(Number.isFinite(g.boundingSphere.radius)&&g.boundingSphere.radius>0);
});

const report={result:'PASS',checks,stats:grove.userData.stats,utc:new Date().toISOString()};
process.stdout.write(JSON.stringify(report)+'\n');
