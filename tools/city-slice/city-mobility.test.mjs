import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {LAYOUT,createJourney,advance,use,interaction} from './journey.mjs';
import {CITY_GLIDE,CITY_GLIDE_GRIP,buildCityGlide,createCityGlide,cityGlideOffer,glideClear,moveWithCityGlide,toggleCityGlide} from './city-mobility.mjs';

const foot=(s,x,z,n)=>{for(let i=0;i<n;i++)s=advance(s,{x,z},1/120);return s;};
const goGlide=(g,s,x,z,n)=>{for(let i=0;i<n;i++)s=moveWithCityGlide(g,s,{x,z},1/120);return s;};
const open=()=>foot(use(foot(createJourney(),0,1,415)),0,1,100);
function reachDock(){
  let s=open();
  s=foot(s,0,1,130);
  s=foot(s,-1,0,44);
  return s;
}
test('actual reader and door still gate the optional board and it never teleports the rider',()=>{
  const g=createCityGlide(),home=createJourney();
  assert.equal(cityGlideOffer(g,home),'');assert(!toggleCityGlide(g,home));
  const start=reachDock();
  assert(start.passed&&!start.complete&&start.door==='open');
  assert(cityGlideOffer(g,start).includes('踏上'));
  const before={...start};
  assert(toggleCityGlide(g,start));
  assert.deepEqual(start,before);
  assert.equal(g.x,start.x);assert.equal(g.z,start.z);
  let moved=goGlide(g,start,0,-1,250);
  assert(moved.z>=CITY_GLIDE.minZ&&moved.z<=CITY_GLIDE.minZ+.034);
  assert(g.blocked&&g.riding&&moved.passed&&!moved.complete);
  const where={...moved};
  assert(toggleCityGlide(g,moved));
  assert.deepEqual(moved,where);
  moved=foot(moved,1,0,55);moved=foot(moved,0,-1,170);
  assert(moved.z<LAYOUT.gate);
  assert(!cityGlideOffer(g,moved));
  assert(!toggleCityGlide(g,moved));
});
test('device respects bench/pod/desk envelopes, repeats safe dismount and does not alter goal',()=>{
  const g=createCityGlide();
  let s=reachDock();
  assert(toggleCityGlide(g,s));
  for(const [x,z,n] of [[-1,0,200],[0,1,300],[1,0,250],[0,-1,300]]){
    s=goGlide(g,s,x,z,n);
    assert(glideClear(s.x,s.z));
    assert(s.passed&&!s.complete);
  }
  assert(toggleCityGlide(g,s));assert(toggleCityGlide(g,s));assert(toggleCityGlide(g,s));
  assert(g.riding===false&&s.door==='open');
  // A reset returns the borrowed platform to its own marked bay.
  assert.deepEqual(createCityGlide(),{riding:false,x:CITY_GLIDE.x,z:CITY_GLIDE.z,yaw:0,blocked:false});
  let runner=open();
  runner=foot(runner,0,1,245);
  assert(interaction(runner).enabled);assert(use(runner).complete);
});
test('real device geometry fits its yaw-invariant collider and its deck step is actually low',()=>{
  const holder=buildCityGlide(),state=createCityGlide();
  holder.update(state);holder.root.updateWorldMatrix(true,true);
  let tris=0;
  holder.root.traverse(o=>{
    if(!o.isMesh)return;const p=o.geometry.attributes.position, q=new THREE.Vector3();
    tris+=(o.geometry.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i);o.localToWorld(q);
      assert(Math.hypot(q.x-state.x,q.z-state.z)<CITY_GLIDE.radius);
      assert(q.y>=.015&&q.y<=1.10,'low ride deck with a hand-height support');
      if(!o.material.transparent) assert(q.y<=.36,'no solid stem up to the grip');
    }
  });
  assert(tris<1100);
  assert(holder.root.getObjectByName('Floating guidance energy surface'));
  assert(holder.root.getObjectByName('Paired recessed standing pad').position.x!==0);
  assert(CITY_GLIDE.lift>.12&&CITY_GLIDE.lift<.22);
  const keel=holder.root.getObjectByName('Open arched ceramic induction keel');
  const opaque=holder.root.children.filter(o=>o.isMesh&&!o.material.transparent);
  const aperture=new THREE.Raycaster(new THREE.Vector3(state.x-.42,.116,state.z),new THREE.Vector3(1,0,0),0,.84);
  assert(keel&&aperture.intersectObjects(opaque,false).length===0,'side aperture is an actual clear through opening');
  const grasp=holder.root.getObjectByName('Mounted conformal grip with no solid stem');
  const veil=grasp.getObjectByName('Conformal handhold shaped veil');
  assert(!grasp.visible&&veil.material.transparent&&!veil.material.depthWrite);
  const last=veil.geometry.attributes.position.count-2;
  const end=new THREE.Vector3().fromBufferAttribute(veil.geometry.attributes.position,last).add(
    new THREE.Vector3().fromBufferAttribute(veil.geometry.attributes.position,last+1)).multiplyScalar(.5);
  assert(end.distanceTo(new THREE.Vector3(CITY_GLIDE_GRIP.x,CITY_GLIDE_GRIP.y,CITY_GLIDE_GRIP.z))<1e-6);
  holder.update({...state,riding:true});assert(grasp.visible);
  holder.update({...state,riding:false});assert(!grasp.visible);

});

