import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {buildSync} from 'esbuild';
import { CITY_TRANSIT_FINISH,buildCityMetalDeck } from './city-crystal-materials.mjs';
import { portColor } from '../../src/explore/elysanthem-design.js';
import { buildMaglevTrainGroup } from '../../src/explore/elysanthem-transit.js';
import { buildCityGlide } from './city-mobility.mjs';
import { buildLaunchHallArt,launchHallRoofPoint } from './launch-hall-art.mjs';
import {advance,createJourney,LAYOUT} from './journey.mjs';
import { CITY_EDGE,createCityEdge,buildCityEnergyEdge,edgeOffer,inServiceRecess,useCityEdge,respectCityEdge } from './city-energy-edge.mjs';

test('all three exposed sides have a continuous transparent safety field without handrails or posts',()=>{
  const {root,cameraStops,dispose}=buildCityEnergyEdge();
  const shore=root.getObjectByName('Unbroken clear shore field; no post or top rail');
  assert(shore.material.transparent&&!shore.material.depthWrite&&shore.material.vertexColors);
  assert.equal(shore.geometry.attributes.color.itemSize,4);
  const bounds=new T.Box3().setFromObject(shore);
  assert(bounds.max.y>=1.03&&bounds.min.y<=.03);
  assert(bounds.max.z>=.61&&bounds.min.z< -9.8);
  assert(root.getObjectByName('Shore field embedded emitter for all edges').position.y<.03);
  const other=root.getObjectByName('Unbroken clear rail-side field; no post or top rail'),
     end=root.getObjectByName('Unbroken civic end field; no post or top rail');
  const frame=[shore,other,end];assert(frame.every(m=>m.material===shore.material&&cameraStops.includes(m)));
  const approach=root.children.filter(o=>o.name.startsWith('Shore')&&!o.material.transparent);
  assert(approach.every(o=>new T.Box3().setFromObject(o).max.y<.032));
  assert(cameraStops.includes(shore));
  let s=createJourney();
  for(let i=0;i<260;i++)s=advance(s,{x:1,z:0},.023);
  assert.equal(s.x,LAYOUT.width/2-LAYOUT.avatar);
  for(let i=0;i<890;i++)s=advance(s,{x:-1,z:0},.022);
  assert.equal(s.x,-LAYOUT.width/2+LAYOUT.avatar);
  dispose();
});

