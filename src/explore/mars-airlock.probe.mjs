import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {bindAtlasSession} from './atlas-session.js';
import {terrainHeight} from '../world-data.js';
import {createExpeditionStation} from '../scene/expedition-station.js';
import {getExpeditionBiome} from '../scene/surface-expedition.js';
import {createSurvey} from '../aurora-survey.js';
import {createSurfaceObstacles} from '../aurora-motion.js';
import {atMarsAirlock, marsAirlockSite, createMarsChamber, chamberAction, stepMarsChamber, CHAMBER} from './mars-airlock.js';
import {createMarsChamberVisual} from './mars-airlock-visual.js';

const W=new Set(['KeyW']), S=new Set(['KeyS']), neutral=new Set();
const c=createMarsChamber();
for(let i=0;i<120;i++)stepMarsChamber(c,W,.05);
assert.ok(c.z>=CHAMBER.innerZ+.18);
assert.equal(c.inspected,false);
assert.ok(chamberAction(c));
assert.equal(chamberAction(c),false);
for(let i=0;i<14;i++)stepMarsChamber(c,W,.05);
assert.equal(c.phase,'in-cycle');assert.ok(c.z>=CHAMBER.innerZ+.18);
for(let i=0;i<64;i++)stepMarsChamber(c,W,.05);
assert.equal(c.phase,'open'); assert.ok(c.z<-3);
assert.ok(chamberAction(c));assert.equal(c.inspected,true);
for(let i=0;i<100;i++)stepMarsChamber(c,S,.05);
assert.ok(c.z>.5);assert.ok(chamberAction(c));
for(let i=0;i<10;i++)assert.equal(stepMarsChamber(c,neutral,.05),false);
for(let i=0;i<10;i++)stepMarsChamber(c,neutral,.05);
assert.equal(c.phase,'done');
assert.equal(chamberAction(c),false);
assert.deepEqual(createMarsChamber(),{phase:'sealed',clock:0,x:0,z:1.10,yaw:0,pitch:0,inspected:false});

// Test the actual Explore mounting controller and its public DOM commands.
// Stub only host graphics/DOM and account storage; use production stations,
// motion fixed-step collisions, survey and session callbacks.
class Element {
 constructor(id){this.id=id;this.children=[];this.hidden=false;this.value='';this.listeners={};}
 focus(){doc.activeElement=this;}
 blur(){doc.activeElement=null;}
 querySelector(q){
  if(q==='.session-sky')return elements.get('sky');
  const match=/^\[value="(.*)"\]$/.exec(q);
  return match ? this.children.find(o=>String(o.value)===match[1]) : null;
 }
 querySelectorAll(){return [];}
 append(el){this.children.push(el);}
 replaceChildren(...el){this.children=el;}
 setAttribute(){}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
 matches(){return false;}
}
const html=readFileSync(new URL('../../explore.html',import.meta.url),'utf8');
const idSet=new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]));
const elements=new Map(Array.from(idSet).map(id=>[id,new Element(id)]));
elements.set('sky',new Element('sky'));
const eventMap={};
function listen(k,f){(eventMap[k]??=[]).push(f);}
const doc=globalThis.document={hidden:false,focus:null,body:{classList:{add(){},remove(){}}},activeElement:null,
 createElement:id=>new Element(id),getElementById:id=>elements.get(id),addEventListener(){}};
