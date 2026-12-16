// Run separately, only against a pristine build of Explore. Does not import the candidate.
import assert from 'node:assert/strict';
import { inspect } from './host.mjs';

await inspect(process.argv[2] || 'dist/explore/atlas-explore.html', async (page, url, shoot) => {
  await page.goto(url + '?system=carina-pillars');
  await page.waitForFunction(() => !!window.__ATLAS_EXPLORE__);
  const status = async () => {
    const st = await page.evaluate(() => {
      const {systemId, cameraMode, wonderDiveBodyId, wonderDiveActive, lockedWonderId, wonderDiveName} =
        window.__ATLAS_EXPLORE__.getStatus();
      return {systemId, cameraMode, wonderDiveBodyId, wonderDiveActive, lockedWonderId, wonderDiveName};
    });
    console.log(st);
    assert.equal(st.systemId, 'carina-pillars');
    return st;
  };
  assert.equal((await status()).cameraMode, 'system');
  await page.keyboard.press('Shift+g');
  const title = page.locator('[data-body-id="car-toxic"] strong');
  await title.waitFor({state:'visible'});
  await title.scrollIntoViewIfNeeded();
  assert.equal(await title.innerText(), '琥珀毒雾外行星');
  await shoot('09-guide');
  await title.click();
  await page.keyboard.press('Shift+g');
  const active = await status();
  assert.equal(active.wonderDiveActive, true);
  assert.equal(active.wonderDiveBodyId, 'car-toxic');
  assert.equal(active.lockedWonderId, 'car-toxic');
  assert.match(active.wonderDiveName, /^琥珀毒雾外行星 · .+/);
  assert.equal(await page.locator('#scan-title').textContent(), active.wonderDiveName);
  await page.waitForTimeout(3500);
  await shoot('10-flyby');
  assert.equal((await status()).wonderDiveBodyId, 'car-toxic');
  await page.keyboard.press('Escape');
  const stopped = await status();
  assert.equal(stopped.wonderDiveActive, false);
  assert.equal(stopped.wonderDiveBodyId, null);
  await page.keyboard.press('2');
  assert.equal((await status()).cameraMode, 'system');
}, 1160, 760);
