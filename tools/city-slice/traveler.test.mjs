import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync,readFileSync } from 'node:fs';
import { Box3,Color,Vector3 } from 'three';
import { approachTravelerYaw, createCityTraveler,TRAVELER_HEIGHT,travelerStride } from './traveler.mjs';

test('integrated civilian uniform has human proportions without a backpack or helmet',()=>{
 const {root}=createCityTraveler(),bounds=new Box3().setFromObject(root);
 const hair=new Box3().setFromObject(root.getObjectByName('LayeredBlondeLob'));
 assert.equal(root.userData.travelerConcept,'adult-blonde-civic');
 assert(hair.min.y<1.48&&hair.max.y>1.71,'layered hair has its own long silhouette');
 const ext=bounds.getSize(new Vector3());
 assert(Math.abs(ext.y-TRAVELER_HEIGHT)<.028);
 assert(ext.x>=.38&&ext.x<=.58,'shoulder width remains human scale');
 assert(new Box3().setFromObject(root.getObjectByName('PearlTransitTextile')).getSize(new Vector3()).z<.25&&ext.z<.34,'no bulky spacepack or projecting armor');
 assert(root.getObjectByName('UncoveredHumanHead')&&root.getObjectByName('PearlTransitTextile'));
 const face=root.getObjectByName('AnatomicalFaceAndNeck').geometry.attributes.position;
 const skull=Array.from({length:face.count},(_,i)=>face.getY(i)).filter(y=>y>=1.518);
 const skullHeight=Math.max(...skull)-Math.min(...skull);
 assert(ext.y/skullHeight>7.1&&ext.y/skullHeight<8.6);
 let meshes=0,tris=0;
 root.traverse(x=>{if(x.isMesh){meshes++;tris+=(x.geometry.index?.count??x.geometry.attributes.position.count)/3;}});
 assert(meshes<=39&&tris<=23000,`asset budget exceeded ${meshes} meshes / ${tris} tris`);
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
