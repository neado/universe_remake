import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ExploreScene,STAR_SYSTEMS} from '../../../src/explore/explore-scene.js';
const gradient=()=>({addColorStop:noop});
const ctx = new Proxy({
 createRadialGradient:gradient, createLinearGradient:gradient,
 measureText:t=>({width:t.length*8}),
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
}, {get:(target,key)=>target[key]??noop});
const createCanvas=()=>({getContext:()=>ctx});
const noop=()=>{};
const pending = [];
const dim = new THREE.Vector2(432,768);
const reduced = {matches:false};
const el=()=>({style:{},classList:{add:noop,toggle:noop,remove:noop},querySelector(){return null},querySelectorAll(){return []},append:noop,appendChild:noop,addEventListener:noop,setAttribute:noop});
Object.assign(globalThis,{
 window:globalThis,innerWidth:dim.x,innerHeight:dim.y,addEventListener:noop,removeEventListener:noop,
 matchMedia:()=>reduced,devicePixelRatio:1,location:{search:'?take=vela'},
 document:{body:el(),documentElement:el(),getElementById:()=>null,createElement:t=>t==='canvas'?createCanvas(1,1):el(),addEventListener:noop},
 requestIdleCallback:noop,requestAnimationFrame:cb=>pending.push(cb),cancelAnimationFrame:noop,
 localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},
});
// Deliberately no GPU, GLB loading, compositor, paint or physical input delivery.
// Exercise the real ExploreScene constructor and update loop, not a movie mock.
const draw = {
 getPixelRatio:()=>1,getSize:(v)=>v.copy(dim),setSize:noop,setPixelRatio:noop,
 getRenderTarget:()=>null,setRenderTarget:noop,extensions:{has:()=>false},compile:()=>new Set(),
 getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,getClearColor:(out)=>out.set(0),
 clear:noop,render(scene,camera){camera.updateMatrixWorld();}, setClearColor:noop, xr:{enabled:false},
 getScissorTest:()=>false,setScissorTest:noop,getClearAlpha:()=>1,
 getViewport:(v)=>v.set(0,0,dim.x,dim.y),setViewport:noop,domElement:el(),
};

const scene=new ExploreScene(el(),{renderer:draw});

let elapsed=0;
const step=1/30;
Object.defineProperty(globalThis,'performance',{value:{now:()=>elapsed*1000},configurable:true});
scene.clock={elapsedTime:0,getDelta(){this.elapsedTime=elapsed+=step;return step}};
function tick(input={}){
 for(const f of pending.splice(0)) f(performance.now());
 scene.update(input);
}

// Like homeport-modes.probe.mjs, take only the relevant native input seams.
const source=readFileSync('src/explore/explore-app.js','utf8');
function body(a,b,at=0){
 const start=source.indexOf(a,at);
 const finish=source.indexOf(b,start+a.length);
 assert.ok(start>=0 && finish>start,'missing app seam '+a);
 return source.slice(start,finish);
}
const cards=[];
const drawerEl={hidden:true};
const listEl={appendChild:btn=>cards.push(btn),querySelectorAll:()=>cards};
const mapButton=button();
function button(){
 const actions={};
 return {...el(),dataset:{},addEventListener:(name,fn)=>{actions[name]=fn},click:()=>actions.click()};
}
const doc={getElementById:id=>id==='btn-starmap'?mapButton:null,createElement:button};
const mapSource=body('let lastStarMapCount','function doScan()');
const controls=body("  if (e.code === 'Digit1')","\n});\nwindow.addEventListener('keyup'");
const mapClick=body("document.getElementById('btn-starmap')?.addEventListener","document.getElementById('btn-close-map')?.addEventListener");
const key=new Function('document','scene','STAR_SYSTEMS','drawerEl','listEl','bridgeAudio','setSettingsPopoverOpen',
 `const albumDrawerEl=null,settingsPopoverEl=null,colonyPanelOpen=false;
 const autoTourScheduler={getState:()=>({active:false})};
 ${mapSource}
 ${mapClick}
 renderStarMap(scene.currentSystemId);
 return function(e){${controls}}`)(doc,scene,STAR_SYSTEMS,drawerEl,listEl,{warp:noop},noop);
