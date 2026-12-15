import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { buildStarCatalog } from '../src/star-catalog.js';
import { companionLabel } from '../src/data/companion-label.js';
import { flybyFor, routeEntry } from '../src/atlas-flybys.js';
import { createDestinations, destinationSubtitle, searchDestinations } from '../src/atlas-destinations.js';

const reportDir = process.env.ATLAS_CHECK_DIR || 'D:/SolarAtlasLogs/atlas-destinations';
await mkdir(reportDir, { recursive: true });
const startedAt = Date.now();
const checks = [];
const check = (name, fn) => {
  fn();
  checks.push({ name, status: 'PASS' });
};

try {
  const galaxy = buildStarCatalog('ATLAS-7', 6200);
  const entries = createDestinations(galaxy);
  const requireResult = (query, predicate, customNames) => {
    const results = searchDestinations(entries, query, customNames);
    const match = results.find(predicate);
    assert.ok(match, `search ${JSON.stringify(query)} did not return expected destination`);
    return match;
  };

  check('catalog contains all 6200 generated stars', () => {
    assert.equal(galaxy.length, 6200);
    assert.equal(entries.filter(entry => entry.key.startsWith('star:sys-')).length, 6200);
  });
  check('Earth and Moon resolve to navigable solar body IDs', () => {
    const earth = requireResult('Earth', entry => entry.systemId === 'sol' && entry.bodyId === 'earth' && entry.scale === 8);
    const moon = requireResult('月球', entry => entry.systemId === 'sol' && entry.bodyId === 'earth' && entry.moonId === 'moon');
    assert.equal(earth.key, 'body:sol:earth');
    assert.equal(moon.key, 'moon:sol:moon');
  });
  check('TRAPPIST-1e resolves to its preset system and body', () => {
    const planet = requireResult('TRAPPIST-1e', entry => entry.systemId === 'trappist-1' && entry.bodyId === 'trappist-1e');
    assert.equal(planet.scale, 7);
  });
  check('Sirius B is a white dwarf in the search index and flyby, not an ice giant', () => {
    const isB = entry => entry.key === 'body:sirius:sirius-b-dwarf';
    for (const q of ['Sirius B', '天狼星 B', '天狼星B', '白矮星', 'White dwarf', 'sirius-b-dwarf']) {
      assert.equal(requireResult(q, isB).subtitle, '天狼星 · 白矮星伴星');
    }
    for (const q of ['ice-giant', 'ice', '行星']) {
      const matches = searchDestinations(entries, q, {}, entries.length);
      assert.ok(!matches.some(isB));
      assert.ok(matches.some(entry => entry.key === 'body:sirius:sirius-4'));
    }
    const site = flybyFor('sirius', 'sirius-b-dwarf');
    assert.equal(site, routeEntry('#fly-sirius-b-dwarf'));
    assert.equal(site.en, 'White dwarf');
    assert.equal(flybyFor('sol', 'earth').en, 'Planet');
    assert.equal(companionLabel('sirius', 'sirius-star'), null);
    assert.equal(companionLabel('sirius', 'sirius-b-dwarf-1'), null);
    assert.equal(companionLabel('other', 'sirius-b-dwarf'), null);
  });
  check('show legacy Sirius B observations without rewriting the record', () => {
    const old = Object.freeze({ scale: 7, systemId: 'sirius', bodyId: 'sirius-b-dwarf',
      moonId: null, name: 'Sirius B · 白矮星伴星', subtitle: '天狼星 · Sirius A/B 双星系 · 行星' });
    assert.equal(destinationSubtitle(old), '天狼星 · Sirius A/B 双星系 · 白矮星伴星');
    for (const patch of [{ systemId: 'other' }, { moonId: 'sat' }, { scale: 8 },
      { bodyId: 'sirius-4' }, { subtitle: '自定义备注' }, { subtitle: '天狼星 · 白矮星伴星' }]) {
      const record = { ...old, ...patch };
      assert.equal(destinationSubtitle(record), record.subtitle);
    }
  });
  check('cosmic hierarchy aliases match their scale entries', () => {
    const result = requireResult('拉尼亚凯亚', entry => entry.key === 'scale:2');
    assert.equal(result.scale, 2);
  });
  check('custom names support objects and Maps', () => {
    const sample = galaxy[123];
    const objectMatch = requireResult('我的导航名', entry => entry.systemId === sample.id, { [sample.id]: '我的导航名' });
    const mapMatch = requireResult('自定义月球', entry => entry.moonId === 'moon', new Map([['moon:sol:moon', '自定义月球']]));
    assert.equal(objectMatch.scale, 5);
    assert.equal(mapMatch.key, 'moon:sol:moon');
  });
  check('matching ranks exact names above partial aliases and honors limits', () => {
    const results = searchDestinations(entries, 'Earth');
    assert.equal(results[0].key, 'body:sol:earth');
    assert.equal(searchDestinations(entries, 'Earth', {}, 1).length, 1);
    assert.deepEqual(searchDestinations(entries, '   '), []);
  });

  const elapsedMs = Date.now() - startedAt;
  const report = {
    status: 'PASS',
    checks,
    destinationCount: entries.length,
    proceduralStarCount: galaxy.length,
    keyExamples: {
      earth: requireResult('地球', entry => entry.bodyId === 'earth' && entry.systemId === 'sol').key,
      moon: requireResult('月球', entry => entry.moonId === 'moon' && entry.systemId === 'sol').key,
      trappist1e: requireResult('TRAPPIST-1e', entry => entry.bodyId === 'trappist-1e').key,
      proceduralStar: `star:${galaxy[0].id}`,
      orionLandmark: 'landmark:betelgeuse',
    },
    scaleMap: { 0: '宇宙网', 1: '巨引源', 2: '拉尼亚凯亚', 3: '本超星系团', 4: '本星系群', 5: '银河系', 6: '太阳邻域', 7: '恒星系/预置系外行星', 8: '太阳系', 9: '行星地表', 10: '猎户臂' },
    elapsedMs,
    reportPath: `${reportDir}/check-destinations.json`,
  };
  await writeFile(`${reportDir}/check-destinations.json`, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report));
} catch (error) {
  const report = {
    status: 'FAIL',
    checks,
    error: { name: error?.name, message: error?.message, stack: error?.stack },
    elapsedMs: Date.now() - startedAt,
    reportPath: `${reportDir}/check-destinations.json`,
  };
  await writeFile(`${reportDir}/check-destinations.json`, `${JSON.stringify(report, null, 2)}\n`);
  console.error(JSON.stringify(report));
  process.exitCode = 1;
}
