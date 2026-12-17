// Actions are only visible keyboard and mouse controls. Exposed game status and DOM are read-only.
import assert from 'node:assert/strict';
import { inspect } from './browser.mjs';
import { ID, ROUTE, SIGHTS, section } from '../../../src/celestial-observers/car-comet/model.js';
const [html,out]=process.argv.slice(2);
assert(html && out,'usage: node flight-instrument.mjs PATH_TO_EXPLORE_HTML EMPTY_OUTPUT_DIRECTORY');
await inspect(html,out,{width:1280,height:800},'?system=carina-pillars',async(p,shot)=>{
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='carina-pillars');
  const guide=p.locator('.colony-filter-pill').filter({hasText:'天文现象'});
  const open=p.locator('[data-car-comet-entry="car-comet"]');
  const scope=p.locator('dialog[data-car-comet-instrument]');
  const key=k=>p.keyboard.press(k);
  const log=[];
  const record=async(label,capture=false)=>{
    const state=await p.evaluate(()=>{
      const s=window.__ATLAS_EXPLORE__.getStatus(),f=s.flightTelemetry;
      const dialog=document.querySelector('dialog[data-car-comet-instrument][open]');
      const host=dialog?.querySelector('[data-view]'),root=host?.shadowRoot;
      const focus=root?.activeElement || document.activeElement;
      return {
        system:s.systemId,camera:s.cameraMode,lock:s.lockedWonderId,
        autopilot:f.autopilotActive,target:f.autopilotTargetId,distance:f.autopilotDistance,
        dive:s.wonderDiveActive,diveId:s.wonderDiveBodyId,focus:focus?.id||focus?.tagName,
        instrument:dialog?.dataset.carCometInstrument||null,
        ...(root?{
          sight:host.dataset.view,stage:host.dataset.ready,
          canvas:[root.querySelector('canvas').width,root.querySelector('canvas').height],
          title:root.querySelector('h2').textContent,reading:root.querySelector('.summary strong').textContent,
          detail:root.querySelector('.note').textContent,measure:root.querySelector('#measure').getAttribute('aria-pressed'),
          values:Object.fromEntries([...root.querySelectorAll('input')].map(e=>[e.id,Number(e.value)])),
        }:{}),
      };
    });
    assert.equal(state.system,'carina-pillars');
    log.push({label,...state});
    console.log(label,state.sight || state.camera,state.reading || state.diveId,state.detail || state.focus);
    if(capture) await shot(label);
    return state;
  };
  const ready=view=>scope.locator('[data-view="'+view+'"][data-ready=full]').waitFor();
  let frozen;
  const sight=async(key,label,capture=true)=>{
    await ready(key);
    const state=await record(label,capture);
    assert.equal(state.instrument,ROUTE); assert.equal(state.sight,key);
    assert.equal(state.title,SIGHTS.find(x=>x[0]===key)[1]);
    assert.deepEqual(state.canvas,[1280,800]); assert.equal(state.camera,'chase');
    assert.equal(state.lock,ID); assert.equal(state.target,ID); assert.equal(state.autopilot,true);
    assert.ok(state.distance>0);
    if(frozen===undefined) frozen=state.distance;
    assert.equal(state.distance,frozen,'flight must be paused behind instrument');
    if(key==='fan') {
      const angle=section(state.values.inclination,state.values.station).opening;
      assert.equal(state.reading,Math.abs(angle).toFixed(1)+'°');
    }
    return state;
  };
  const defaults=s=>{
    assert.equal(s.sight,'fan'); assert.equal(s.reading,'18.0°');
    assert.deepEqual(s.values,{inclination:63,station:64,ripple:60,phase:28});
    assert.equal(s.measure,'false'); assert.equal(s.focus,'MAIN');
  };
  const exit=async label=>{
    await scope.waitFor({state:'detached'});
    const s=await record(label,label==='13-return');
    assert.equal(s.camera,'chase'); assert.equal(s.autopilot,false); assert.equal(s.lock,ID);
    assert.equal(s.focus,'btn-colony'); assert.equal(s.instrument,null);
    frozen=undefined;
  };
  async function showGuide(){
    await key('g');
    await guide.click();
    await open.waitFor();
    assert.equal(await open.count(),1);
    assert.equal(await open.evaluate(e=>e.previousElementSibling?.dataset.bodyId),ID);
  }
  await showGuide();
  await record('01-entry',true);
  await open.click();
  defaults(await sight('fan','02-fan'));
  await scope.locator('#measure').click();
  const tilt=scope.locator('#inclination');
  await tilt.press('Home');
  for(let i=0;i<5;i++) await tilt.press('PageUp');
  const folded=await sight('fan','03-edge');
  assert.equal(folded.values.inclination,0); assert.equal(folded.measure,'true');
  await tilt.press('Home'); await scope.locator('#station').press('End');
  const reverse=await sight('fan','04-reverse');
  assert.equal(reverse.values.station,78); assert.equal(reverse.values.inclination,-90);
  await scope.locator('[data-sight=plasma]').click(); await ready('plasma');
  await scope.locator('#ripple').press('Home');
  assert.equal((await sight('plasma','05-smooth')).reading,'0%');
  await scope.locator('#ripple').press('End');
  assert.equal((await sight('plasma','06-ripple')).reading,'100%');
  await scope.locator('#reset').click(); await ready('fan');
  await key('3'); await sight('dust','07-dust');
  await key('4'); await sight('coma','08-coma');
  await key('5'); const base=await sight('nucleus','09-core');
  const phase=scope.locator('#phase');
  await phase.press('Home'); const low=await sight('nucleus','10-low');
  await phase.press('End'); const high=await sight('nucleus','11-high');
  assert.deepEqual([base.reading,low.reading,high.reading],['28°','-30°','75°']);
  const fraction=s=>Number(s.detail.match(/^可见核面直射占比 ([0-9.]+)%$/)[1]);
  assert.ok(fraction(low)<fraction(base) && fraction(base)<fraction(high));
  await key('6'); await sight('vent','12-vent');
  await scope.locator('#guide').click();
  assert.equal((await record('science')).focus,'back');
  await key('Escape'); assert.equal((await sight('vent','dismiss-science',false)).focus,'guide');
  await key('Escape'); await exit('13-return');
  await showGuide(); await open.press('Enter'); defaults(await sight('fan','reopen',false));
  await scope.locator('#exit').click(); await exit('button-exit');
  for(const id of ['car-belt','car-comet']) {
    await showGuide();
    await p.locator('.colony-item[data-body-id="'+id+'"] strong').click();
    const visit=await record(id+'-guide');
    assert.equal(visit.dive,true); assert.equal(visit.diveId,id);
    assert.equal(visit.instrument,null);
    await key('g'); await key('Escape');
    const back=await record(id+'-end');
    assert.equal(back.dive,false); assert.equal(back.camera,'chase');
    assert.equal(back.instrument,null);
  }
  return log;
});
