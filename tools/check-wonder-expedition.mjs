/**
 * 宇宙奇观探索游戏核心纯 Node 自动化探针（零 DOM / 零 GPU 依赖）
 * 验证：
 *  1. 宇宙奇观目录完整性（篇章、双抉择、坐标锚点、匹配全部目标恒星系）
 *  2. 奇观发现幂等入账（写入 ExpeditionLedger v2 发现/货舱/信用点 + 刷新持久化 + 自动推进下一神秘信号）
 *  3. 星舰三项探索改装（扫描仪/护盾/引擎）消耗货舱原子升级、资源不足拦截、满级保护及增益对后续奇观奖励生效
 *  4. 六类极端奇观、近轨观测信标与 M1 双尺度辐射场
 */
import assert from 'node:assert/strict';
import {
  COSMIC_WONDERS_CATALOG,
  SHIP_UPGRADE_MODULES,
  WONDER_CHAPTERS,
  WONDER_TOUR_STOPS,
} from '../src/data/cosmic-wonders-catalog.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { ExpeditionLedger, LEDGER_DEFAULT_KEY } from '../src/expedition-ledger.js';
import { createWonderExpedition } from '../src/wonder-expedition.js';
import { createWonderPostcardAlbum } from '../src/wonder-postcards.js';
import {
  createExtremeStarPhenomenon,
  createOrbitWonderBeacon,
} from '../src/scene/extreme-wonders.js';
import { remnantField, remnantSky } from '../src/scene/remnant-sky.js';

function createMemStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log('Running cosmic wonder expedition probe...');

test('30 处奇观目录覆盖 5 大篇章、6 站巡礼航线且每项含双抉择与合法星系锚点', () => {
  assert.equal(WONDER_CHAPTERS.length, 5);
  assert.equal(COSMIC_WONDERS_CATALOG.length, 30);
  assert.equal(WONDER_TOUR_STOPS.length, 6);
  const idSet = new Set();
  const chapterCounts = new Map();
  for (const w of COSMIC_WONDERS_CATALOG) {
    assert.ok(!idSet.has(w.id), `重复奇观 ID: ${w.id}`);
    idSet.add(w.id);
    assert.equal(w.choices.length, 2, `${w.id} 必须提供二选一科学抉择`);
    assert.equal(w.beaconOffset.length, 4);
    assert.ok(w.signalClue.length >= 10 && w.scienceNote.length >= 16);
    chapterCounts.set(w.chapter, (chapterCounts.get(w.chapter) ?? 0) + 1);
  }
  for (const stopId of WONDER_TOUR_STOPS) {
    assert.ok(idSet.has(stopId), `巡礼航线引用了未知奇观: ${stopId}`);
  }
  for (const ch of WONDER_CHAPTERS) {
    assert.ok((chapterCounts.get(ch.id) ?? 0) >= 4, `篇章 ${ch.id} 奇观数量不足`);
  }
});

test('奇观扫描抉择幂等入账 v2 账本、自动推进神秘信号与军衔晋升', () => {
  const storage = createMemStorage();
  const ledger = new ExpeditionLedger({ storage });
  const exp = createWonderExpedition({ ledger });

  const initial = exp.getCodexSummary();
  assert.equal(initial.discoveredCount, 0);
  assert.equal(initial.rank.badge, 'RANK I');
  assert.ok(initial.trackedWonder, '应默认自动推荐首个未发现神秘信号');

  // 匹配土星近轨奇观并选择高回报低轨采样
  const saturnWonder = exp.getWonderForOrbitTarget({ systemId: 'sol', targetId: 'saturn' });
  assert.equal(saturnWonder?.id, 'saturn-cassini');
  const r1 = exp.resolveWonderChoice(saturnWonder.id, 1);
  assert.equal(r1.ok, true);
  assert.equal(r1.alreadyDiscovered, false);
  assert.ok(r1.reward.chromatic > 0 && r1.reward.gold > 0 && r1.credits === 300);

  // 重复结算同一奇观必须幂等拦截
  const dup = exp.resolveWonderChoice(saturnWonder.id, 1);
  assert.equal(dup.alreadyDiscovered, true);
  assert.equal(dup.credits, 0);

  // 再结算 2 处极端奇观验证晋升至 RANK II
  exp.resolveWonderChoice('gargantua-singularity', 1);
  exp.resolveWonderChoice('dyson-twin-arcs', 0);

  // 从同源存储重建账本与探索控制器验证持久化
  assert.ok(storage.getItem(LEDGER_DEFAULT_KEY));
  const reloaded = createWonderExpedition({ ledger: new ExpeditionLedger({ storage }) });
  const summary = reloaded.getCodexSummary();
  assert.equal(summary.discoveredCount, 3);
  assert.equal(summary.rank.badge, 'RANK II');
  assert.ok(summary.credits >= 300 + 520 + 380);
  assert.ok(summary.inventory.chromatic >= 18 + 38 + 26);
});

