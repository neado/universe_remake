// Only the existing explore build. Never inject the candidate into the game.
import assert from 'node:assert/strict';
import {inspect} from './browser.mjs';
const [file,out]=process.argv.slice(2);
const target='car-comet';
await inspect(file,out,{width:1056,height:650},'?system=carina-pillars',async (p,shot)=>{
  const records=[];
  const record=async label=>{
    const data=await p.evaluate(()=>{
      const s=window.__ATLAS_EXPLORE__.getStatus(), f=s.flightTelemetry;
      return {system:s.systemId,lock:s.lockedWonderId,dive:s.wonderDiveBodyId,active:s.wonderDiveActive,
        camera:s.cameraMode,title:document.getElementById('scan-title').textContent,
        desc:document.getElementById('scan-desc').textContent,approaching:f.autopilotTargetId,
        autopilot:f.autopilotActive,distance:f.autopilotDistance,pass:s.skyPass};
    });
    console.log(label,data);
    assert.equal(data.system,'carina-pillars');
    records.push({label,...data});
    return data;
  };
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='carina-pillars');
  await p.evaluate(()=>window.__ATLAS_EXPLORE__.setQuality('perf'));
  await p.keyboard.press('g');
  await p.locator('.colony-filter-pill').filter({hasText:'天文现象'}).click();
  await p.locator('.colony-item[data-body-id="car-comet"] strong').click();
  await p.keyboard.press('g');
  const tour=await record('guide');
  assert.equal(tour.dive,target); assert.equal(tour.active,true);
  assert.match(tour.title,/船底座长尾冰彗星/); assert.match(tour.desc,/离子尾/);
  await shot('guide');
  await p.keyboard.press('Escape');
  const back=await record('tour exit');
  assert.equal(back.active,false); assert.equal(back.camera,'chase');
  // Native approach API addresses the exact ID (N alone defaults to a reticle target).
  const result=await p.evaluate(id=>window.__ATLAS_EXPLORE__.approachWonder(id),target);
  assert.equal(result.id,target);
  const entry=await record('deep-approach:car-comet');
  assert.equal(entry.approaching,target); assert.equal(entry.autopilot,true);
  await p.waitForFunction(d=>{
    const f=window.__ATLAS_EXPLORE__.getStatus().flightTelemetry;
    return f.autopilotActive && f.autopilotDistance!==d;
  },entry.distance);
  const flight=await record('motion');
  assert.equal(flight.lock,target); assert.equal(flight.approaching,target);
  await p.keyboard.press('n');
  assert.equal((await record('approach exit')).autopilot,false);
  await p.locator('#sky-start').click();
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().skyPass?.id==='car-comet',null,{timeout:240000});
  await p.locator('#sky-guide').click();
  for (const seen of [1,3,7]) {
    await p.waitForFunction(mask=>window.__ATLAS_EXPLORE__.getStatus().skyPass?.seen===mask,seen,{timeout:240000});
    const obs=await record('sample '+seen);
    assert.equal(obs.pass.id,target);
    await shot('sample-'+seen);
  }
  assert.equal(records.at(-1).pass.done,true);
  await p.locator('#sky-start').click();
  assert.equal((await record('pass exit')).pass,null);
  return records;
});
