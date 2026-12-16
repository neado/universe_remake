import assert from 'node:assert/strict';
import { inspect } from './browser.mjs';

const [, , file, out] = process.argv;
await inspect(file, out, async (page,url,snap) => {
  const status = () => page.evaluate(() => {
    const api = window.__ATLAS_EXPLORE__;
    const {systemId,lockedWonderId,wonderDiveActive,wonderDiveBodyId,openingActive} = api.getStatus();
    const {autopilotActive,autopilotTargetId,autopilotDistance} = api.getFlightTelemetry();
    return {systemId,lockedWonderId,wonderDiveActive,wonderDiveBodyId,openingActive,
      autopilotActive,autopilotTargetId,autopilotDistance};
  });
  await page.goto(url + '?system=gargantua-bh', { waitUntil:'domcontentloaded' });
  await page.waitForFunction(() => !!window.__ATLAS_EXPLORE__?.getStatus());
  let state = await status();
  console.log('start', state);
  assert.equal(state.systemId,'gargantua-bh');
  if (state.openingActive) await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__ATLAS_EXPLORE__.getStatus().openingActive);
  // Exact registered deep-approach path, via the existing public Explore API.
  const target = await page.evaluate(() => window.__ATLAS_EXPLORE__.approachWonder('bh-lava'));
  assert.equal(target?.id,'bh-lava');
  state = await status();
  console.log('enter', target, state);
  assert.equal(state.autopilotTargetId,'bh-lava');
  assert.equal(state.lockedWonderId,'bh-lava');
  await page.waitForTimeout(1100);
  await snap('09-approach');
  assert.ok(await page.evaluate(() => window.__ATLAS_EXPLORE__.stopApproach()));
  state = await status();
  console.log('stop', state);
  assert.equal(state.autopilotActive,false);
  assert.equal(state.autopilotTargetId,null);
  // Also enter the guided cinematic using the actual catalogue button.
  const item = page.locator('[data-body-id="bh-lava"] strong');
  if (!(await item.isVisible())) await page.keyboard.press('g');
  await item.click();
  state = await status();
  console.log('guide',state);
  assert.equal(state.wonderDiveActive,true);
  assert.equal(state.wonderDiveBodyId,'bh-lava');
  await page.keyboard.press('g');
  await page.waitForTimeout(1300);
  await snap('10-showcase');
  await page.keyboard.press('Escape');
  state = await status();
  console.log('exit',state);
  assert.equal(state.wonderDiveActive,false);
  assert.equal(state.autopilotActive,false);
});