import {readFileSync} from 'node:fs';
import {buildSync} from 'esbuild';

test('compiled city entry: actual A/D and F or touch, first- and third-person, exit board and confirm/return',async()=>{
  const source=readFileSync(new URL('./visual.mjs',import.meta.url),'utf8');
  const renderer='new T.WebGLRenderer({antialias:true})';
  assert.equal(source.split(renderer).length,2);
  let last;
  const ev=new Map();
  function element(){
    const listeners=new Map();
    return {dataset:{},listeners,style:{},classList:{add(){},remove(){}},
      addEventListener(n,f){listeners.set(n,f);},setAttribute(){},setPointerCapture(){},
      getContext(){return {fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){}}}};
  }
  const nodes=new Map(['view','readout','use','head','controls','reset','center','glide'].map(key=>[key,element()]));
  const put={
    document:{body:{...element(),prepend(){}},createElement:element,querySelectorAll(){return[];},
      getElementById:key=>nodes.get(key)},
    window:{innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener(key,id){ev.set(key,id);}},
    location:{search:'?proof=1'},requestAnimationFrame(){},
    __testRenderer:{domElement:element(),setPixelRatio(){},setSize(){},render(scene,camera){last={scene,camera};}},
  };
  const original=new Map(Object.keys(put).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    for(const [k,v] of Object.entries(put))Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
    const hooks=`
      export function drive(steps,side,front){for(let i=0;i<steps;i++)movement(side,front,1/120);draw();present();}
      export function press(){action();draw();present();}
      export function look(yaw,pitch){view={yaw,pitch};present();}
      export function info(){draw();present();return {state:{...state},board:{...glide}, third, traveler:traveler.visible,
        actorY:traveler.position.y,camera:camera.position.toArray(),
        actorPosition:traveler.position.toArray(),machinePosition:glideModel.root.position.toArray(),
        fieldOn:glideModel.root.getObjectByName('Mounted conformal grip with no solid stem').visible,
        shoeLines:traveler.visible?(()=>{const soles=[];traveler.updateWorldMatrix(true,true);
          traveler.traverse(m=>{if(/ThinRubberSole|BootSole/.test(m.name))soles.push(new T.Box3().setFromObject(m).min.y);});
          return soles;
        })():[],
        fov:camera.fov,track:[train.position.x,train.position.z]};}
    `;
    const bundle=buildSync({stdin:{contents:source.replace(renderer,'globalThis.__testRenderer')+hooks,
      loader:'js',resolveDir:import.meta.dirname},bundle:true,format:'esm',write:false}).outputFiles[0].text;
    const ui=await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'));
    const view=nodes.get('view').listeners.get('click');
    const tap=nodes.get('glide').listeners.get('click');
    const key=code=>ev.get('keydown')({code,preventDefault(){}});
    assert(!ui.info().traveler&&!ui.info().fieldOn&&nodes.get('glide').hidden);
    ui.drive(415,0,1);ui.press();ui.drive(230,0,1);ui.drive(44,1,0);
    const foot=ui.info();assert(!nodes.get('glide').hidden&&!foot.board.riding&&foot.state.passed);
    key('KeyF');const on=ui.info();
    assert(on.board.riding&&on.fieldOn&&!on.traveler);
    assert(Math.abs(on.camera[1]-foot.camera[1]-CITY_GLIDE.lift)<.0000001);
    assert.deepEqual(on.state,foot.state);
    view();const seated=ui.info();
    assert(seated.third&&seated.traveler&&seated.fieldOn&&seated.actorY===CITY_GLIDE.lift);
    ui.drive(30,0,1);
    const travelling=ui.info();
    assert(travelling.traveler&&travelling.board.riding&&travelling.state.z-seated.state.z>.75);
    assert.equal(travelling.machinePosition[0],travelling.actorPosition[0]);
    assert.equal(travelling.machinePosition[2],travelling.actorPosition[2]);
    assert(travelling.shoeLines.length===2&&travelling.shoeLines.every(y=>Math.abs(y-(CITY_GLIDE.lift+.004))<.023),
      'both rendered sole meshes stand on the elevated deck during actual motion');
    ui.press();assert(!ui.info().state.complete);
    ui.drive(280,0,-1);const stopped=ui.info();
    assert(stopped.board.blocked&&stopped.state.z>=CITY_GLIDE.minZ);
    tap();const off=ui.info();
    assert.deepEqual(off.state,stopped.state);
    assert(!off.board.riding&&!off.fieldOn&&off.actorY===0);
    tap();assert(ui.info().board.riding);key('KeyF');assert(!ui.info().board.riding);
    ui.drive(45,-1,0);ui.drive(239,0,1);ui.press();assert(ui.info().state.complete);
    ui.drive(313,0,-1);
    assert(ui.info().state.z<0&&nodes.get('glide').hidden);
    assert.deepEqual(ui.info().track,foot.track);
    assert(last.scene.getObjectByName('RingRailTrain_PearlHull'));
    assert.equal(last.scene.getObjectByName('Tide / fold standing hover').name,'Tide / fold standing hover');
  }finally{
    for(const [k,d] of original)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
});