const press=(code,shiftKey=false)=>key({code,shiftKey});
const hasTake=!process.argv.includes('--baseline');
const scenario=process.argv[2] || 'take';
assert.ok(['take', 'anonymous', 'other', 'reduce', 'click', 'cold', 'drag', 'escape', 'manual', 'motion', 'wheel', 'switch', 'reenter'].includes(scenario));
const cold=scenario==='cold';
const destination=scenario==='other'?'gargantua-bh':'vela-pulsar';
if (scenario==='anonymous') location.search='';
if (scenario==='reduce') reduced.matches=true;
tick();
assert.equal(scene.currentSystemId,'imperial-core');
if(scene.undockState.active)press('Escape');
press('Digit1'); tick();
assert.equal(scene.cameraMode,'chase');
assert.equal(scene.startWarp('missing'),false);
assert.equal(scene.startWarp('imperial-core'),false);
press('KeyM',false);
assert.equal(drawerEl.hidden,true);
if(scenario==='click')mapButton.click();
else press('KeyM',true);
assert.equal(drawerEl.hidden,false);
const dstCard=cards.find(c=>c.dataset.sysId===destination);
assert.ok(dstCard);
// Inject an unresolved model and linking stage to exercise both deadlines;
// this is a worst-case logic fixture, not a measured browser load time.
if(cold)scene.carrierPending=true;
const sampled=[];
const t0=elapsed;
dstCard.click();
assert.equal(drawerEl.hidden,true);
assert.equal(scene.startWarp('ancient-gate'),false);
assert.equal(scene.warpState,cold?'aligning':'charging');
const mark=(key)=>{sampled.push({key,ms:Math.round((elapsed-t0)*1000)})};
mark(scene.warpState);
let lastSystem=scene.currentSystemId;
for(let n=0;scene.warpState!=='idle' && n<680;n++){
 const previous=scene.warpState;
 tick();
 if(cold && scene.stagedSystem)scene.stagedSystem.linking=true;
 if(previous!==scene.warpState)mark(scene.warpState);
 if(scene.currentSystemId!==lastSystem) {lastSystem=scene.currentSystemId;mark(lastSystem)}
}
assert.equal(scene.warpState,'idle');
assert.equal(scene.currentSystemId,destination);
assert.equal(scene.cameraMode,'system');
assert.equal(scene.getWarpCinemaState().active,false);
assert.deepEqual(sampled.map(s=>s.key),[...(cold?['aligning']:[]),'charging','streaking',destination,'exit','idle']);
if(!cold) assert.ok(Math.abs((elapsed-t0)-4.9)<1e-5);
if(cold){
 assert.ok(sampled.find(x=>x.key==='charging').ms>=3999);
 assert.ok(sampled.find(x=>x.key==='vela-pulsar').ms-sampled.find(x=>x.key==='streaking').ms>=4999);
}
const shouldHold=hasTake && !['anonymous','other','reduce'].includes(scenario);
const arrived=elapsed;
const startPos=scene.camera.position.clone(),startLook=scene.camera.quaternion.clone();
const startShip=scene.shipPos.clone();
const startFov=scene.camera.fov;
const hull=startShip.clone().project(scene.camera); const sourceStar=scene.primaryStarPos.clone().project(scene.camera);
assert.equal(scene.sysIntro.t===0,shouldHold);
if(shouldHold){
 assert.ok(hull.x < -.1 && hull.y < -.12 && sourceStar.x>.1 && sourceStar.y>-.1);
 assert.ok(Math.abs(hull.x)<.9 && Math.abs(sourceStar.x)<.9);
}
let heldFrames=0;
const cancel=['drag','escape','manual','motion','wheel','switch','reenter'].includes(scenario);
while(scene.sysIntro.active && scene.sysIntro.t===0 && heldFrames<100){
 assert.ok(scene.shipGroup.visible);
 assert.equal(scene.revealPending,true);
 assert.equal(scene.orbitGuideGroup.visible,false);
 assert.equal(scene.getOverlayMarkers().length,0);
 assert.equal(scene.camera.fov,44);
 assert.ok(scene.camera.position.distanceTo(startPos)<1e-8);
 assert.ok(1-Math.abs(scene.camera.quaternion.dot(startLook))<1e-10);
 assert.ok(scene.shipPos.distanceTo(startShip)<1e-8);
 if(cancel && heldFrames===10){
  if(scenario==='escape')press('Escape');
  if(scenario==='manual')scene.beginManualFlight();
  if(scenario==='drag')scene.handleOrbitDrag(8,1);
  if(scenario==='wheel')scene.handleWheel(-1);
  if(scenario==='switch')press('Digit1');
  if(scenario==='motion')reduced.matches=true;
  if(scenario==='reenter')assert.equal(scene.startWarp('ancient-gate'),true);
 }
 tick();heldFrames++;
}
const heldMs=Math.round((elapsed-arrived)*1000);
if(!cancel && shouldHold)assert.ok(heldMs>=1999 && heldMs<2040,heldMs);
if(!shouldHold)assert.equal(heldMs,0);
if(cancel && shouldHold){
 assert.equal(heldFrames,11);
 for(let i=0;i<70;i++)tick();
 if(['manual','escape','switch'].includes(scenario))assert.equal(scene.cameraMode,'chase');
 if(['drag','wheel'].includes(scenario))assert.equal(scene.sysIntro.active,false);
 if(scenario==='motion')assert.ok(scene.sysIntro.t>0);
 if(scenario==='reenter')assert.notEqual(scene.warpState,'idle');
}else {
 for (let n=0;n<90 && scene.sysIntro.active;n++)tick();
 assert.equal(scene.sysIntro.active,false);
 assert.equal(scene.cameraMode,'system');
 assert.equal(scene.shipGroup.visible,false);
 assert.ok(scene.camera.position.distanceTo(scene.sysOrbitCenter)>1000);
 press('Escape');
 assert.equal(scene.cameraMode,'chase');
}
console.log(JSON.stringify({scenario,hasTake,heldMs,heldFrames,initialFov:startFov,stages:sampled,exit:scene.cameraMode,hull:hull.toArray(),star:sourceStar.toArray()}));
