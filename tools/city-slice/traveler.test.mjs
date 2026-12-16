import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync,readFileSync } from 'node:fs';
import { Box3,Raycaster,Vector3 } from 'three';
import { approachTravelerYaw, createCityTraveler,TRAVELER_HEIGHT,travelerStride,CIVIC_GRIP,CIVIC_NANO_TINT } from './traveler.mjs';

test('integrated civilian uniform has human proportions without a backpack or helmet',()=>{
 const {root}=createCityTraveler(),bounds=new Box3().setFromObject(root);
 const hair=new Box3().setFromObject(root.getObjectByName('LayeredBlondeLob'));
 assert.equal(root.userData.travelerConcept,'adult-blonde-civic');
 assert(hair.min.y<1.48&&hair.max.y>1.71,'layered hair has its own long silhouette');
 const ext=bounds.getSize(new Vector3());
 assert(Math.abs(ext.y-TRAVELER_HEIGHT)<.028);
 assert(ext.x>=.38&&ext.x<=.58,'shoulder width remains human scale');
 assert(new Box3().setFromObject(root.getObjectByName('PearlTransitTextile')).getSize(new Vector3()).z<.25&&ext.z<.385,'no bulky spacepack or projecting armor');
 assert(root.getObjectByName('UncoveredHumanHead')&&root.getObjectByName('PearlTransitTextile'));
 const face=root.getObjectByName('AnatomicalFaceAndNeck').geometry.attributes.position;
 const skull=Array.from({length:face.count},(_,i)=>face.getY(i)).filter(y=>y>=1.518);
 const skullHeight=Math.max(...skull)-Math.min(...skull);
 assert(ext.y/skullHeight>7.1&&ext.y/skullHeight<8.6);
 let meshes=0,tris=0;
 root.traverse(x=>{if(x.isMesh){meshes++;tris+=(x.geometry.index?.count??x.geometry.attributes.position.count)/3;}});
 assert(meshes<=32&&tris<=27000,`asset budget exceeded ${meshes} meshes / ${tris} tris`);
});
test('staggered foot plant, knee motion, and bounded upright stance in both directions',()=>{
 const {root,pose}=createCityTraveler();
 const boots=[],calves=[];root.traverse(o=>{if(o.name==='LowTransitBoot')boots.push(o);if(o.name==='TrouserCalf')calves.push(o);});
 assert.equal(boots.length,2);
 pose({phase:.25,effort:1});assert.equal(boots[0].position.y,0);assert(boots[1].position.y>.035);
 const ahead=boots[1].position.z;
 const bend=calves[1].quaternion.angleTo(calves[0].quaternion);
 assert(bend>.12);
 pose({phase:.25,effort:1,forwardMove:-1});
 assert(Math.abs(ahead-boots[1].position.z)>.04);
 pose({phase:.19,effort:1,forwardMove:0,sideMove:1});
 assert(Math.abs(boots[1].position.x-.094)>.02);
 pose();assert(boots.every(p=>p.position.y===0));
});

test('turn intent takes the short arc and visibly settles without affecting the camera',()=>{
 const t=Math.PI-.075,target=-Math.PI+.075;
 let a=approachTravelerYaw(t,target,1/60);
 assert(a>t,'approaching across the angular wrap, not around the long arc');
 assert(approachTravelerYaw(0,Math.PI,1/60)<.118,'no instantaneous body pop');
 for(let i=0;i<60;i++)a=approachTravelerYaw(a,target,1/60);
 assert(Math.abs(a-target)<.00001);
});

test('raw city HTML import map resolves every traveler module from the filesystem',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const source=readFileSync(new URL('./traveler.mjs',import.meta.url),'utf8');
 const imports=JSON.parse(html.match(/<script type="importmap">([^<]+)<\/script>/u)[1]).imports;
 const direct=[...source.matchAll(/^import .*? from '([^']+)';/gm)].map(item=>item[1]);
 assert(direct.length>=2);
 for(const module of direct){
  const prefix=Object.keys(imports).find(key=>key.endsWith('/')&&module.startsWith(key));
  const path=module.startsWith('.')?module:imports[module]??(prefix?imports[prefix]+module.slice(prefix.length):null);
  assert(path&&existsSync(new URL(path,import.meta.url)),module);
 }
});

