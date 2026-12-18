import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {ID,SYSTEM,ROUTE,shell,OUTCROPS,createNativeEffect} from '../../../src/celestial-observers/arr-belt/native.mjs';
const seed=17;
test('shell, removable nose and enclosed cut share exactly twenty-eight boundary vertices',()=>{
 const [body,nose,cut]=shell(seed); const xyz=(g)=>{const a=g.attributes.position;return Array.from({length:a.count},(_,i)=>[a.getX(i),a.getY(i),a.getZ(i)].join(','));};
 const b=new Set(xyz(body)),n=new Set(xyz(nose)),c=xyz(cut); assert.equal(c.length,84);for(let i=0;i<c.length;i+=3){for(const v of [c[i+1],c[i+2]])assert(b.has(v)&&n.has(v));}
 [body,nose,cut].forEach(g=>g.dispose());
});
test('wrong route/neighbor refused; toggle replaces mesh in body; close restores and reopen resets',()=>{
 const body=new T.Group(),stock=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),460);body.add(stock);body.userData.rockInst=stock;
 const args={body,id:ID,systemId:SYSTEM,route:ROUTE,radius:1700};for(const bad of [{id:'arr-toxic'},{systemId:'impostor'},{route:'telescope:arr-belt'},{radius:1540}])assert.equal(createNativeEffect({...args,...bad}),null);
 const study=createNativeEffect(args);assert.equal(createNativeEffect(args),null); const field=body.children[1],rock=field.children[0];
 assert.equal(study.getReadout().exposedFaces,0);assert.equal(rock.children[1].visible,true);assert.equal(study.toggle().exposedFaces,OUTCROPS.length);
 assert.equal(rock.children[1].visible,false);assert.equal(rock.children[2].visible,true);study.dispose();study.dispose();assert.deepEqual(body.children,[stock]);assert.equal(study.toggle(),null);
 const resumed=createNativeEffect(args);assert.equal(resumed.getReadout().mode,0);resumed.dispose();
});
import {breccia} from '../../../src/celestial-observers/arr-belt/native.mjs';
import {quarryPass} from '../../../src/celestial-observers/arr-belt/camera.mjs';
test('embedded angular fragments have relieved geometry, repeatable sparse palettes and varied areas',()=>{
 const g=breccia(17),h=breccia(17),v=g.attributes.position,c=g.attributes.color;
 assert.deepEqual(v.array,h.attributes.position.array);assert(g.userData.clasts>20);g.computeBoundingBox();
 assert(g.boundingBox.max.z-g.boundingBox.min.z>.10);
 const colors=new Set();for(let i=0;i<c.count;i++)colors.add(c.getX(i));
 assert(colors.size>22);g.dispose();h.dispose();
});
test('survey watches one inertial site continuously, retains actual stock craft trajectory',()=>{
 const spec={id:ID,pos:[0,14,-260]},ctx={systemId:SYSTEM,THREE:T},orig={shipWorld:new T.Vector3(3,1,7),fwdWorld:new T.Vector3(0,0,1)};
 let prev,dist=[];for(let i=0;i<=120;i++){const pose=quarryPass(spec,i/120,ctx,orig);
 assert.equal(pose.shipWorld,orig.shipWorld);assert.equal(pose.fwdWorld,orig.fwdWorld);
 if(prev)assert(pose.camWorld.distanceTo(prev.camWorld)<4.0);
 dist.push(pose.camWorld.distanceTo(pose.lookWorld));prev=pose;}
 assert(Math.max(...dist)/Math.min(...dist)>2.4);assert.equal(quarryPass({id:'arr-desert'},.3,ctx,orig),null);
});
import {fitClosePass, CLOSE_INDEX} from '../../../src/celestial-observers/arr-belt/close-pass.mjs';
test('index 12 keeps its parent orbit; 459 untouched stock transforms; disposal restores exact bytes',()=>{
 const stock=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial(),460);
 assert.equal(fitClosePass(stock),null);
 stock.setMatrixAt(CLOSE_INDEX,new T.Matrix4().compose(new T.Vector3(1636.57675,26.84067,440.28317),new T.Quaternion(),new T.Vector3(9,8,8)));
 const saved=stock.instanceMatrix.array.slice(),v=fitClosePass(stock);assert(v);
 assert.equal(v.chip.parent,stock);assert.equal(v.chip.position.y,Math.fround(26.84067)-46);assert(v.chip.material.uniforms.key.value.length()>.99);
 for(let i=0;i<460;i++)if(i!==CLOSE_INDEX)assert.deepEqual(stock.instanceMatrix.array.slice(i*16,(i+1)*16),saved.slice(i*16,(i+1)*16));
 v.dispose();assert.equal(stock.children.length,0);assert.deepEqual(stock.instanceMatrix.array,saved);
 stock.material.dispose();stock.geometry.dispose();stock.dispose();
});
