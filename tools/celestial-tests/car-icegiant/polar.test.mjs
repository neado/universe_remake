import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {exact,ID,SYSTEM,frame,viewGain,pose,VIEWS,SOURCES,BOUNDARY} from '../../../src/celestial-observers/car-icegiant/model.js';
import {buildCarinaPolar} from '../../../src/celestial-observers/car-icegiant/globe.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM), spec=sys.wonders.find(w=>w.id===ID);
const star=new T.Vector3(...sys.starPos),center=new T.Vector3(...spec.pos),lit=star.clone().sub(center);
test('exact only, old Imperial Azure and generic Carina other material/route are not aliased',()=>{
 assert(exact(SYSTEM,spec));assert(!exact('imperial-core',spec));
 for(const d of [{id:'imp-icegiant'},{id:'car-gas'},{planetType:'gas'},{ring:false},{parentId:'car-gas'},{procedural:true}])assert(!exact(SYSTEM,{...spec,...d}));
 const id=STAR_SYSTEMS[0].wonders.find(w=>w.id==='imp-icegiant'), ctx={THREE:T,systemId:SYSTEM,starPos:sys.starPos,wonders:[]};
 assert(sampleBodyShowcase(spec,.25,ctx).carinaPolar);
 assert(!sampleBodyShowcase(sys.wonders.find(w=>w.id==='car-comet'),.25,ctx).carinaPolar);
 assert(sampleBodyShowcase(id,.25,{...ctx,systemId:'imperial-core'}).outerAzure);
 assert(SOURCES.length===3&&/虚构/.test(spec.kind)&&/不是原始数据/.test(BOUNDARY));
});
test('southern pole receives grazing light and photometric reference removes only emission-angle loss',()=>{
 for(const v of [lit,new T.Vector3(0,1,0),new T.Vector3()]){
  const {x,north,z,sun}=frame(T,v);
  assert(Math.abs(x.dot(north))<1e-12&&x.clone().cross(north).dot(z)>.99999);
  assert(sun.dot(north)<-.3&&sun.dot(x)>.9);
 }
 assert(viewGain(.25,'natural')>.45&&viewGain(.25,'natural')<.55);
 assert(viewGain(.25,'normalized')===viewGain(1,'natural'));
 assert(viewGain(0,'natural')>0&&viewGain(.25,'natural')<viewGain(.75,'natural'));
 const {group,update}=buildCarinaPolar(T,spec,star), o=group.userData.carinaPolar;
 const mesh=o.body, ring=o.ring, original=mesh.material.uniforms.uSunLocal.value.clone();
 assert(o.setMode('normalized')&&o.body.material.uniforms.uCarinaViewing.value===1);
 assert(o.ring===ring&&o.body===mesh&&o.body.material.uniforms.uSunLocal.value.equals(original));
 assert(o.setMode('natural')&&o.body.material.uniforms.uCarinaViewing.value===0);assert(!o.setMode('other'));
 update(1,new T.Vector3(.9,.2,-.3));
 assert(o.body.material.uniforms.uSunLocal.value.distanceTo(original)<1e-12);
});
test('all animated frames clear sphere and same camera follows the exact live moving globe',()=>{
 for(let n=0;n<=100;n++){
  const q=pose(T,center,lit,spec.radius,n/100);
  assert(q.camWorld.distanceTo(center)>spec.radius*2.3);
  assert(q.shipWorld.distanceTo(center)>spec.radius*2.0);
 }
 for(const [u] of Object.values(VIEWS)){
  const w=pose(T,center,lit,spec.radius,u,1.56), narrow=pose(T,center,lit,spec.radius,u,.55);
  assert(narrow.camWorld.distanceTo(center)>w.camWorld.distanceTo(center));
 }
 const live=center.clone().add(new T.Vector3(6,22,-3));
 const q=sampleBodyShowcase(spec,.48,{THREE:T,systemId:SYSTEM,starPos:sys.starPos,wonders:[{id:ID,mesh:{position:live}}]});
 assert(q.camWorld.distanceTo(pose(T,live,star.clone().sub(live),spec.radius,.48).camWorld)<1e-9);
});