test('cruise movement plants a foot by the actual distance traveled between two frames',()=>{
 const {root,pose}=createCityTraveler();let left;
 root.traverse(o=>{if(!left&&o.name==='LowTransitBoot')left=o;});
 for(const speed of [2.15,3.4]){
  const step=travelerStride(speed);
  pose({phase:.11,effort:1,speed});const a=left.position.z;
  pose({phase:.27,effort:1,speed});const b=left.position.z;
  assert(left.position.y===0&&.27<step.plant);
  assert(Math.abs(a-b-.16*step.meters)<1e-9);
 }
});

test('continuous sleeves and trousers share reusable moving skins and do not leave a circular knee socket',()=>{
 const {root,pose}=createCityTraveler();
 const meshes=[];
 root.traverse(o=>{if(o.name==='ContinuousSetInSleeve'||o.name==='ContinuousTrouserTextile')meshes.push(o);});
 assert.equal(meshes.length,4);
 assert(!root.getObjectByName('SoftKnee')&&!root.getObjectByName('TrouserThigh'));
 const originals=meshes.map(o=>({p:o.geometry.attributes.position.array,n:o.geometry.attributes.normal.array,
    revision:o.geometry.attributes.position.version,snapshot:[...o.geometry.attributes.position.array]}));
 pose();assert(meshes.every((o,i)=>o.geometry.attributes.position.version===originals[i].revision),'no idle buffer uploads');
 pose({phase:.27,effort:1,speed:2.15,sideMove:.41,forwardMove:.9});
 for(let i=0;i<meshes.length;i++){
   const g=meshes[i].geometry,n=g.attributes.normal,p=g.attributes.position;
   assert(p.array===originals[i].p&&n.array===originals[i].n);
   assert(p.array.some((v,j)=>Math.abs(v-originals[i].snapshot[j])>.004));
   for(let j=0;j<n.count;j++)assert(Math.abs(Math.hypot(n.getX(j),n.getY(j),n.getZ(j))-1)<.0003);
 }
});

test('real opaque hair frames the eyes; vertex-tinted face extends into the upper garment',()=>{
 const {root}=createCityTraveler();root.updateMatrixWorld(true);
 const lob=root.getObjectByName('LayeredBlondeLob');
 const face=root.getObjectByName('AnatomicalFaceAndNeck');
 assert(lob.geometry.attributes.color.count>3000);
 assert(lob.material.roughness>=.8&&face.material.roughness>=.85&&face.material.vertexColors);
 assert(lob.material.specularIntensity<.27&&face.material.specularIntensity<.27);
 assert(lob.material.clearcoat===0&&face.material.clearcoat===0);
 const head=new Box3().setFromObject(face),collar=new Box3().setFromObject(root.getObjectByName('SoftLowCollar'));
 assert(head.min.y<collar.max.y-.013&&head.max.y>collar.max.y+.19);
 for(const x of [-.029,.029]){
   const eye=new Vector3(x,1.627-.013,.077);
   const ray=new Raycaster(new Vector3(x,eye.y,.35),new Vector3(0,0,-1),0,.35-eye.z);
   assert.equal(ray.intersectObject(lob).length,0,'eye not obscured by a single continuous hair cap');
 }
});

test('garment is cut in layers and shares an original mipmapped textile finish',()=>{
 const a=createCityTraveler().root,b=createCityTraveler().root;
 const coat=a.getObjectByName('PearlTransitTextile'),control=b.getObjectByName('PearlTransitTextile');
 for(const n of ['OffsetFoldedLapel','TaperedWovenClosure','CurvedTailoringDart','RecessedHangingHem','SoftLowCollar'])
   assert(a.getObjectByName(n),n);
 assert(coat.geometry.attributes.uv.count===coat.geometry.attributes.position.count);
 assert(coat.material.isMeshPhysicalMaterial&&coat.material.sheen>.2&&coat.material.specularIntensity<.35);
 for(const name of ['normalMap','roughnessMap']){
   const map=coat.material[name];
   assert(map===control.material[name]&&map.isDataTexture);
   assert(map.image.width===128&&map.image.data.length===128*128*4&&map.generateMipmaps);
 }
 const normals=coat.material.normalMap.image.data;
 assert(new Set(normals).size>20,'original woven microrelief is not a flat normal');
});

