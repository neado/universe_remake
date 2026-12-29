// Offline integration gate. Executes the actual top-level control functions
// and Three scene methods, with no renderer, DOM automation or live saves.
import { flightWorld, flightProfile } from '../src/scene/earth-moon-flight.js';
import { marsReturnPose } from '../src/scene/mars-entry.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import * as movement from '../src/aurora-motion.js';
import * as survey from '../src/aurora-survey.js';
import * as travel from '../src/lunar-link.js';
import * as instrument from '../src/orbit-instrument.js';
import { AtlasScene } from '../src/scene.js';
import { advanceApproach, ORBIT_LEVEL } from '../src/scene/planet-approach.js';
import { ExpeditionLedger } from '../src/expedition-ledger.js';
import { SOLAR_BODIES, terrainHeight } from '../src/world-data.js';
import { leaveWindmill } from '../src/windmill-task.js';
import { ROOM_COPY } from '../src/courtyard-play.js';

const source = readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.match(html,/data-action="lunar-link" id="lunar-link"/);
assert.match(source,/event.code === 'KeyY'\) \{ lunarShuttle\(\); return;/);
assert.match(source,/case 'KeyX'.*fieldBoard\(\)/);
assert.match(source,/case 'Space'.*launch\(\)/);
const functions = [
  'captureSolarContext','currentMoonEntries','selectedMoonEntry','resolveLandingTarget',
  'resetGroundMotion','enterSurface','toggleCourse','togglePortrait','movementAction','atHatch',
  'recordDiscovery','activeLunarLink','ridingLunarLink','lunarShuttle','fieldInput','commitSurveyInput',
  'updateSurveyHUD','updateMovementHUD','performAction','runGround','updatePlayer',
  'fieldBoard','boardShip','findMarker','setApproach','finishApproach','changeFlight',
  'launch','enterOrbitMode','returnToObservation',
].map(name => {
  const start = source.indexOf('function '+name+'(');
  const end = source.indexOf('\n}',start);
  assert(start>=0 && end>start,name);
  return source.slice(start,end+2);
}).join('\n');
const stationLabels = source.match(/const STATION_WING_LABELS = [^;]+;/)[0];
const noop = ()=>{};

