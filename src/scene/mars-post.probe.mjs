import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createSurvey} from '../aurora-survey.js';
import {createSurfaceObstacles} from '../aurora-motion.js';
import {terrainHeight} from '../world-data.js';
import {createExpeditionStation} from './expedition-station.js';
import {MARS_PRESSURE_LIGHT} from './mars-post.js';
import {createAuroraField} from './aurora-field.js';
import {createSurfaceWildlife} from './surface-wildlife.js';
import {getExpeditionBiome} from './surface-expedition.js';

const target=(id,systemId='sol',procedural=false,isMoon=false)=>({id,systemId,procedural,isMoon,seed:'ATLAS-7:'+id});
const realMars={...target('mars')};
const canonical=t=>!t.procedural&&!t.isMoon&&t.id==='mars'&&t.systemId==='sol';
const sceneSrc=readFileSync(new URL('../scene.js',import.meta.url),'utf8');
assert.match(sceneSrc,/const isMars = !target\?\.procedural && !target\?\.isMoon.*=== 'mars'[\s\S]{0,140}=== 'sol'/);
assert.match(sceneSrc,/createAuroraField\(this.seed,[^\n]+\{\s*mars:isMars, markedPad:Boolean\(world\), terrain:genuineMars\?terrain:null, station:colonyBase.userData,/);
assert.match(sceneSrc,/createExpeditionStation\(this.seed,[^\n]+\{ mars: isMars \}\)/);
const setup=(t, enabled)=>{
 const survey=createSurvey(t,new Set()), sc=new THREE.Scene(), ship=new THREE.Group();
 const env=canonical(t), biome=getExpeditionBiome(t.seed,env);
 const terrain=(x,z)=>terrainHeight(x,z,t.seed);
 ship.userData.animate=()=>{};
 const field=createAuroraField(t.seed,terrainHeight,survey.sites,ship,()=>()=>{},sc,{mars:enabled});
 const base=createExpeditionStation(t.seed,terrainHeight,biome,{mars:enabled});
 const wildlife=createSurfaceWildlife(t.seed,biome,terrainHeight);
 const active={...survey,navigate:null,scan:.53,step:2};
 function pose(t,reduce=false){
   const player={x:4.3,z:-6.8,altitude:0,flying:false};
   field.update(active,player,t,.016,reduce);base.userData.update(t,0);
   field.group.updateMatrixWorld(true);
 }
 pose(0,true);
 return {base,field, wildlife,survey,sc,pose,terrain};
};
const shape=(n)=>JSON.stringify(n?.toJSON().object.children?.map(k=>[k.name,k.type,k.matrix])??[]);
const obs=e=>createSurfaceObstacles(e.terrain,{stationObstacles:e.base.userData.obstacles,sites:e.survey.sites});
const tally=(root)=>{let part=0,tri=0;root.traverse(n=>{if(!n.isMesh)return;part++;const g=n.geometry;
 tri+=(g.index?.count??g.attributes.position.count)/3*(n.isInstancedMesh?n.count:1);});
 return {part,tri};};
const a=setup(realMars,false),b=setup(realMars,true);
assert.deepEqual(a.survey.sites,b.survey.sites,'no renamed, shifted or additional missions');
assert.deepEqual(a.base.userData.stationAnchor,b.base.userData.stationAnchor);
assert.deepEqual(a.base.userData.wingAnchor,b.base.userData.wingAnchor);
assert.deepEqual(a.base.userData.obstacles,b.base.userData.obstacles);
assert.deepEqual(obs(a),obs(b),'the actual player collision circles and height ranges are untouched');
assert.equal(shape(a.base.getObjectByName('Research wing')),shape(b.base.getObjectByName('Research wing')));
assert.equal(shape(a.wildlife.group),shape(b.wildlife.group),'the peripheral patrol is not the task unit');
const station=b.base.getObjectByName('Mars / sealed ecology operations');
assert.ok(station.getObjectByName('A / recessed EVA pressure transition'));
assert.ok(station.getObjectByName('G / daylight crop loop'));
const greenhouse=station.getObjectByName('Shield glazing');
const workWindow=station.getObjectByName('Shielded work glazing');
assert.ok(greenhouse && workWindow,'the two occupied bays have protected glazing');
const translucent=[];
station.traverse(n=>{if(n.isMesh && n.material.transparent)translucent.push(n);});
assert.deepEqual(translucent.map(o=>o.name).sort(),[
 'Civilian daylight field / glancing edge','Crew daylight collector','Crop daylight collector',
 'Shield glazing','Shielded work glazing',
]);
assert.ok(translucent.every(n=>n.material.opacity<=.23&&!n.material.depthWrite));
const windowArea=[greenhouse,workWindow].reduce((sum,n)=>sum+n.geometry.parameters.width*n.geometry.parameters.height,0);
assert.ok(windowArea>4.60&&windowArea<5.20);
const edge=station.getObjectByName('Civilian daylight field / glancing edge');
assert.ok(edge.geometry.attributes.position.count<130&&edge.geometry.index.count<=456);
assert.equal(edge.geometry.attributes.color.itemSize,4);
for(const c of ['Crew day','Crop day']){
 const upper=translucent.find(n=>n.name.startsWith(c));
 const lower=c.startsWith('Crop')?greenhouse:workWindow;
 assert.ok(upper.rotation.x<-.4);
 const upperBox=new THREE.Box3().setFromObject(upper);
 const lowerBox=new THREE.Box3().setFromObject(lower);
 assert.ok(upperBox.min.y>lowerBox.max.y,'daylight intake must not stack on view glass');
}
assert.ok(station.getObjectByName('Folded communal work ledge'));
assert.equal(station.getObjectByName('Crop loop / clustered biomass').count,24);
assert.equal(station.getObjectByName('Crop loop / new leaf tips').count,24);
assert.ok(station.getObjectByName('Pale inclined daylight reflector').material.roughness>.7);
const shellBox=new THREE.Box3().setFromObject(station);
const fieldBox=new THREE.Box3().setFromObject(edge);
assert.ok(fieldBox.max.y<shellBox.max.y && fieldBox.min.y>shellBox.min.y);
const door=station.getObjectByName('Dust pocket shell');
const facX=(n)=>{const x=n.position.x+n.parent.position.x;const w=n.geometry.parameters.width;return [x-w*.5,x+w*.5];};
assert.ok(facX(workWindow)[1]<facX(door)[0] && facX(door)[1]<facX(greenhouse)[0]);
assert.ok(facX(greenhouse)[1]<facX(station.getObjectByName('Service eye / robotic access only'))[0]);
const lamp=b.base.getObjectByName('Protected pressure-status line');
for(const [power,color] of [[0,MARS_PRESSURE_LIGHT.standby],[1,MARS_PRESSURE_LIGHT.active]]){
 b.base.userData.update(0,power);assert.equal(lamp.material.color.getHex(),color);
}
const support=b.base.getObjectByName('Tapered pier');
assert.notEqual(support.material[0].color.getHex(),a.base.getObjectByName('Tapered pier').material[0].color.getHex());
assert.ok(support.material.every(m=>m.roughness>.7&&!m.transparent));
const wingLivery=base=>{const mats=[];base.getObjectByName('Research wing').traverse(n=>{
 if(n.isMesh) mats.push((Array.isArray(n.material)?n.material:[n.material]).map(m=>[m.color?.getHex(),m.roughness,m.metalness,m.opacity]));
});return mats;};
assert.deepEqual(wingLivery(a.base),wingLivery(b.base),'the shared family wing palette remains exact');
const y=new THREE.Box3().setFromObject(station);
assert.ok(y.min.y-b.base.userData.stationAnchor.ground>=2.68);
assert.ok(y.max.y-b.base.userData.stationAnchor.ground<4.75);
const throat=b.base.getObjectByName('Sealed subsurface connector');
const post=throat.getWorldPosition(new THREE.Vector3());
const existingPier=b.base.userData.obstacles.find(o=>o.kind==='station-pier'&&Math.hypot(o.x-post.x,o.z-post.z)<.001);
assert.ok(existingPier,'connector must use the existing rear support collision circle');
const attrNames=['position'];
throat.traverse(n=>{
 if(!n.isMesh)return;
 for(const name of attrNames){
   const a=n.geometry.attributes[name];
   const p=new THREE.Vector3();
   for(let i=0;i<a.count;i++){
     n.localToWorld(p.fromBufferAttribute(a,i));
     assert.ok(Math.hypot(p.x-post.x,p.z-post.z)<existingPier.r,
       'cladding must not protrude into the original player lane');
   }
 }
});
assert.equal(a.field.group.getObjectByName('aurora-solar-rover'),undefined,'legacy field rover removed');
assert.equal(b.field.group.getObjectByName('aurora-solar-rover'),undefined,'legacy field rover removed');
assert.equal(a.field.observationSites.length,2,'Mars survey uses two fixed observation plates');
for(const [i,marker] of a.field.observationSites.entries()){
 const site=a.survey.sites[i+1];
 assert.equal(marker.position.x,site.x);
 assert.equal(marker.position.z,site.z);
 assert.ok(Math.abs(marker.position.y-a.terrain(site.x,site.z))<1e-8,'survey plate rests on terrain');
}
for(const t of [target('earth'),target('moon','sol',false,true),target('mars','proc-orion',true),target('mars','sol',true)]){
 assert.ok(!canonical(t));
 const group=setup(t,false);
 assert.ok(!group.base.getObjectByName('Mars / sealed ecology operations'));
 assert.ok(!group.field.group.children.some(n=>String(n.userData.model).startsWith('MARS station')));
 assert.ok(group.base.getObjectByName('Observatory span upper'));
}
console.log({oldStation:tally(a.base.getObjectByName('Twin arc observatory')),
 newStation:tally(b.base.getObjectByName('Twin arc observatory')),fieldRover:'removed'});
 console.log('PASS · Mars daylight collectors and civilian field within sealed station; exact collision and quest anchors, fixed survey plates and surrounding worlds');

// The service capsule consumes only its original east pier collision
// envelope. All vegetation stays inside the closed geometry.
const nursery=b.base.getObjectByName('Mars / N1 sealed nursery & survey service');
assert.ok(nursery,'native visible nursery at the main Mars station');
const center=nursery.getWorldPosition(new THREE.Vector3());
const pier=b.base.userData.obstacles.find(o=>o.kind==='station-pier'&&Math.hypot(o.x-center.x,o.z-center.z)<.001);
assert.ok(pier && pier.r===.96);
assert.ok(center.x-pier.r>10.9,'the structure is outside the closed airlock route on the opposite side');
const forward=new THREE.Vector3(0,0,1).applyQuaternion(nursery.getWorldQuaternion(new THREE.Quaternion()));
const sampleSite=b.survey.sites.find(site=>site.type==='warden');
const sampleDirection=new THREE.Vector3(sampleSite.x-center.x,0,sampleSite.z-center.z).normalize();
assert.ok(forward.dot(sampleDirection)>.999,'nursery still faces the sample site');
const fieldCourt=nursery.getObjectByName('Civilian forming edge / closed crop court');
assert.ok(fieldCourt.material.transparent&&fieldCourt.material.depthTest&&!fieldCourt.material.depthWrite&&fieldCourt.material.forceSinglePass);
const falloff=fieldCourt.geometry.getAttribute('color');
assert.equal(falloff.itemSize,4);
assert.ok(Math.max(...Array.from({length:falloff.count},(_,i)=>falloff.getW(i)))*fieldCourt.material.opacity<.06);
const shader={vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader};
fieldCourt.material.onBeforeCompile(shader);
assert.match(shader.vertexShader,/vFieldNormal=mat3\(modelMatrix\)\*normal/);
assert.match(shader.fragmentShader,/diffuseColor\.a\*=mix\(\.38,1\.9,grazing\)/);
assert.equal(nursery.userData.growingPositions,36);
assert.ok(!nursery.getObjectByName('Single low-reflection viewing pane'));
assert.ok(nursery.getObjectByName('Closed pressure-backup spine'));
const plantSamples=[];
let raisedTriangles=0,datumCount=0,minCourtX=1e6,cultivarDraws=0;
const localM=new THREE.Matrix4(),vector=new THREE.Vector3();
nursery.updateWorldMatrix(true,true);
nursery.traverse(m=>{
 if(!m.isMesh)return;
 const vertices=m.geometry.getAttribute('position');
 if(m.name.startsWith('Flush')){
  datumCount++;
  for(let i=0;i<vertices.count;i++){
   m.localToWorld(vector.fromBufferAttribute(vertices,i));
   assert.ok(Math.abs(vector.y-b.terrain(vector.x,vector.z)-m.userData.surfaceOffset)<2e-6,'terrain-conformed finish');
   minCourtX=Math.min(minCourtX,vector.x);
  }
  const ray=new THREE.Raycaster(m.localToWorld(new THREE.Vector3(.04,4,1.14)),new THREE.Vector3(0,-1,0));
  if(m.name.includes('berth'))assert.ok(ray.intersectObject(m).length>0,'correctly oriented ground face');
  return;
 }
 raisedTriangles+=(m.geometry.index?.count??vertices.count)/3*(m.count||1);
 if(m.isInstancedMesh)cultivarDraws++;
 for(let instance=0;instance<(m.isInstancedMesh?m.count:1);instance++){
  if(m.isInstancedMesh)m.getMatrixAt(instance,localM);
  for(let i=0;i<vertices.count;i++){
   vector.fromBufferAttribute(vertices,i);
   if(m.isInstancedMesh)vector.applyMatrix4(localM);
   m.localToWorld(vector);
   assert.ok(Math.hypot(vector.x-center.x,vector.z-center.z)<pier.r-.004,'all raised geometry is in existing pier footprint');
   assert.ok(vector.y<=pier.yMax+.001 && vector.y>=pier.yMin-.001);
   if(m.name.startsWith('Nursery /')){
    nursery.worldToLocal(vector);
    const h=(vector.y-.49)/1.84, belly=Math.sin(Math.PI*h);
    const rx=.602+.083*belly,rz=.143+.060*belly;
    const enclosure=(Math.abs(vector.x)/rx)**(2/.84)+(Math.abs(vector.z-.613)/rz)**(2/.84);
    assert.ok(h>=0&&h<=1&&enclosure<.98,'all plant geometry stays in the forming field: '+enclosure);
    assert.ok(vector.z>.438,'no leaf placed behind the original loadbearing pier');
   }
  }
  if(m.name.startsWith('Nursery /'))
   plantSamples.push(new THREE.Vector3().setFromMatrixPosition(localM).toArray());
 }
});
assert.equal(datumCount,9);
assert.ok(minCourtX>10.5, 'no visual court intrusion into the airlock approach side');
assert.equal(cultivarDraws,3);
assert.equal(plantSamples.length,192,'36 growing stations, every leaf populated');
assert.equal(new Set(plantSamples.map(p=>p.join(','))).size,192);
assert.ok(raisedTriangles<6200,'field and four-shelf geometry budget: '+raisedTriangles);
for(const name of ['Reclaimed-water sealed side reserve','Water return / physical bypass manifold',
 'Material replenishment slot','Flush survey pickup / charging berth','Flush sheltered equipment run'])
 assert.ok(nursery.getObjectByName(name),name);

for(const t of [target('earth'),target('moon','sol',false,true),target('mars','proc-orion',true),target('mars','sol',true)]){
 assert.ok(!setup(t,false).base.getObjectByName(nursery.name));
}
console.log('PASS · exact east-pier envelope, four terraces/192 protected leaves, terrain-conforming service court and utility fixtures; no field rover, fixed survey plates and no route changes');