test('mounted single-hand support reaches defined grip, without shifting the feet or locking free hand',()=>{
 const {root,pose}=createCityTraveler();
 const right=root.getObjectByName('GuidePalmDatum'),left=root.getObjectByName('FreePalmDatum');
 const probes=[];
 root.traverse(o=>{if(o.name==='LowTransitBoot')probes.push(o);});
 const palm=o=>o.getWorldPosition(new Vector3());
 pose({phase:.61,effort:.98,mounted:true});
 const target=new Vector3(CIVIC_GRIP.x,CIVIC_GRIP.y,CIVIC_GRIP.z);
 assert(palm(right).distanceTo(target)<.011,'vehicle and wrist align within 11 millimeters');
 const free=palm(left);
 assert(free.x<-.155&&free.z<.14&&free.y<.93,'free hand hangs at the non-holding side, not on rail');
 assert(probes.every((p,i)=>palm(p).distanceTo(new Vector3(i===0?-.094:.094,0,i===0?-.027:.027))<.000001),
  'same baked pad positions at both feet');
 pose({effort:1,phase:.27});assert(palm(right).distanceTo(target)>.065);
});

test('all wearable components have one muted non-emissive pigment and no contrasting panels',()=>{
 const {root}=createCityTraveler();
 for(const label of ['PearlTransitTextile','OffsetFoldedLapel','TaperedWovenClosure','CurvedTailoringDart',
   'RecessedHangingHem','SoftLowCollar','FoldtideSoftPolygonYoke','HighWaistTrousers','ContinuousSetInSleeve',
   'ContinuousTrouserTextile','BootUpper','ThinRubberSole']){
   const o=root.getObjectByName(label);
   assert(o,label);
   for(const material of (Array.isArray(o.material)?o.material:[o.material])){
     assert(material.color.getHex()===CIVIC_NANO_TINT,label);
     assert(!material.emissiveIntensity||material.emissive.getHex()===0);
   }
   if(o.geometry.attributes.color){
     const c=o.geometry.attributes.color;
     for(let i=0;i<c.count;i++)assert(Math.abs(c.getX(i)-c.getY(i))<.000001&&Math.abs(c.getY(i)-c.getZ(i))<.000001,
       'baked ambient values may vary but hue cannot');
   }
 }
});

test('natural off-board weight shift, mounted unmodified pads, and local head follow do not steer the player',()=>{
 const {root,pose}=createCityTraveler(),head=root.getObjectByName('UncoveredHumanHead');
 const boots=[];root.traverse(o=>{if(o.name==='LowTransitBoot')boots.push(o);});
 pose();let dx=boots[1].position.x+boots[0].position.x;
 assert(dx<-.010&&boots[1].position.z-boots[0].position.z>.070);
 assert(root.getObjectByName('QuartzNanocellTransitSuit').children[0].rotation.z>0);
 root.rotation.y=.36;pose();assert(head.rotation.y>.025&&root.rotation.y===.36);
 let max=head.rotation.y;
 for(let i=0;i<20;i++)pose();
 assert(max<.16&&Math.abs(head.rotation.y)<.006,'stabilizes at rest, not continuous orbit');
 pose({mounted:true});assert(Math.abs(head.rotation.y)<.05);
 assert(boots.every(p=>Math.abs(Math.abs(p.position.x)-.094)<.00001));
});

test('proportional face and real geometry polygons align without extra metallic color or switching the rig',()=>{
 const {root,pose}=createCityTraveler(),head=root.getObjectByName('UncoveredHumanHead'),tip=new Vector3();
 const face=root.getObjectByName('AnatomicalFaceAndNeck'),p=face.geometry.attributes.position;
 let top=-1,chin=1.80;
 for(let i=0;i<p.count;i++){
  top=Math.max(top,p.getY(i));
  if(p.getZ(i)>.060&&Math.abs(p.getX(i))<.039)chin=Math.min(chin,p.getY(i));
 }
 const height=new Box3().setFromObject(root).getSize(tip).y;
 const headRatio=height/((top-chin)*head.scale.y);
 assert(headRatio>=7.55&&headRatio<=7.91,headRatio);
 const polygon=root.getObjectByName('FoldtideSoftPolygonYoke');
 assert(polygon.geometry.index.count/3<1000&&polygon.material.metalness===0&&polygon.material.roughness>.85);
 const sleeves=[];root.traverse(o=>{if(o.name==='ContinuousSetInSleeve')sleeves.push(o);});
 assert(sleeves.every(s=>s.geometry.groups.length===2&&s.geometry.groups[1].count>12));
 const before=Array.from(sleeves[1].geometry.attributes.position.array);
 pose({mounted:true});
 assert(sleeves[1].geometry.attributes.position.array.some((v,i)=>Math.abs(v-before[i])>.012));
});