globalThis.window={addEventListener:listen};
globalThis.location={search:'?weather-preview=mars',hash:''};
globalThis.Option=class{constructor(text,value){this.value=value;this.textContent=text;}};
globalThis.matchMedia=()=>({matches:false});
let time=0;
Object.defineProperty(globalThis,'performance',{value:{now:()=>time},configurable:true});
const classes=new Set();
elements.get('atlas-session').classList={add:x=>classes.add(x),remove:x=>classes.delete(x)};
const key=(code,down=true)=>{
 const e={code,target:{closest:()=>null},preventDefault(){},stopImmediatePropagation(){}};
 for(const f of eventMap[down?'keydown':'keyup'])f(e);
};
const ui=id=>elements.get('session-'+id);
const click=id=>ui(id).onclick({detail:1});
const pick=(id,value)=>{ui(id).value=value;ui(id).onchange();};
const seed='ATLAS-7:mars', target={id:'mars',systemId:'sol',isMoon:false,procedural:false,seed};
const getGround=(x,z)=>terrainHeight(x,z,seed), biome=getExpeditionBiome(seed,true);
const colony=createExpeditionStation(seed,terrainHeight,biome,{mars:true});
const station=colony.userData;
const site=marsAirlockSite(target,station,getGround);
assert.equal(marsAirlockSite({...target,procedural:true},station,getGround),null);
assert.equal(marsAirlockSite({...target,systemId:'proc-sol'},station,getGround),null);
assert.equal(marsAirlockSite({...target,isMoon:true},station,getGround),null);
const gateProbe={view:'surface',marsAirlockSite:site,survey:{syncing:false},motion:{speed:0},player:{...site}};
assert.ok(atMarsAirlock(gateProbe));
assert.equal(atMarsAirlock({...gateProbe,approach:{}}),false);
assert.equal(atMarsAirlock({...gateProbe,motion:{airborne:true}}),false);
assert.equal(atMarsAirlock({...gateProbe,player:{...site,x:site.x+4}}),false);
const obstacles=createSurfaceObstacles(getGround,{stationAnchor:station.stationAnchor,stationObstacles:station.obstacles,
 sites:createSurvey(target,new Set()).sites,shipDocked:true});
let draws=0,cameraAt=null,contextLost=false;
const rendered=[];
const renderer={autoClear:false,domElement:{clientWidth:960,clientHeight:600},
 shadowMap:{enabled:false},toneMappingExposure:1,getPixelRatio:()=>1,setPixelRatio(){},setRenderTarget(){},resetState(){},
 renderLists:{dispose(){}},getContext:()=>({isContextLost:()=>contextLost}),
 render(scene,camera){assert.equal(this.autoClear,true);draws++;cameraAt=camera.position.toArray();rendered.push(scene.children.length);}};
const ship={renderer,clock:{getDelta(){}},warpState:'idle',currentSystemId:'imperial-core',timeScale:1,
 setTimeScale(){},resize(){},update(){},steerShip(){},startWarp(){throw Error('unexpected warp');}};
const ledger={state:{names:{},discoveries:[]},visits:[],visit(id){this.visits.push(id);},
 discover(){throw Error('airlock must not write discoveries');},updateQuest(){throw Error('airlock must not write quests');}};
const scene=new THREE.Scene();
const atlas={renderer,scene,camera:new THREE.PerspectiveCamera(),view:'galaxy',scale:5,solarTime:0,data:{biome},
 diagnostics:{renderCount:0},resize(){},
 getSurfaceStationInfo:()=>station,getSurfaceObstacles:()=>obstacles,
 setState(s){this.view=s.view;this.scale=s.scaleId;this.model=s;},
 update(){this.diagnostics.renderCount++;}};
const audio={volume:1,orbitalBurn(){},warp(){},portalCross(){}};
const session=bindAtlasSession({host:{atlas,settings:{pixelRatio:1,exposure:1,shadows:false}},
 ship,ledger,audio,resetFlight(){},stopTour(){}});
