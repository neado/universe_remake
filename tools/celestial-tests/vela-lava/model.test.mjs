import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,SphereGeometry,Vector3,MeshBasicMaterial} from 'three';
import {plateAt,ages,coolingScale,opening} from '../../../src/celestial-observers/vela-lava/model.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/vela-lava/native.mjs';
import {drawHeldVela} from '../../../src/celestial-observers/vela-lava/hold.mjs';
test('two cooling snapshots share geography but constrict the openings',()=>{
 let fresh=0,aged=0;
 for(let i=0;i<2400;i++){const y=1-(2*i+1)/2400,r=Math.sqrt(1-y*y),a=2.39996*i;
 const v=plateAt(r*Math.cos(a),y,r*Math.sin(a));fresh+=v.distance<opening(0,v.basin);aged+=v.distance<opening(1,v.basin);}
 assert(fresh>aged*2 && aged>0);assert.equal(coolingScale(ages[1])/coolingScale(ages[0]),4);
});
test('mount only on matching mesh + current route, toggle uniforms, dispose and reopen',()=>{
 const body=new Group();body.userData.sunDir=new Vector3(1,0,0);
 const planetBody=new Mesh(new SphereGeometry(12.8),new MeshBasicMaterial());body.add(planetBody);body.userData.planetBody=planetBody;
 const cfg={body,id:'vela-lava',systemId:'vela-pulsar',route:'deep-approach:vela-lava',radius:12.8};
 for(const wrong of [{id:'vela-ice'},{systemId:'ancient-gate'},{route:'deep-approach:vela-toxic'},{radius:0}])assert.equal(createNativeEffect({...cfg,...wrong}),null);
 const m=createNativeEffect(cfg);assert(m);assert.equal(createNativeEffect(cfg),m);
 const s=body.children.find(c=>c!==planetBody);assert(s.material.isShaderMaterial&&s.geometry.attributes.plate.count>10000);
 const defaultR=m.getReadout().benchRadiusUnits;assert.equal(m.getReadout().mode,0);m.toggle();assert(m.getReadout().benchRadiusUnits>defaultR);m.resetDefault();assert.equal(m.getReadout().benchRadiusUnits,defaultR);m.toggle();assert.equal(s.material.uniforms.ageMode.value,1);
 assert(!m.setMode(2));m.dispose();assert.equal(body.children.length,1);assert.equal(m.getReadout(),null);
 const n=createNativeEffect(cfg);assert.equal(n.getReadout().mode,0);n.dispose();
});
test('only hold the expressly targeted dwell; advance when scrub or exit',()=>{
 const d={bodyId:'vela-lava',systemId:'vela-pulsar',u:.48,active:true,paused:true};
 const s={currentSystemId:d.systemId,wonderDive:d,nativeObservationHold:{dive:d},warpState:'idle',clock:{elapsedTime:1,getDelta(){this.elapsedTime++}},renderSnapshotFrame:()=>true};
 assert(!drawHeldVela(s));assert(drawHeldVela(s));assert.equal(s.clock.elapsedTime,1);d.u=.5;assert(!drawHeldVela(s));d.bodyId='vela-comet';assert(!drawHeldVela(s));
});

import {relief,spine} from '../../../src/celestial-observers/vela-lava/terrain.mjs';
test('local eruptive provinces leave cold plains, lift a bed at the reversible lip',()=>{
let hot=0,total=0;for(let lat=-1.45;lat<1.46;lat+=.052)for(let lon=-3.1;lon<3.13;lon+=.041){const f=relief(lon,lat);hot+=f.dist<.96?1:0; total++;assert(f.bed>0 && f.bed+f.lid<.1)}assert(hot/total>.007 && hot/total<.08);const f=relief(.5,spine(.5)); assert(f.lid>.01 && f.dist<.30); assert.equal(relief(2.2,0).lid,0);
});