test('星舰三模块改装扣减资源、持久化并在后续奇观抉择中放大收益', () => {
  const storage = createMemStorage();
  const ledger = new ExpeditionLedger({ storage });
  const exp = createWonderExpedition({ ledger });

  // 空货舱升级应安全拦截
  const failRes = exp.upgradeModule('scanner');
  assert.equal(failRes.ok, false);
  assert.equal(failRes.reason, 'insufficient-resources');

  // 补给足够货舱资源并升级扫描仪与护盾到 Mk.II
  ledger.collect('ferrite', 80);
  ledger.collect('chromatic', 80);
  ledger.collect('carbon', 80);
  ledger.collect('sodium', 80);
  ledger.collect('oxygen', 80);
  ledger.collect('gold', 80);

  const upScan = exp.upgradeModule('scanner');
  assert.equal(upScan.ok, true);
  assert.equal(upScan.level, 2);
  const upShield = exp.upgradeModule('shield');
  assert.equal(upShield.ok, true);
  assert.equal(upShield.level, 2);
  const upEngine = exp.upgradeModule('engine');
  assert.equal(upEngine.ok, true);
  assert.equal(upEngine.level, 2);

  // 验证升级增益（scanner +0.25 + shield riskyBonus +0.30 = 1.55x）作用于冒险抉择
  const res = exp.resolveWonderChoice('mars-olympus', 1);
  assert.equal(res.ok, true);
  // 基础 credits 240 * 1.55 = 372
  assert.equal(res.credits, Math.round(240 * 1.55));
  assert.equal(res.reward.gold, Math.round(8 * 1.55));

  // 重载验证改装等级持久保留
  const reloaded = createWonderExpedition({ ledger: new ExpeditionLedger({ storage }) });
  const up = reloaded.getShipUpgrades();
  assert.equal(up.effects.rangeMult, 1.45);
  assert.equal(up.effects.engineSpeedMult, 1.35);
  assert.equal(SHIP_UPGRADE_MODULES.length, 3);
});

test('M1 总览与近轨保留前后壳深度，共用深潜辐射场且各自维护时钟', () => {
  assert.ok(remnantSky.startsWith(remnantField));
  const [chart, orbit] = [10.2, 1480].map(radius => createExtremeStarPhenomenon('supernova-nebula', radius));
  const cloud = fx => fx.group.getObjectByName('M1_Ejecta');
  const a = cloud(chart), b = cloud(orbit);
  assert.equal(a.scale.x, 10.2);
  assert.equal(b.scale.x, 1480);
  const wind = orbit.group.getObjectByName('Nebula_PulsarWindTorus');
  for (const o of [a, b, wind]) assert.ok(o.material.fragmentShader.startsWith(remnantField));
  assert.equal(b.material.premultipliedAlpha, true);
  assert.equal(b.material.depthWrite, false);
  assert.equal(b.material.uniforms.field.value, a.material.uniforms.field.value);
  const { position, shellCoord } = b.geometry.attributes;
  assert.notEqual(position, shellCoord);
  let near = 0, far = 0;
  for (let i = 0; i < position.count; i++) {
    if (shellCoord.getZ(i) > .9 && position.getZ(i) > .5) near++;
    if (shellCoord.getZ(i) < -.9 && position.getZ(i) < -.5) far++;
  }
  assert.ok(near && far);
  chart.update(2);
  orbit.update(4);
  assert.equal(a.material.uniforms.seconds.value, 2);
  assert.equal(wind.material.uniforms.seconds.value, 4);
  const core = orbit.group.getObjectByName('M1_CompactSource');
  for (const band of [1, 2, 3, 0]) {
    assert.equal(orbit.setBand(band), band);
    assert.equal(orbit.getBand(), band);
    assert.equal(b.material.uniforms.band.value, band);
    assert.equal(wind.material.uniforms.band.value, band);
    assert.equal(core.material.opacity, (band === 1 || band === 2) ? 0.16 : 1);
  }
  assert.equal(orbit.setBand(99), 0);
  chart.dispose();
  orbit.update(6);
  assert.equal(b.material.uniforms.seconds.value, 6);
  orbit.dispose();
});