test('two 3D elliptic ribs have bounded mesh density and leave the human aperture and roof intact',()=>{
  const {root,dispose}=buildCityEnergyEdge();
  assert.equal(CITY_EDGE.ribStations.length,2);
  const ribs=root.getObjectByName('Two spatial elliptic structural shapes');
  assert(ribs&&ribs.geometry.attributes.normal);
  const z=new Set(),a=ribs.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
    if(Math.abs(a.getX(i))<1.09)assert(a.getY(i)>2.80);
    if(a.getY(i)<.10)z.add(CITY_EDGE.ribStations.findIndex(v=>Math.abs(v-a.getZ(i))<.12));
  }
  assert.deepEqual([...z],[0,1]);
  assert(new T.Box3().setFromObject(ribs).max.y<3.29);
  let triangles=0,n=0;
  root.traverse(o=>{if(o.isMesh){n++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
  assert(triangles<2350&&n<=12,JSON.stringify({triangles,n}));
  dispose();
});

test('obsidian-form roof really transmits and the machined gold-gray deck stays level without closing the aperture',()=>{
  const {group,cameraSolids}=buildLaunchHallArt({crystal:true});group.updateWorldMatrix(true,true);
  for(const name of ['HallRoofCeramic','HallRoofUnderside','HallGateCheeks']){
    const obj=group.getObjectByName(name);
    assert(obj.material.transparent&&obj.material.opacity<.80&&!obj.material.depthWrite);
    assert(cameraSolids.includes(obj));
  }
  const roof=group.getObjectByName('HallRoofCeramic'),data=roof.geometry.attributes.color;
  assert(!roof.geometry.index&&data.count>500);
  assert(new Set(data.array).size>80,'the clipped color regions and varied planes are real meshes');
  const [x,_,z]=launchHallRoofPoint(.54,.765);
  const ray=new T.Raycaster(new T.Vector3(x,1.80,z),new T.Vector3(0,1,0),0,6);
  assert(ray.intersectObjects(cameraSolids,false).length===0,'real daylight aperture stays open');
  const deck=buildCityMetalDeck(), b=new T.Box3().setFromObject(deck);
  assert(deck.material.metalness>.35&&b.max.y<.004&&b.min.y>=0);
  assert.equal(b.max.x-b.min.x<LAYOUT.width,true);
  assert(deck.geometry.index.count/3===576,'fewer long plates and only 8 floor junction stamps');
  const points=deck.geometry.attributes.position, axial=30*9;
  assert(Math.abs(points.getX(axial))<1e-7,'three mirrored flank plates on both sides of a centered axis');
  assert(Math.abs(b.max.x+b.min.x)<1e-7&&b.max.y<.004);
  assert(deck.geometry.attributes.color.getX(axial)>deck.geometry.attributes.color.getX(0));
});

test('station, passages, floor joints and hover equipment use matte variants of the real train palette',()=>{
  const R=CITY_TRANSIT_FINISH, colors=Object.fromEntries(Object.entries(R).map(([k,v])=>[k,new T.Color(v)]));
  const train=buildMaglevTrainGroup().getObjectByName('RingRailTrain_PearlHull');
  const trainNames=['PearlSilk','AzureGlass','GoldFrame'];
  for(let k=0;k<3;k++)assert(train.material[k].color.equals(portColor(trainNames[k])));
  const vec=c=>new T.Vector3(c.r,c.g,c.b);
  assert(vec(colors.pearl).distanceTo(vec(train.material[0].color))<.19);
  assert(vec(colors.azure).distanceTo(vec(train.material[1].color))<.07);
  assert(colors.champagne.r>colors.champagne.g&&colors.champagne.g>colors.champagne.b);
  const hall=buildLaunchHallArt({crystal:true});
  const seat=hall.group.children.find(o=>o.userData.sections?.includes('HallSeatSurface'));
  assert(seat.material.color.equals(colors.pearl));
  assert(hall.group.getObjectByName('HallRoofEdges').material.color.equals(colors.champagne));
  assert(hall.group.getObjectByName('HallCounterTop').material.color.equals(colors.pearl));
  const edge=buildCityEnergyEdge();
  assert(edge.root.getObjectByName('Shore field embedded emitter for all edges').material.color.equals(colors.azure));
  const device=buildCityGlide().root;
  assert(device.getObjectByName('One continuous pearl platform').material.color.equals(colors.pearl));
  assert(device.getObjectByName('Narrow inset assembly seam').material.color.equals(colors.azure));
  assert(device.getObjectByName('Grip contour inside the field').material.opacity<.5);
  hall.dispose();edge.dispose();
});

test('independent corner release and close alter a real recess, but cannot create an opening off the deck',()=>{
  const edge=createCityEdge(),r=CITY_EDGE.service;
  const point={...createJourney(),door:'open',panel:1,passed:true,x:r.readerX,z:r.readerZ};
  assert(!edgeOffer(edge,{...point,passed:false},false));
  assert(!edgeOffer(edge,point,true));
  assert(!edgeOffer(edge,{...point,z:r.readerZ-1},false));
  const next=advance(point,{x:-1,z:0},.05);
  assert(inServiceRecess(next));
  let actual=respectCityEdge(edge,point,next);
  assert(!inServiceRecess(actual)&&actual.x<point.x);
  let squeeze={...point,x:-3.11,z:r.from-LAYOUT.avatar-.08};
  assert(!inServiceRecess(squeeze));
  actual=respectCityEdge(edge,squeeze,advance(squeeze,{z:1},.05));
  assert(!inServiceRecess(actual),'bounded entrance cannot be bypassed along the rail');
  assert(edgeOffer(edge,point,false).label.startsWith('释放'));
  assert(useCityEdge(edge,point,false));
  assert.equal(respectCityEdge(edge,point,next),next);
  let deep=next;
  for(let i=0;i<240;i++)deep=respectCityEdge(edge,deep,advance(deep,{x:-1},.05));
  assert(inServiceRecess(deep)&&deep.x===-LAYOUT.width/2+LAYOUT.avatar);
  assert(!useCityEdge(edge,next,false),'do not close on a resident within the recess');
  assert(useCityEdge(edge,point,false));assert(!edge.released);
  const {root,update,cameraStops,dispose}=buildCityEnergyEdge();
  const panel=root.getObjectByName('Independent release field protecting inspection recess');
  panel.updateWorldMatrix(true,false);
  const ray=new T.Raycaster(new T.Vector3(-1.75,.53,r.readerZ),new T.Vector3(-1,0,0));
  assert(cameraStops.includes(panel));
  update(edge);assert(ray.intersectObject(panel).length>0);
  useCityEdge(edge,point,false);update(edge);
  assert(!panel.visible&&ray.intersectObject(panel).length===0);
  dispose();
});

test('real city entry uses the regular E control to release, preserve progress, deny closing from inside and reset',async()=>{
  const source=readFileSync(new URL('./visual.mjs',import.meta.url),'utf8');
  const E=()=>{const listeners=new Map();return {listeners,dataset:{},style:{},classList:{add(){},remove(){}},
    addEventListener(k,f){listeners.set(k,f);},setAttribute(){},setPointerCapture(){},getContext(){return {fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){}}}};};
  const rw=new Map();
  const nodes=new Map(['view','readout','use','head','controls','reset','center','glide'].map(id=>[id,E()]));
  const fixtures={document:{body:{...E(),prepend(){}},createElement:E,querySelectorAll(){return[];},getElementById:k=>nodes.get(k)},
    window:{innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener(k,fn){rw.set(k,fn);}},
    location:{search:'?proof=1'},requestAnimationFrame(){},__renderEdge:{domElement:E(),setPixelRatio(){},setSize(){},render(){}}};
  const restore=new Map(Object.keys(fixtures).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    for(const [k,v] of Object.entries(fixtures))Object.defineProperty(globalThis,k,{value:v,configurable:true});
    const hooks=`export const move=(side,forward,n)=>{for(let i=0;i<n;i++)movement(side,forward,1/120);draw();present();};
      export function until(axis,target,side,forward){const start=state[axis];for(let i=0;i<400;i++){
        if((state[axis]-target)*(start-target)<=0)break;movement(side,forward,1/120);}
        draw();present();}
      export const status=()=>{draw();present();return {state:{...state},boundary:{...boundary},third,camera:camera.position.toArray()};};`;
    const compiled=buildSync({stdin:{contents:source.replace('new T.WebGLRenderer({antialias:true})','globalThis.__renderEdge')+hooks,
      loader:'js',resolveDir:import.meta.dirname},bundle:true,format:'esm',write:false}).outputFiles[0].text;
    const UI=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
    const key=code=>rw.get('keydown')({code,preventDefault(){}});
    UI.move(0,1,415);key('KeyE');UI.until('z',2.2,0,1);
    UI.until('x',-1.55,1,0);UI.until('z',9.40,0,1);UI.until('x',-2.39,1,0);const reach=UI.status();
    assert(reach.state.passed&&reach.state.door==='open'&&!reach.state.complete&&!reach.boundary.released);
    assert(nodes.get('use').textContent.includes('释放'));
    key('KeyE');assert(UI.status().boundary.released);
    UI.move(1,0,9);assert(inServiceRecess(UI.status().state));
    assert(nodes.get('use').disabled);key('KeyE');assert(UI.status().boundary.released);
    UI.move(-1,0,10);assert(!inServiceRecess(UI.status().state));
    nodes.get('use').listeners.get('click')();assert(!UI.status().boundary.released);
    const inRoom=UI.status();assert(inRoom.state.passed&&!inRoom.state.complete);
    key('KeyV');assert(UI.status().third);
    // Walk back out through the original wide doorway.
    UI.until('x',.05,-1,0);UI.move(0,-1,410);assert(UI.status().state.z<0);
    nodes.get('reset').listeners.get('click')();const reset=UI.status();
    assert(!reset.boundary.released&&!reset.state.passed&&reset.state.door==='secured');
  }finally{
    for(const [k,d] of restore)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
});
