import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { exercise } from './browser.mjs';

// Untouched Explore release at the lease base. No injected geometry or state overrides.
assert(process.env.NATIVE_DIR,'Set NATIVE_DIR to the directory with atlas-explore.html');
await exercise(resolve(process.env.NATIVE_DIR,'atlas-explore.html'),'native-baseline',async ({open,record,metadata}) => {
  metadata.route = 'deep-approach:bh-belt';
  metadata.candidateIntegrated = false;
  const page = await open(1152,720,'?system=gargantua-bh');
  const probe = async (step,shoot=true) => record(page,step,await page.evaluate(()=>{
    const game = window.__ATLAS_EXPLORE__;
    const {systemId,cameraMode,wonderDiveActive,wonderDiveBodyId,lockedWonderId,wonderDiveName} = game.getStatus();
    const {autopilotActive,autopilotTargetId,autopilotTargetName,autopilotDistance} = game.getFlightTelemetry();
    return {systemId,cameraMode,wonderDiveActive,wonderDiveBodyId,lockedWonderId,wonderDiveName,
      autopilotActive,autopilotTargetId,autopilotTargetName,autopilotDistance,position:game.getFlightVector().position};
  }),shoot);
  try {
    await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='gargantua-bh');
    await page.keyboard.press('g');
    await page.locator('.colony-filter-pill').filter({hasText:'天文现象'}).click();
    const label = page.locator('.colony-item[data-body-id="bh-belt"] strong');
    assert.equal(await label.textContent(),'洛希碎岩陨石带');
    await probe('catalog');
    await label.click();
    const enter = await probe('showcase-enter',false);
    assert.equal(enter.wonderDiveBodyId,'bh-belt');
    assert(enter.wonderDiveActive && enter.lockedWonderId==='bh-belt');
    await page.keyboard.press('g');
    await page.waitForFunction(p=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((v,i)=>v-p[i]))>1,enter.position);
    const observe = await probe('showcase-observe');
    assert(observe.wonderDiveActive && observe.wonderDiveBodyId==='bh-belt');
    await page.keyboard.press('Escape');
    const exit = await probe('showcase-exit',false);
    assert.equal(exit.wonderDiveActive,false);
    metadata.entry = await page.evaluate(()=>window.__ATLAS_EXPLORE__.approachWonder('bh-belt'));
    assert.equal(metadata.entry?.id,'bh-belt');
    const start = await probe('approach-enter',false);
    assert(start.autopilotActive && start.autopilotTargetId==='bh-belt');
    await page.waitForFunction(p=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((v,i)=>v-p[i]))>1,start.position);
    const live = await probe('approach-observe');
    assert(live.autopilotActive && live.autopilotTargetId==='bh-belt' && live.autopilotDistance>0);
    await page.keyboard.press('n');
    const stop = await probe('approach-exit',false);
    assert(!stop.autopilotActive && !stop.autopilotTargetId && !stop.wonderDiveActive);
    await page.keyboard.press('2');
    assert.equal((await probe('return-system')).cameraMode,'system');
  } catch (error) {
    await probe('failure').catch(()=>{});
    throw error;
  }
});
