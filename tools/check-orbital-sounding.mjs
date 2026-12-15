// Real main entry points with no DOM/GPU. Drive native warp; verify its handoff,
// actual Jovian shader uniforms, safe non-landable paths and ledger retention.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as instrument from '../src/orbit-instrument.js';
import {SOLAR_BODIES} from '../src/world-data.js';
import {createAtlasWarpDrive} from '../src/scene/atlas-warp-drive.js';
import {createGrandOrbitStage} from '../src/scene/grand-orbit.js';
import {ExpeditionLedger} from '../src/expedition-ledger.js';

const source = readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const names = ['performAction','startIntraWarpToTarget','captureSolarContext','selectedBody','currentMoonEntries',
 'selectedMoonEntry','resolveCurrentOrbitWarpTarget','resolveLandingTarget','enterSurface','enterOrbitMode',
 'updateApproachHUD','soundJupiter','recordDiscovery','returnToObservation'];
const fns = names.map(name=>{
 const i=source.indexOf('function '+name+'('),j=source.indexOf('\n}',i);
 assert(i>=0 && j>i,name);
 return source.slice(i,j+2);
}).join('\n');
assert.match(source,/case 'orbit-land': enterSurface\(\);/);
assert.match(source,/case 'KeyL': if \(!event.repeat[^\n]+enterSurface\(\)/);
const noop=()=>{}, elements=new Map(),db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
const byId=id=>{
 if(!elements.has(id))elements.set(id,{hidden:true,classList:{toggle:noop}});
 return elements.get(id);
};
const state={seed:'ATLAS-7',selectedSystemId:'sol',view:'solar',player:{},discoveredIds:new Set()};
const scene={view:'solar',data:{}};
const drive = createAtlasWarpDrive({onSwitchDestination:targetSpec=>app.enterOrbitMode({direct:true,targetSpec})});
const args={...instrument,state,scene,byId,SOLAR_BODIES,PLANET_KINDS:{},formatWarpTargetName:b=>b.name,
 worldDisplayName:b=>b.name,atlasWarpDrive:drive,systemRequestToken:0,surfaceRequestToken:0,
 reduceFlightMotion:()=>false,audio:{play:noop},toast:noop,requestAppFrame:noop,updateInterface:noop,
 updateSurveyHUD:noop,renderPlanetList:noop,updateWarpBanner:noop,ledger:new ExpeditionLedger({storage})};
const app=vm.compileFunction(fns+'\nreturn {'+names.join(',')+'}',Object.keys(args))(...Object.values(args));
const results=[];
for (const id of ['jupiter','saturn','uranus','neptune']) {
 state.selectedPlanet=id;
 const body=app.resolveLandingTarget();
 assert(instrument.orbitOnly(body));
 app.performAction('enter-surface');assert(drive.isActive());
 for(let i=0;i<1800 && drive.isActive();i++)drive.step(1/60);
 assert(!drive.isActive());assert.equal(state.view,'orbit');assert.equal(state.orbitBody.id,id);
 assert(!state.surfaceTarget && !state.survey && !state.approach);
 scene.view='orbit';
 const stage=scene.data.grandOrbit=createGrandOrbitStage({body});
 app.updateApproachHUD();
 assert.equal(byId('expedition-land').hidden,id!=='jupiter');
 if(id==='jupiter'){
   const b=instrument.instrumentBand(scene);
   assert.equal(b.value,0);
   state.paused=true;assert.equal(app.enterSurface(),false);state.paused=false;
   for(const step of [1,2,0,1,2,0]){
     app.performAction('orbit-land');assert.equal(b.value,step);
     assert.equal(byId('expedition-land').textContent,instrument.channelLabels[step]);
     assert.equal(state.view,'orbit');assert(!state.survey && !state.surfaceTarget);
   }
   const saved=new ExpeditionLedger({storage}).snapshot();
   assert.equal(saved.discoveries.filter(x=>x.id==='instrument:sol:jupiter:methane').length,1);
 }else{
   assert.equal(app.enterSurface(),false);
   assert.equal(instrument.instrumentBand(scene),null);
 }
 assert.equal(state.view,'orbit');
 app.returnToObservation();assert.equal(state.view,'solar');assert.equal(state.selectedPlanet,id);
 scene.view='solar';stage.dispose();
 results.push(id);
}
for(const body of [{kind:'gas-giant'},{kind:'ice-giant'},{landable:false},{isStar:true}]){
 assert(instrument.orbitOnly({body}));assert(!instrument.canSoundJupiter({body}));
}
assert(!instrument.orbitOnly({id:'europa',isMoon:true,parentId:'jupiter'}));
assert(!instrument.orbitOnly({id:'mars',kind:'terrestrial'}));
assert(!instrument.canSoundJupiter({id:'jupiter',systemId:'other'}));
assert(!instrument.canSoundJupiter({body:{id:'jupiter',isMoon:true}}));
state.systemSpec={id:'atlas-test',planets:[{id:'tempest',landable:false,kind:'gas-giant',name:'Tempest'}]};
state.currentPlanetSpec=state.systemSpec.planets[0];
app.performAction('enter-surface');assert(drive.isActive());
for(let i=0;i<1800 && drive.isActive();i++)drive.step(1/60);
assert.equal(state.view,'orbit');assert.equal(state.orbitBody.id,'tempest');
app.performAction('orbit-land');assert.equal(state.view,'orbit');
assert(!state.surfaceTarget && !state.survey && !state.approach);
console.log(JSON.stringify({status:'PASS',results,channels:[727,890],ledgerRecords:1,scope:'Node / native controls + warp + Three stages'}));