test('mounted torso and finger articulation do not pull the hand off the board or move the feet',()=>{
 const {root,pose}=createCityTraveler();
 const datum=root.getObjectByName('GuidePalmDatum'),hand=datum.parent.getObjectByName('AnatomicalRelaxedHand');
 const relaxed=hand.geometry;
 const guide=new Vector3(CIVIC_GRIP.x,CIVIC_GRIP.y,CIVIC_GRIP.z);
 pose({mounted:true});assert(hand.geometry!==relaxed);
 const close=hand.geometry.attributes.position.array,open=relaxed.attributes.position.array;
 assert(close.some((x,i)=>Math.abs(x-open[i])>.020),'genuine curled knuckle geometry');
 assert(datum.getWorldPosition(new Vector3()).distanceTo(guide)<.010);
 pose({mounted:true,phase:.8,effort:.8});
 assert(datum.getWorldPosition(new Vector3()).distanceTo(guide)<.010);
 pose({mounted:false});assert(hand.geometry===relaxed);
});

test('neck and stand collar stay joined through idle, rotation, stride and mounting',()=>{
 const {root,pose}=createCityTraveler(),head=root.getObjectByName('UncoveredHumanHead');
 const collar=root.getObjectByName('SoftLowCollar'),datum=new Vector3(0,1.463,-.024);
 for(const mounted of [false,true])for(const phase of [0,.2,.6,.875]){
   root.rotation.y=(phase-.33)*1.14;pose({phase,effort:phase,mounted});
   const neck=head.localToWorld(datum.clone()).sub(new Vector3(0,-.0065,0));
   const rim=collar.localToWorld(datum.clone());
   assert(neck.distanceTo(rim)<.000001,'corresponding collar and neck share their pivot');
 }
});

test('eyebrow strips are physically above the sculpt and fitted asymmetric soles maintain contact',()=>{
 const {root}=createCityTraveler();
 root.updateMatrixWorld(true);
 const brows=[],soles=[];
 root.traverse(o=>{if(o.name==='NaturalBrow')brows.push(o);if(o.name==='ThinRubberSole')soles.push(o);});
 const face=root.getObjectByName('AnatomicalFaceAndNeck');
 assert(brows.length===2&&soles.length===2);
 let normalSamples=0;
 for(const brow of brows){
   const p=brow.geometry.attributes.position;
   for(let k=0;k<34;k+=5){
     const v=brow.localToWorld(new Vector3(p.getX(k),p.getY(k),p.getZ(k)));
     const r=new Raycaster(v.clone().add(new Vector3(0,0,.08)),new Vector3(0,0,-1),0,.10);
     const hit=r.intersectObject(face)[0];
     assert(hit&&v.z-hit.point.z>.0005&&v.z-hit.point.z<.0032,'not hidden inside brow geometry');
     normalSamples++;
   }
 }
 assert(normalSamples>=12);
 for(const s of soles){
  const p=s.geometry.attributes.position, rows=[];
  let lo=1;
  for(let n=0;n<p.count;n++){lo=Math.min(lo,p.getY(n));if(p.getY(n)>.003&&p.getY(n)<.013)rows.push([p.getX(n),p.getZ(n)]);}
  const wid=items=>Math.max(...items.map(p=>p[0]))-Math.min(...items.map(p=>p[0]));
  assert.equal(lo,0,'original underside ground datum retained');
  assert(wid(rows.filter(p=>p[1]>.09))>wid(rows.filter(p=>p[1]<-.017)),'real narrowed heel');
 }
});