test('6 类极端天体 3D 奇观与近轨观测信标零 NaN 实例化与动画更新', () => {
  for (const kind of ['black-hole', 'pulsar', 'binary-accretion', 'dyson-array', 'supernova-nebula', 'ancient-stargate']) {
    const fx = createExtremeStarPhenomenon(kind, 120);
    assert.ok(fx && fx.group, `应成功创建 ${kind}`);
    let meshes = 0;
    fx.group.traverse((o) => {
      if (!o.isMesh) return;
      meshes += 1;
      const pos = o.geometry?.attributes?.position;
      if (pos) {
        for (let i = 0; i < Math.min(pos.count, 120); i += 1) {
          assert.ok(Number.isFinite(pos.getX(i)), `${kind} 顶点 X 为 NaN`);
          assert.ok(Number.isFinite(pos.getY(i)), `${kind} 顶点 Y 为 NaN`);
          assert.ok(Number.isFinite(pos.getZ(i)), `${kind} 顶点 Z 为 NaN`);
        }
      }
    });
    assert.ok(meshes >= 2, `${kind} 网格数过低`);
    assert.doesNotThrow(() => fx.update(1.5, 0.016));
    assert.doesNotThrow(() => fx.dispose());
  }

  const beacon = createOrbitWonderBeacon({ accentHex: '#e8c987', radius: 42 });
  const frame = beacon.group.getObjectByName('Beacon_TwinArcFrame');
  const finishes = frame.children.flatMap(wing => wing.children.map(mesh => mesh.material));
  assert.equal(finishes.length, 6);
  assert.ok(finishes.every(mat => mat.isShaderMaterial && mat.fragmentShader === finishes[0].fragmentShader));
  assert.equal(new Set(finishes.map(mat => mat.uniforms.body.value.getHex())).size, 3);
  for (const wing of frame.children) {
    const { position, normal } = wing.children[0].geometry.attributes;
    const outer = (position.count - 8) / 2;
    assert.ok(normal.getX(outer) > .95, '信标外弧中点法线应朝外');
  }
  assert.doesNotThrow(() => {
    beacon.setState({ discovered: false, scanning: false, scanProgress: 0 });
    beacon.update(0.8, 0.016);
    beacon.setState({ discovered: false, scanning: true, scanProgress: 0.65 });
    beacon.update(1.4, 0.016);
    beacon.setState({ discovered: true, scanning: false, scanProgress: 1 });
    beacon.update(2.2, 0.016);
    beacon.dispose();
  });
});

test('验证所有奇观的 systemId 均对应已注册或即将注册的主图谱恒星系目录', () => {
  const knownSys = new Set(STAR_SYSTEMS_CATALOG.map((s) => s.id));
  for (const w of COSMIC_WONDERS_CATALOG) {
    assert.ok(knownSys.has(w.systemId), `奇观 ${w.id} 指向未知恒星系: ${w.systemId}`);
  }
});

test('明信片收藏册持久化、同奇观覆盖更新、账本联动与配额受限自收缩', () => {
  const storage = createMemStorage();
  const ledger = new ExpeditionLedger({ storage });
  const album = createWonderPostcardAlbum({ ledger, storage });

  const sampleImg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  const r1 = album.savePostcard({
    wonderId: 'crab-filament-shell',
    title: '蟹状星云 · 1054 超新星丝状遗迹',
    subtitle: '青绿氧 III 丝网与玫瑰氢 α 壳',
    sourceTag: '真实观测星云',
    dataUrl: sampleImg,
  });
  assert.equal(r1.ok, true);
  assert.equal(r1.saved, true);
  assert.equal(album.count(), 1);

  // 同奇观二次拍摄覆盖更新而非无限堆叠
  album.savePostcard({
    wonderId: 'crab-filament-shell',
    title: '蟹状星云 · 最新角度',
    dataUrl: sampleImg,
  });
  assert.equal(album.count(), 1);
  assert.equal(album.list()[0].title, '蟹状星云 · 最新角度');

  // 验证账本 colonies['atlas-codex'].postcards 同步登记与重载恢复
  assert.ok(ledger.state.colonies['atlas-codex']?.postcards?.includes('pc-crab-filament-shell'));
  const reloaded = createWonderPostcardAlbum({ ledger, storage });
  assert.equal(reloaded.count(), 1);

  // 模拟严格配额受限时自动裁去旧图保住最新明信片落盘
  let limitWrites = 0;
  const tightStorage = {
    data: null,
    getItem() { return this.data; },
    setItem(_k, v) {
      limitWrites += 1;
      if (v.length > 260) throw new Error('QuotaExceededError');
      this.data = v;
    },
  };
  const tightAlbum = createWonderPostcardAlbum({ storage: tightStorage });
  tightAlbum.savePostcard({ wonderId: 'w-a', title: 'A', dataUrl: sampleImg });
  const r2 = tightAlbum.savePostcard({ wonderId: 'w-b', title: 'B', dataUrl: sampleImg });
  assert.equal(r2.ok, true);
  assert.ok(limitWrites >= 2);
});

console.log(`Cosmic wonder expedition probe PASSED (${passed}/6).`);