const frames=n=>{while(n--){time+=50;session.frame({});}};
elements.get('btn-atlas-session').onclick();
pick('scale',8);pick('body','mars');pick('scale',9);
click('skip');frames(5);
assert.equal(session.status().view,'surface');
assert.equal(session.status().approach,undefined);
assert.equal(ui('mars-gate').hidden,false);
assert.match(ui('mars-gate').textContent,/^去/);
// Genuine normal guide from spawn: no injection of the player location.
click('mars-gate');
for(let n=0;n<980 && ui('mars-gate').textContent!=='进入密闭接驳舱';n++)frames(1);
assert.equal(ui('mars-gate').textContent,'进入密闭接驳舱');
assert.ok(Math.hypot(atlas.model.player.x-site.x,atlas.model.player.z-site.z)<2.2);
assert.ok(scene.getObjectByName('Mars EVA transfer stop / painted perimeter'));
pick('weather','storm');
const state=atlas.model;
const oldPilot=JSON.stringify(state.player);
const oldSurvey=JSON.stringify(state.survey);
const oldVisits=JSON.stringify(ledger.visits);
const oldWeather=state.weatherMode;
click('mars-gate');
assert.ok(classes.has('mars-chamber'));assert.equal(session.status().marsChamber.phase,'sealed');
frames(2);assert.ok(draws);assert.equal(cameraAt[1],1.59);
key('KeyW');frames(36);key('KeyW',false);
assert.ok(session.status().marsChamber.pos[1]>CHAMBER.innerZ);
click('mars-use');frames(26);
assert.equal(session.status().marsChamber.phase,'open');
key('KeyW');frames(39);key('KeyW',false);
assert.ok(session.status().marsChamber.pos[1]<-3.0);
click('mars-use');assert.equal(session.status().marsChamber.inspected,true);
key('KeyS');frames(68);key('KeyS',false);
assert.match(ui('mars-use').textContent,/回程/);
click('mars-use');
for(let i=0;i<30 && session.status().marsChamber;i++)frames(1);
assert.equal(session.status().marsChamber,null);
assert.equal(JSON.stringify(state.player),oldPilot);
assert.equal(JSON.stringify(state.survey),oldSurvey);
assert.equal(JSON.stringify(ledger.visits),oldVisits);assert.equal(state.weatherMode,oldWeather);
// Abort half a cycle, reopen, and then abort through the same Escape used by
// the cockpit; it returns to the outdoor Atlas, rather than leaving it.
click('mars-gate');click('mars-use');frames(5);
click('mars-abort');assert.equal(session.status().marsChamber,null);
click('mars-gate');assert.equal(session.status().marsChamber.phase,'sealed');
key('Escape');assert.equal(session.status().marsChamber,null);assert.equal(session.status().view,'surface');
assert.equal(JSON.stringify(state.player),oldPilot);
assert.equal(JSON.stringify(state.survey),oldSurvey);
assert.equal(JSON.stringify(ledger.visits),oldVisits);
assert.ok(rendered.every(n=>n===3));assert.equal(renderer.autoClear,false);
// A lost graphics context ends the visit rather than leaving a frozen mode.
click('mars-gate');assert.ok(session.status().marsChamber);
contextLost=true;
const printError=console.error;let caught=false;
try{console.error=(name,error)=>{caught=/graphics context lost/.test(String(error));};frames(1);}
finally{console.error=printError;contextLost=false;}
assert.ok(caught);
assert.equal(session.status().marsChamber,null);
assert.equal(classes.has('mars-chamber'),false);
assert.equal(JSON.stringify(state.player),oldPilot);
assert.equal(JSON.stringify(state.survey),oldSurvey);
assert.equal(JSON.stringify(ledger.visits),oldVisits);
// Reproduce the independent audit: any existing outdoor guidance must be
// preserved, not silently replaced by false on visiting the chamber.
for (const guide of ['wing','ship',true]) {
  state.survey.navigate=guide;
  const guided=JSON.stringify(state.survey);
  click('mars-gate');
  assert.equal(state.survey.navigate,guide);
  if(guide==='ship'){
    // Normal return without interacting with the ecology board.
    click('mars-use');frames(22);
    assert.equal(session.status().marsChamber.inspected,false);
    click('mars-use');
    for(let i=0;i<30 && session.status().marsChamber;i++)frames(1);
  } else if(guide==='wing'){
    click('mars-use');frames(4);key('Escape');
  } else {
    click('mars-abort');
  }
  assert.equal(session.status().marsChamber,null);
  assert.equal(JSON.stringify(state.survey),guided);
  assert.equal(JSON.stringify(state.player),oldPilot);
  assert.equal(JSON.stringify(ledger.visits),oldVisits);
  assert.equal(state.weatherMode,oldWeather);
}
const vis=createMarsChamberVisual(), resources=new Set();
vis.scene.traverse(n=>{if(n.isMesh){resources.add(n.geometry);resources.add(n.material);}});
let disposed=0;
for(const r of resources)r.addEventListener('dispose',()=>disposed++);
vis.dispose();vis.dispose();
assert.equal(disposed,resources.size);
console.log('PASS · Explore normal Mars approach, collision-aware exterior guide, actual chamber camera walk/use, complete return and abort. Outside pose, mission, weather and ledger exact; no existing saves read.');