function journey(hz,reduced) {
  let now = 0;
  const db = new Map(), storage = {getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const state = {
    seed:'ATLAS-7',view:'solar',selectedPlanet:'earth',selectedMoon:'moon',selectedSystemId:'sol',
    player:{},shield:100,discoveredIds:new Set(),surfaceDelta:1/hz,reduceEffects:reduced,
    // Match the current main.js state shape used by resetGroundMotion.
    groundLens:{side:1,zoom:1},
  };
  const elements = new Map();
  function byId(id) {
    if (!elements.has(id)) elements.set(id,{
      hidden:true,textContent:'',disabled:false,value:0,dataset:{},style:{},
      lastElementChild:{textContent:''},classList:{add:noop,remove:noop,toggle:noop},
      querySelector:s=>byId(id+' '+s),getAttribute:noop,setAttribute:noop,
    });
    return elements.get(id);
  }
  const camera = new THREE.PerspectiveCamera(50,16/9,.05,2500);
  const scene = Object.assign(Object.create(AtlasScene.prototype),{
    view:'surface',scene:new THREE.Scene(), camera, ratio:1, state,
    seed:state.seed+':moon', time:0, qualityMode:'low',
    balanceSurfaceResolution:noop,getCachedEnvMap:()=>null,
    goal:new THREE.Vector3(), offset:new THREE.Vector3(), target:new THREE.Vector3(),
    direction:new THREE.Vector3(),angles:new THREE.Euler(0,0,0,'YXZ'),
  });
  const bindings = {
    flightWorld,flightProfile,marsReturnPose,leaveWindmill,ROOM_COPY,
    drawWindControls:noop,windContext:()=>null,windPrompt:()=>null,
    ...movement,...survey,...travel,...instrument,advanceApproach,ORBIT_LEVEL,terrainHeight,SOLAR_BODIES,
    performance:{now:()=>now},document:{pointerLockElement:null,querySelector:s=>byId(s)},canvas:{},state,scene,byId,
    held:new Set(),screenPad:{keys:new Set(),mode:'chart'},systemRequestToken:0,surfaceRequestToken:0,audio:{play:noop},
    ledger:new ExpeditionLedger({storage}),reduceFlightMotion:()=>reduced,
    toast:noop,updateInterface:noop,updateHabitatViews:noop,requestAppFrame:noop,
    fieldHUD:{motion:noop,keys:()=>new Set()},
    worldDisplayName:body=>body.name,
    clamp:(x,min,max)=>Math.min(max,Math.max(min,x)),renderPlanetList:noop,
    atlasWarpDrive:{isActive:()=>false},
  };
  // Use this realm so the ledger's plain-object guard sees real game values.
  const app = vm.compileFunction(stationLabels+'\n'+functions+
    '\nreturn {enterSurface,updatePlayer,updateSurveyHUD,performAction,lunarShuttle,fieldBoard,toggleCourse,togglePortrait,movementAction,fieldInput,boardShip,launch,returnToObservation};',
    Object.keys(bindings))(...Object.values(bindings));
  assert(app.enterSurface());
  scene.buildSurface(state.survey.sites);
  const link = scene.getLunarLink();
  assert(link && scene.data.biome.airless);
  const p = state.player, tick = () => { now+=1000/hz; app.updatePlayer(1/hz); };
  function until(done,n=25) {
    for(let i=0;i<n*hz && !done();i++) tick();
    assert(done(),'timeout: '+link.phase);
  }
  until(()=>!state.approach,45);
  assert.equal(state.surfaceTarget.id,'moon');
  app.updateSurveyHUD();
  assert.equal(byId('lunar-link').hidden,false);
  assert.match(byId('lunar-link span').textContent,/干涉站/);
  assert.equal(state.survey.sites[0].type,'ship');
  const wingId = 'station-wing:moon:vacuum';
  function traverse(dest) {
    app.performAction('lunar-link');
    assert.equal(link.phase,'stepOn');
    app.lunarShuttle(); // accidental repeat must not move or skip the journey
    app.fieldBoard(); app.performAction('board'); app.performAction('launch');
    app.toggleCourse(); app.togglePortrait(); app.movementAction('Space'); app.fieldInput('home');
    assert(!state.approach && !state.course && !state.portrait && !state.survey.navigate);
    assert.equal(state.motion.jumpQueue,0);
    until(()=>link.phase==='ride');
    for(let i=0;i<hz*2;i++)tick();
    assert(link.t>.34 && link.t<.66);
    const t = link.t;
    state.paused=true;tick();assert.equal(link.t,t);state.paused=false;
    scene.updateSurface(1/hz);
    const {car} = scene.data.lunarCar;
    assert(car.position.distanceTo(scene.data.player.position)<.001);
    for(const obj of scene.getSurfaceObstacles())assert(Math.hypot(p.x-obj.x,p.z-obj.z)>obj.r+.44);
    until(()=>link.phase==='arrived');
    assert.equal(link.dock,dest);
    app.updateSurveyHUD();
    assert.match(byId('lunar-link span').textContent,/下车/);
    assert(!state.approach);
    app.lunarShuttle();
    until(()=>link.phase==='idle');
    assert(Math.hypot(p.x-link.exits[dest].x,p.z-link.exits[dest].z)<.01);
  }
  traverse(1);
  assert(state.discoveredIds.has(wingId));
  const restored = new ExpeditionLedger({storage});
  assert.equal(restored.snapshot().discoveries.filter(s=>s.id===wingId).length,1);
  assert(!app.boardShip()); // no orbit shortcut at the science wing
  traverse(0);
  assert(survey.siteDistance(p,state.survey.sites[0])<=10);
  app.performAction('walk-home'); // same handler as X
  assert(state.approach?.hold);
  tick();assert.equal(state.approach.level,1.8);
  app.launch();
  until(()=>state.view==='orbit',46);
  assert.equal(state.orbitBody.id,'moon');assert.equal(state.orbitBody.parentId,'earth');
  assert.equal(state.orbitReturnContext.selectedMoon,'moon');
  app.returnToObservation();
  assert.equal(state.view,'solar');assert.equal(state.selectedMoon,'moon');
  return {hz,reduced,length_m:+link.length.toFixed(2),orbited:state.orbitBody.id};
}
const runs=[journey(30,false),journey(60,true),journey(120,false)];
const target={id:'moon',isMoon:true,seed:'ATLAS-7:moon'};
const station={archetype:'vacuum',wingAnchor:{x:19.6,z:-15.4}};
const sites=survey.createSurvey(target,new Set()).sites;
const create=(target,obstacles=[])=>travel.createLunarLink(target,station,sites,()=>0,obstacles);
for(const bad of [{...target,id:'phobos'},{...target,procedural:true},{...target,isMoon:false}]) assert.equal(create(bad),null);
assert.equal(create(target,[{x:9,z:-6,r:1}]),null);
const empty=create(target),remote={...empty.exits[1],yaw:0},m=movement.createMotion();
assert(!travel.useLunarLink(empty,{x:80,z:80},m,false));
assert(travel.useLunarLink(empty,remote,m,false));assert.equal(empty.phase,'call');
for(let i=0;i<300;i++)travel.tickLunarLink(empty,remote,1/60);
assert.equal(empty.dock,1);assert(!travel.occupied(empty));assert.equal(remote.x,empty.exits[1].x);
console.log(JSON.stringify({status:'PASS',runs,emptyRecall:true,scope:'Node / Three scene and controls, not GPU or device QA'}));
