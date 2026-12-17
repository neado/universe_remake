import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {ID,SYSTEM,ROUTE,shell,OUTCROPS,createNativeEffect} from '../../../src/celestial-observers/arr-belt/native.mjs';
const seed=17;
test('shell, removable nose and enclosed cut share exactly twenty boundary vertices',()=>{
 const [body,nose,cut]=shell(seed); const xyz=(g)=>{const a=g.attributes.position;return Array.from({length:a.count},(_,i)=>[a.getX(i),a.getY(i),a.getZ(i)].join(','));};
 const b=new Set(xyz(body)),n=new Set(xyz(nose)),c=xyz(cut); assert.equal(c.length,60);for(let i=0;i<c.length;i+=3){for(const v of [c[i+1],c[i+2]])assert(b.has(v)&&n.has(v));}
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
