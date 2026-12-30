import { readdir, readFile, writeFile, mkdir, stat, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, basename, extname } from 'node:path';
import { build } from 'esbuild';
import { FLIGHT_SCENES } from '../src/data/flight-scenes.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { SHOWCASE_WORLDS } from '../src/gallery/solar-worlds.js';
import { classifyObserverScience } from '../src/gallery/science-classification.js';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = resolve(ROOT, 'dist/gallery');
const MODELS_OUT = resolve(OUT_DIR, 'models');
const MODEL_POSTERS_SRC = resolve(ROOT, 'assets/gallery-posters');
const MODEL_POSTERS_OUT = resolve(OUT_DIR, 'model-posters');
const OBSERVER_POSTERS_SRC = resolve(ROOT, 'assets/observer-posters');
const OBSERVER_POSTERS_OUT = resolve(OUT_DIR, 'observer-posters');
const FLIGHT_POSTERS_SRC = resolve(ROOT, 'assets/flight-posters');
const FLIGHT_POSTERS_OUT = resolve(OUT_DIR, 'flight-posters');
const ARTIFACT_POSTERS_SRC = resolve(ROOT, 'assets/artifact-posters');
const ARTIFACT_POSTERS_OUT = resolve(OUT_DIR, 'artifact-posters');
const POSTERS_OUT = resolve(OUT_DIR, 'posters');
const DRACO_OUT = resolve(OUT_DIR, 'draco');
const DRACO_SRC = resolve(ROOT, 'node_modules/three/examples/jsm/libs/draco/gltf');
const GENERATED_REGISTRY = resolve(ROOT, 'src/gallery/orbit-globes.generated.js');

const GLB_META = {
  'future-courtyard': { title: '水晶庭院基地', category: 'architecture', tag: 'ELYSANTHEM · rev.33', desc: '外骨骼互锁环带骨架与 240 晶面悬浮星核的地球庭院主建筑。' },
  'ancient-stargate': { title: '远古白玉星门', category: 'architecture', tag: '星门遗迹', desc: '双环浮雕与量子跃迁门洞结构。' },
  'atlas-station': { title: '阿特拉斯轨道站', category: 'architecture', tag: '轨道枢纽', desc: '模块化深空科研与停靠轨道空间站。' },
  'colony-complex': { title: '行星殖民综合体', category: 'architecture', tag: '地表基地', desc: '多舱段复合地表前哨与生态穹顶建筑群。' },
  'elysanthem-habitat': { title: 'ELYSANTHEM 生态穹顶', category: 'architecture', tag: '母港核心', desc: '冷珠白陶瓷与香槟金花丝的双弧生态居住单元。' },
  'port-bearing-hub': { title: '母港承重枢纽', category: 'architecture', tag: '双弧母港', desc: '生态巨环核心旋转轴承与主锚结构。' },
  'port-dock-arm': { title: '母港停靠机械臂', category: 'architecture', tag: '双弧母港', desc: '星舰进港引导与补给对接长臂模块。' },
  'research-outpost': { title: '极地科研前哨', category: 'architecture', tag: '地表设施', desc: '轻量化深空考察与信号观测站。' },
  'deep-space-observatory': { title: '深空天文台', category: 'architecture', tag: '观测设施', desc: '轨道级望远镜与光谱阵列载体。' },
  'starship-explorer': { title: '探索者主星舰', category: 'ship', tag: '主力舰', desc: '长程跨星系科研探索主舰完整实体。' },
  'elysanthem-shuttle': { title: 'ELYSANTHEM 登陆艇', category: 'ship', tag: '短程穿梭', desc: '大气再入与轨道-地表摆渡专用穿梭艇。' },
  'escort-frigate': { title: '护航护卫舰', category: 'ship', tag: '舰队武装', desc: '高速巡逻与航道护卫战术舰体。' },
  'colony-fleet': { title: '殖民舰队编组', category: 'ship', tag: '编队资产', desc: '多舰型组合的远征拓荒舰队集群。' },
  'ex27-orion': { title: 'EX-27 猎户战机', category: 'ship', tag: '战术载具', desc: '高机动近轨拦截与突击机型。' },
  'eva-explorer': { title: 'EVA 宇航探索服', category: 'character', tag: '角色资产', desc: '舱外活动与地表科考专用全身宇航服角色。' },
  'fps-viewmodel': { title: '第一人称交互视图', category: 'character', tag: '战斗视角', desc: '战斗与探索模块第一人称手持设备模型。' },
  'ClaudeCode': { title: '特别纪念角色模型', category: 'character', tag: '角色实验', desc: '本地导入的高细节测试角色资产。' },
  'earth-epic': { title: '地球史诗模型（静态 GLB）', category: 'cosmos', tag: '历史静态模', desc: '早期静态地球网格资产（推荐前往「专属天体 → 太阳系 · Sol」查看实时高精地球）。' },
  'nebula-skybox': { title: '深空星云天穹', category: 'cosmos', tag: '环境穹顶', desc: '用于场景氛围渲染的 3D 星云背景天穹。' },
  'asteroid-pack': { title: '小行星碎岩包', category: 'cosmos', tag: '自然天体', desc: '用于星环与小行星带散落的碎岩基础体。' },
};

const SYSTEM_PREFIXES = [
  { match: /^(acen|alpha-cen|proxima)/, systemId: 'alpha-centauri', system: '半人马座 α / 比邻星' },
  { match: /^(t1|trappist)/, systemId: 'trappist-1', system: 'TRAPPIST-1' },
  { match: /^(sirius|sir)/, systemId: 'sirius', system: '天狼星系' },
  { match: /^(vega)/, systemId: 'vega', system: '织女星系' },
  { match: /^(carina|car)/, systemId: 'carina', system: '船底座星域' },
  { match: /^(bh-|gargantua|ghalo|edmunds|mann)/, systemId: 'gargantua', system: '克尔黑洞 · 卡冈图雅' },
  { match: /^(vela)/, systemId: 'vela-pulsar', system: '船帆座脉冲星' },
  { match: /^(cygnus|cyg|bin-)/, systemId: 'cygnus-binary', system: '天鹅座吸积双星' },
  { match: /^(dyson|dys|dgarden|dice|dshep)/, systemId: 'dyson-horizon', system: '戴森阵列星域' },
  { match: /^(crab|cfrost|ctitan)/, systemId: 'crab-nebula', system: '蟹状星云 M1' },
  { match: /^(sanctum|scrown|smirror)/, systemId: 'elysian-sanctum', system: '苍穹白玉星门' },
  { match: /^(imp-)/, systemId: 'imperial-core', system: '帝国核心' },
  { match: /^(ori-)/, systemId: 'orion-belt', system: '猎户座星域' },
  { match: /^(bet-)/, systemId: 'betelgeuse', system: '参宿四星域' },
  { match: /^(arr-)/, systemId: 'arrakis', system: '阿拉基斯' },
  { match: /^(kep-)/, systemId: 'kepler-22', system: 'Kepler-22' },
];

const POSTER_META = {
  'bet-star': { title: '参宿四红超巨星', observer: 'bet-hotjup', tag: '恒星景观' },
  'bh-core': { title: '克尔黑洞视界', observer: 'gargantua-edmunds', tag: '致密奇观' },
  'bin-stars': { title: '天鹅座双星吸积桥', observer: 'cygnus-b', tag: '双星系统' },
  'car-comet': { title: '船底座掠日彗星', observer: 'car-comet', tag: '小天体' },
  'dys-ring': { title: '卡尔达肖夫 II 戴森环', observer: 'dyson-relay-inner', tag: '巨构奇观' },
  'imp-gas': { title: '帝国核心气态巨星', observer: 'imp-gas', tag: '巨行星' },
  'imp-icegiant': { title: '帝国核心冰巨星', observer: 'imp-icegiant', tag: '冰巨星' },
  'kep-22b': { title: 'Kepler-22b 海洋行星', observer: 'world-kep-22b', tag: '系外宜居' },
  'vela-ns': { title: '船帆座脉冲星遗迹', observer: 'vela-b', tag: '脉冲星' },
};

// 6 颗原先被正则漏扫的现成高精度 globe.js/mjs 专用接入配置
const CUSTOM_GLOBE_ADAPTERS = {
  'bin-desert': {
    path: '../celestial-observers/bin-desert/globe.js',
    code: (specExpr) =>
      `() => import("../celestial-observers/bin-desert/globe.js").then((m) => (THREE, radius) => { const s = { ...${specExpr}, radius, pos: [0, 0, 0] }; const emitters = { redPos: new THREE.Vector3(-18, 9, 12), bluePos: new THREE.Vector3(14, 11, 10) }; return m.makeMesa(THREE, s, emitters); })`,
  },
  'bin-lava': {
    path: '../celestial-observers/bin-lava/globe.js',
    code: (specExpr) =>
      `() => import("../celestial-observers/bin-lava/globe.js").then((m) => (THREE, radius) => { const s = { ...${specExpr}, radius, pos: [0, 0, 0] }; const pair = { redPos: new THREE.Vector3(-18, 9, 12), bluePos: new THREE.Vector3(14, 11, 10) }; return m.buildAshIsland(THREE, s, new THREE.Vector3(-12, 8, 10), pair); })`,
  },
  'dys-gas-moon': {
    path: '../celestial-observers/dys-gas-moon/globe.js',
    code: (specExpr) =>
      `() => import("../celestial-observers/dys-gas-moon/globe.js").then((m) => (THREE, radius) => m.buildCryoVeil(THREE, { ...${specExpr}, radius, pos: [0, 0, 0] }, new THREE.Vector3(-12, 8, 10)))`,
  },
  'imp-gas': {
    path: '../celestial-observers/imp-gas/globe.js',
    code: (specExpr) =>
      `() => Promise.all([import("../celestial-observers/imp-gas/globe.js"), import("../celestial-observers/imp-gas/model.js"), import("../scene/celestial-primitives.js")]).then(([m, mod, prim]) => (THREE, radius) => { const s = { ...${specExpr}, radius, pos: [0, 0, 0] }; const sun = new THREE.Vector3(-0.68, 0.48, 0.55).normalize(); const group = new THREE.Group(); const eq = new THREE.Group(); eq.rotation.set(0.34, 0.16, -0.24); group.add(eq); const mat = m.createOlympusGlobeMaterial(THREE, s, sun); const geo = new THREE.SphereGeometry(radius, 128, 84); geo.scale(1, mod.OBLATE || 0.92, 1); const body = new THREE.Mesh(geo, mat); eq.add(body); const ring = prim.createSharedRingMesh(THREE, { planetRadius: radius, innerRatio: 1.32, outerRatio: 2.38, colorHex: "#d7c9b4", density: 0.92, seed: 80417, light: mat.uniforms.uLight }); eq.add(ring); group.userData.planetBody = body; group.userData.olympus = mat.userData.olympus; return { group, update(elapsed, nextSun) { if (nextSun) mat.uniforms.uLight.value.copy(nextSun).normalize(); mat.uniforms.uWeatherTime.value = elapsed; mat.uniforms.phase.value = elapsed * 0.08; } }; })`,
  },
  'proxima-b-i': {
    path: '../celestial-observers/proxima-b-i/globe.mjs',
    code: () =>
      `() => import("../celestial-observers/proxima-b-i/globe.mjs").then((m) => (THREE, radius) => { const globe = m.createCenMoonGlobe(THREE, radius); globe.userData.galleryModes = { label: "照明模式", options: [{ id: "natural", label: "自然光" }, { id: "grazing", label: "低掠阴影" }, { id: "albedo", label: "纯净反照率" }], current: "natural", set(id) { m.setCenMoonMode(globe, id); this.current = id; } }; return globe; })`,
  },
  'velad-i': {
    path: '../celestial-observers/velad-i/globe.mjs',
    code: () =>
      `() => import("../celestial-observers/velad-i/globe.mjs").then((m) => (THREE, radius) => { const ctrl = m.createRemnantIObserver(THREE, { scope: { id: "velad-i", parentId: "vela-d", systemId: "vela-pulsar", isMoon: true }, radius, quality: "high" }); const mesh = ctrl.mesh; mesh.userData.galleryModes = { label: "观测模式", options: [{ id: "natural", label: "自然色" }, { id: "relief", label: "低角地形" }, { id: "strata", label: "层理假色" }], current: "natural", set(id) { ctrl.setBand(id); this.current = id; } }; return { group: mesh, update(_t, sunDir) { if (sunDir) ctrl.setKeyLight(sunDir); } }; })`,
  },
};

function inferSystem(id) {
  for (const rule of SYSTEM_PREFIXES) {
    if (rule.match.test(id)) return { systemId: rule.systemId, system: rule.system };
  }
  return { systemId: 'other', system: '深空独立天体' };
}

function buildExploreSpecMap() {
  const map = new Map();
  for (const sys of STAR_SYSTEMS) {
    for (const w of sys.wonders ?? []) {
      if (!w?.id) continue;
      map.set(w.id, {
        id: w.id,
        name: w.name,
        kind: w.kind,
        desc: w.desc,
        systemId: sys.id,
        systemName: sys.name,
        radius: w.radius,
        planetType: w.planetType || (w.isComet ? 'comet' : 'rock'),
        planetVariant: w.planetVariant ?? 0,
        color: w.color ?? 0x94a3b8,
        ring: Boolean(w.ring),
        ringTilt: Array.isArray(w.ringTilt) ? w.ringTilt : [0.36, 0, 0.14],
        ringShadowStrength: w.ringShadowStrength ?? 0.26,
        tailLen: w.tailLen ?? null,
        parentId: w.parentId ?? null,
        isComet: Boolean(w.isComet),
      });
    }
  }
  return map;
}

async function copyIfChanged(src, dest) {
  const s = await stat(src);
  const d = await stat(dest).catch(() => null);
  if (!d || d.size !== s.size || d.mtimeMs < s.mtimeMs) {
    await copyFile(src, dest);
  }
  return s.size;
}

async function walkGlbs(dir, list = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      await walkGlbs(full, list);
    } else if (entry.isFile() && extname(entry.name).toLowerCase() === '.glb') {
      list.push(full);
    }
  }
  return list;
}

async function extractCatalogMeta() {
  const map = new Map();
  for (const sys of STAR_SYSTEMS_CATALOG) {
    for (const p of sys.planets ?? []) {
      if (!p?.id) continue;
      map.set(p.id, {
        name: p.name ?? null,
        kind: p.kind ?? null,
        color: p.color ?? null,
        hasRing: Boolean(p.hasRing || p.ring),
        systemId: sys.id,
        systemName: sys.name,
        planetId: p.id,
        moonId: null,
        isMoon: false,
        isSol: Boolean(sys.isSol),
      });
      for (const m of p.moons ?? []) {
        if (!m?.id) continue;
        map.set(m.id, {
          name: m.name ?? null,
          kind: 'moon',
          color: m.color ?? null,
          hasRing: Boolean(m.hasRing || m.ring),
          systemId: sys.id,
          systemName: sys.name,
          planetId: p.id,
          moonId: m.id,
          isMoon: true,
          isSol: Boolean(sys.isSol),
        });
      }
    }
  }
  return map;
}

const SHOWCASE_DESTINATIONS = {
  'sol-sun': [{ label: '✦ 主星图太阳系精观', atlasState: { view: 'solar', scaleId: 8, observation: { zoom: 1 } } }],
  'sol-mercury': [{ label: '✦ 主星图水星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'mercury', observation: { zoom: 1 } } }],
  'sol-venus': [{ label: '✦ 主星图金星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'venus', observation: { zoom: 1 } } }],
  'sol-earth': [
    { label: '✦ 主星图地球精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'earth', observation: { zoom: 1 } } },
    { label: '✈ 近轨实机飞行', flyId: 'earth' },
  ],
  'sol-moon': [
    { label: '✦ 主星图月球精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'earth', selectedMoon: 'moon', observation: { zoom: 1 } } },
    { label: '✈ 月球近轨实机', flyId: 'moon' },
  ],
  'sol-mars': [
    { label: '✦ 主星图火星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'mars', observation: { zoom: 1 } } },
    { label: '✈ 火星近轨实机', flyId: 'mars' },
  ],
  'sol-jupiter': [
    { label: '✦ 主星图木星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'jupiter', observation: { zoom: 1 } } },
    { label: '✈ 木星云顶实机', flyId: 'jupiter' },
  ],
  'sol-saturn': [
    { label: '✦ 主星图土星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'saturn', observation: { zoom: 1 } } },
    { label: '✈ 土星环实机', flyId: 'saturn' },
  ],
  'sol-uranus': [{ label: '✦ 主星图天王星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'uranus', observation: { zoom: 1 } } }],
  'sol-neptune': [{ label: '✦ 主星图海王星精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'neptune', observation: { zoom: 1 } } }],
  'sol-io': [{ label: '✦ 主星图木卫一精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'jupiter', selectedMoon: 'io', observation: { zoom: 1 } } }],
  'sol-europa': [{ label: '✦ 主星图木卫二精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'jupiter', selectedMoon: 'europa', observation: { zoom: 1 } } }],
  'sol-ganymede': [{ label: '✦ 主星图木卫三精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'jupiter', selectedMoon: 'ganymede', observation: { zoom: 1 } } }],
  'sol-callisto': [{ label: '✦ 主星图木卫四精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'jupiter', selectedMoon: 'callisto', observation: { zoom: 1 } } }],
  'sol-enceladus': [{ label: '✦ 主星图土卫二精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'saturn', selectedMoon: 'enceladus', observation: { zoom: 1 } } }],
  'sol-titan': [{ label: '✦ 主星图土卫六精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'saturn', selectedMoon: 'titan', observation: { zoom: 1 } } }],
  'sol-triton': [{ label: '✦ 主星图海卫一精观', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'neptune', selectedMoon: 'triton', observation: { zoom: 1 } } }],
  'world-imp-ecum': [
    { label: '✦ 探索版近轨精观', exploreQuery: '?system=imperial-core&approach=imp-ecum' },
    { label: '主星图星系', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'imperial-core', observation: { zoom: 1 } } },
  ],
  'world-kep-22b': [
    { label: '✦ 探索版近轨精观', exploreQuery: '?system=kepler-oceanica&approach=kep-22b' },
    { label: '主星图星系', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'kepler-oceanica', observation: { zoom: 1 } } },
  ],
  'world-arr-desert': [
    { label: '✦ 探索版近轨精观', exploreQuery: '?system=arrakis-dune&approach=arr-desert' },
    { label: '主星图星系', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'arrakis-dune', observation: { zoom: 1 } } },
  ],
  'world-tr1-e': [
    { label: '✦ 探索版近轨精观', exploreQuery: '?system=trappist-seven&approach=tr1-e' },
    { label: '主星图精细界面', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'trappist-1', selectedSystemPlanet: 'trappist-1e', observation: { zoom: 1 } } },
  ],
};

const ARTIFACT_DESTINATIONS = {
  'relativistic-black-hole': [
    { label: '✦ 主星图黑洞精观', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'gargantua', observation: { zoom: 1 } } },
    { label: '探索版近轨', exploreQuery: '?system=gargantua-bh&approach=bh-core' },
  ],
  'vela-pulsar-wonder': [
    { label: '✦ 主星图脉冲星精观', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'vela-pulsar', observation: { zoom: 1 } } },
    { label: '探索版近轨', exploreQuery: '?system=vela-pulsar&approach=vela-ns' },
  ],
  'cygnus-binary-wonder': [
    { label: '✦ 主星图双星精观', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'cygnus-binary', observation: { zoom: 1 } } },
    { label: '探索版近轨', exploreQuery: '?system=cygnus-binary&approach=bin-stars' },
  ],
  'dyson-horizon-wonder': [
    { label: '✦ 主星图戴森阵列', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'dyson-horizon', observation: { zoom: 1 } } },
    { label: '探索版近轨', exploreQuery: '?system=dyson-horizon&approach=dys-ring' },
  ],
  'crab-nebula-wonder': [
    { label: '✦ 主星图蟹状星云', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'crab-nebula', observation: { zoom: 1 } } },
    { label: '探索版深潜', exploreQuery: '?atlasTarget=system:crab-nebula' },
  ],
  'ancient-stargate-portal': [
    { label: '✦ 主星图白玉星门', atlasState: { view: 'solar', scaleId: 7, selectedSystemId: 'elysian-sanctum', observation: { zoom: 1 } } },
    { label: '探索版星门', exploreQuery: '?system=ancient-gate&approach=ori-gate' },
  ],
  'homeport-miniature': [
    { label: '✦ 探索版帝国母港', exploreQuery: '?system=imperial-core&approach=imp-elysanthem' },
  ],
  'frost-starship': [{ label: '✦ 深空探索实机驾驶', exploreQuery: '?system=imperial-core' }],
  'elysanthem-skiff': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
  'filigree-star-core': [{ label: '✈ 花园基地实机', flyId: 'garden' }],
  'diamond-star-core': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
  'refractive-star-core': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
};

const MODEL_DESTINATIONS = {
  'future-courtyard': [{ label: '✈ 实机花园基地', flyId: 'garden' }],
  'ancient-stargate': [{ label: '✦ 猎户座星门实机', exploreQuery: '?system=ancient-gate&approach=ori-gate' }],
  'elysanthem-habitat': [{ label: '✦ 帝国母港实机', exploreQuery: '?system=imperial-core&approach=imp-elysanthem' }],
  'port-bearing-hub': [{ label: '✦ 帝国母港实机', exploreQuery: '?system=imperial-core&approach=imp-elysanthem' }],
  'port-dock-arm': [{ label: '✦ 帝国母港实机', exploreQuery: '?system=imperial-core&approach=imp-elysanthem' }],
  'atlas-station': [{ label: '✦ 帝国轨道站实机', exploreQuery: '?system=imperial-core&approach=imp-station' }],
  'starship-explorer': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
  'elysanthem-shuttle': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
  'escort-frigate': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
  'colony-fleet': [{ label: '✦ 深空探索实机', exploreQuery: '?system=imperial-core' }],
  'ex27-orion': [{ label: '✦ 星际战斗实机', combat: true }],
  'fps-viewmodel': [{ label: '✦ 星际战斗实机', combat: true }],
  'earth-epic': [{ label: '✦ 主星图实时地球', atlasState: { view: 'solar', scaleId: 8, selectedPlanet: 'earth', observation: { zoom: 1 } } }],
};

function buildObserverDestinations(id, sys, catMeta, expSpec) {
  const list = [];
  if (catMeta && !catMeta.isSol) {
    const atlasState = {
      view: 'solar',
      scaleId: 7,
      selectedSystemId: catMeta.systemId,
      selectedSystemPlanet: catMeta.planetId,
      selectedMoon: catMeta.moonId,
      observation: { zoom: 1 },
    };
    list.push({
      label: catMeta.isMoon ? '✦ 主星图卫星精观' : '✦ 主星图精细界面',
      atlasState,
    });
  }
  if (expSpec) {
    list.push({
      label: list.length ? '探索版近轨飞掠' : '✦ 探索版近轨精观',
      exploreQuery: `?system=${encodeURIComponent(expSpec.systemId)}&approach=${encodeURIComponent(expSpec.id)}`,
    });
  } else if (catMeta && !catMeta.isSol) {
    const targetParam = catMeta.isMoon
      ? `moon:${catMeta.systemId}:${catMeta.planetId}:${catMeta.moonId}`
      : `body:${catMeta.systemId}:${catMeta.planetId}`;
    list.push({
      label: '探索版近轨',
      exploreQuery: `?atlasTarget=${encodeURIComponent(targetParam)}`,
    });
  }
  if (!list.length && sys?.systemId && sys.systemId !== 'other') {
    list.push({
      label: '✦ 前往所属星系',
      atlasState: { view: 'solar', scaleId: 7, selectedSystemId: sys.systemId, observation: { zoom: 1 } },
    });
  }
  return list;
}

function serializeRealSpec(id, exploreSpec) {
  if (!exploreSpec) {
    return `{ id: ${JSON.stringify(id)}, radius, pos: [0, 0, 0], ringTilt: [0.36, 0, 0.14], planetType: 'rock', ring: false }`;
  }
  // 彗星在展厅中按 radius 比例自适应彗尾长度，既避免 NaN 又避免彗核过小
  const isComet = Boolean(exploreSpec.isComet);
  const specObj = {
    id,
    planetType: exploreSpec.planetType,
    planetVariant: exploreSpec.planetVariant,
    color: exploreSpec.color,
    ring: exploreSpec.ring,
    ringTilt: exploreSpec.ringTilt,
    ringShadowStrength: exploreSpec.ringShadowStrength,
    parentId: exploreSpec.parentId,
    isComet,
  };
  const tailExpr = isComet
    ? `, tailLen: radius * ${Math.min(16, Math.max(10, Math.round((exploreSpec.tailLen || 180) / Math.max(1, exploreSpec.radius || 5.5) * 0.42)))}`
    : '';
  return `{ ...${JSON.stringify(specObj)}, radius, pos: [0, 0, 0]${tailExpr} }`;
}

async function run() {
  await mkdir(MODELS_OUT, { recursive: true });
  await mkdir(MODEL_POSTERS_OUT, { recursive: true });
  await mkdir(OBSERVER_POSTERS_OUT, { recursive: true });
  await mkdir(FLIGHT_POSTERS_OUT, { recursive: true });
  await mkdir(ARTIFACT_POSTERS_OUT, { recursive: true });
  await mkdir(POSTERS_OUT, { recursive: true });
  await mkdir(DRACO_OUT, { recursive: true });
  const moonOut = resolve(OUT_DIR, 'moon');
  await mkdir(moonOut, { recursive: true });
  for (const name of ['lroc-4096.webp', 'lola-5760.webp']) {
    await copyIfChanged(resolve(ROOT, 'assets/gallery-moon', name), resolve(moonOut, name));
  }

  // Mars Lab C uses only the two global rasters. Keep the regional HiRISE photo in the lab.
  const marsSrc = resolve(ROOT, 'assets/gallery-mars');
  const marsOut = resolve(OUT_DIR, 'mars');
  const { files } = JSON.parse(await readFile(resolve(marsSrc, 'sources.json'), 'utf8'));
  await mkdir(marsOut, { recursive: true });
  for (const name of ['mars-viking-4096.jpg', 'mars-mola-5760.bin.gz']) {
    const src = resolve(marsSrc, name);
    if (createHash('sha256').update(await readFile(src)).digest('hex') !== files[name].sha256) {
      throw new Error(`Invalid Mars raster: ${name}`);
    }
    await copyIfChanged(src, resolve(marsOut, name));
  }
  const detail = JSON.parse(await readFile(resolve(marsSrc, 'detail/detail.json'), 'utf8'));
  const detailOut = resolve(marsOut, 'detail');
  await mkdir(detailOut, { recursive: true });
  for (let y = 0; y < 4; ++y) for (let x = 0; x < 8; ++x) {
    const name = `viking-${x}-${y}.webp`;
    const src = resolve(marsSrc, 'detail', name);
    if (createHash('sha256').update(await readFile(src)).digest('hex') !== detail.files[name]?.sha256) {
      throw new Error(`Invalid Viking detail tile: ${name}`);
    }
    await copyIfChanged(src, resolve(detailOut, name));
  }

  // 0. Sync local Draco decoders for compressed GLBs (zero CDN dependency)
  for (const name of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
    const src = resolve(DRACO_SRC, name);
    if (existsSync(src)) await copyIfChanged(src, resolve(DRACO_OUT, name));
  }

  // 1. Copy valid binary glTF 2.0 GLBs and build model manifest
  const glbPaths = await walkGlbs(resolve(ROOT, 'assets'));
  const models = [];
  const skippedGlbs = [];
  for (const full of glbPaths.sort()) {
    const raw = await readFile(full);
    if (raw.length < 12 || raw.slice(0, 4).toString('ascii') !== 'glTF') {
      skippedGlbs.push(full.slice(ROOT.length + 1).replaceAll('\\', '/'));
      continue;
    }
    const fileName = basename(full);
    const id = basename(full, extname(full));
    const dest = resolve(MODELS_OUT, fileName);
    const size = await copyIfChanged(full, dest);
    const meta = GLB_META[id] ?? {
      title: id,
      category: full.includes('solar') ? 'cosmos' : 'architecture',
      tag: 'GLB 资产',
      desc: '独立 3D 模型资产，点击可即时旋转检视。',
    };
    const relSource = full.slice(ROOT.length + 1).replaceAll('\\', '/');
    const posterSrc = resolve(MODEL_POSTERS_SRC, `${id}.webp`);
    let poster = null;
    if (existsSync(posterSrc)) {
      await copyIfChanged(posterSrc, resolve(MODEL_POSTERS_OUT, `${id}.webp`));
      poster = `./model-posters/${id}.webp`;
    }
    models.push({
      id,
      title: meta.title,
      category: meta.category,
      tag: meta.tag,
      desc: meta.desc,
      file: `./models/${fileName}`,
      poster,
      source: relSource,
      sizeBytes: size,
      destinations: MODEL_DESTINATIONS[id] ?? [],
    });
  }

  const order = { architecture: 0, ship: 1, cosmos: 2, character: 3 };
  models.sort((a, b) => (order[a.category] ?? 9) - (order[b.category] ?? 9) || a.sizeBytes - b.sizeBytes);

  // 2. Copy expedition posters
  const postersDir = resolve(ROOT, 'assets/expeditions');
  const posters = [];
  const posterByObserver = new Map();
  if (existsSync(postersDir)) {
    const entries = await readdir(postersDir);
    for (const fileName of entries.sort()) {
      if (extname(fileName).toLowerCase() !== '.webp') continue;
      const id = basename(fileName, '.webp');
      const size = await copyIfChanged(resolve(postersDir, fileName), resolve(POSTERS_OUT, fileName));
      const meta = POSTER_META[id] ?? { title: id, tag: '深空海报', observer: null };
      const item = {
        id,
        title: meta.title,
        tag: meta.tag,
        observer: meta.observer,
        image: `./posters/${fileName}`,
        sizeBytes: size,
      };
      posters.push(item);
      if (meta.observer) posterByObserver.set(meta.observer, item.image);
    }
  }

  // 3. Build showcase worlds (Sol + featured exoplanets) + scan celestial-observers
  const catalogMeta = await extractCatalogMeta();
  const exploreSpecs = buildExploreSpecMap();
  const obsRoot = resolve(ROOT, 'src/celestial-observers');
  const obsEntries = await readdir(obsRoot, { withFileTypes: true });
  const observers = [];
  const globeLines = [];

  // 3a. Register solar & featured showcase worlds first
  for (const w of SHOWCASE_WORLDS) {
    const obsPosterSrc = resolve(OBSERVER_POSTERS_SRC, `${w.id}.webp`);
    let poster = posterByObserver.get(w.id) ?? null;
    if (existsSync(obsPosterSrc)) {
      await copyIfChanged(obsPosterSrc, resolve(OBSERVER_POSTERS_OUT, `${w.id}.webp`));
      poster = `./observer-posters/${w.id}.webp`;
    }
    const sci = classifyObserverScience(w.id, w.systemId);
    observers.push({
      id: w.id,
      title: w.title,
      systemId: w.systemId,
      system: w.system,
      desc: w.desc,
      scienceTier: sci.scienceTier,
      scienceLabel: sci.scienceLabel,
      scienceNote: sci.scienceNote,
      files: ['solar-worlds.js'],
      fileCount: 1,
      poster,
      hasPreview: true,
      showcase: true,
      curated: true,
      isMoon: /^sol-(moon|io|europa|ganymede|callisto|enceladus|titan|triton)$/.test(w.id),
      planetType: 'showcase',
      traits: [sci.scienceLabel, ...(w.traits ?? [])],
      destinations: SHOWCASE_DESTINATIONS[w.id] ?? [],
    });
    globeLines.push(
      `  ${JSON.stringify(w.id)}: () => import("./solar-worlds.js").then((m) => { const item = m.SHOWCASE_WORLDS.find((x) => x.id === ${JSON.stringify(w.id)}); return item.load.bind(item); }),`,
    );
  }

  // 3b. Scan all celestial-observers directories
  const scannedGlobes = [];
  for (const entry of obsEntries) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
    const id = entry.name;
    const dir = resolve(obsRoot, id);
    const files = (await readdir(dir)).sort();
    const sys = inferSystem(id);
    const expSpec = exploreSpecs.get(id) ?? null;
    const catMeta = catalogMeta.get(id) ?? null;

    let hasPreview = false;
    if (CUSTOM_GLOBE_ADAPTERS[id]) {
      hasPreview = true;
      const specExpr = serializeRealSpec(id, expSpec);
      scannedGlobes.push({ id, line: `  ${JSON.stringify(id)}: ${CUSTOM_GLOBE_ADAPTERS[id].code(specExpr)},` });
    } else {
      const orbitFile =
        files.find((f) => /^orbit-globe\.(m?js)$/.test(f)) ||
        files.find((f) => /^globe\.(m?js)$/.test(f));
      if (orbitFile) {
        const src = await readFile(resolve(dir, orbitFile), 'utf8');
        const mTr = src.match(/export\s+function\s+((?:create|make|build)\w+)\s*\(\s*(?:THREE|T)\s*,\s*(?:radius|r)\s*\)/);
        const mSpec = !mTr && src.match(/export\s+function\s+((?:create|make|build)\w+)\s*\(\s*(?:THREE|T)\s*,\s*(?:spec|w|s)\s*,\s*(?:star|starPos)\s*\)/);
        const mRad = !mTr && !mSpec && src.match(/export\s+function\s+((?:create|make|build)\w+)\s*\(\s*radius\s*\)/);
        const relPath = `../celestial-observers/${id}/${orbitFile}`;
        if (mTr) {
          hasPreview = true;
          scannedGlobes.push({
            id,
            line: `  ${JSON.stringify(id)}: () => import(${JSON.stringify(relPath)}).then((m) => m.${mTr[1]}),`,
          });
        } else if (mSpec) {
          hasPreview = true;
          const specExpr = serializeRealSpec(id, expSpec);
          scannedGlobes.push({
            id,
            line: `  ${JSON.stringify(id)}: () => import(${JSON.stringify(relPath)}).then((m) => (THREE, radius) => m.${mSpec[1]}(THREE, ${specExpr}, new THREE.Vector3(-12, 8, 10))),`,
          });
        } else if (mRad) {
          hasPreview = true;
          scannedGlobes.push({
            id,
            line: `  ${JSON.stringify(id)}: () => import(${JSON.stringify(relPath)}).then((m) => (_THREE, radius) => m.${mRad[1]}(radius)),`,
          });
        }
      }
    }

    const obsPosterSrc = resolve(OBSERVER_POSTERS_SRC, `${id}.webp`);
    let poster = posterByObserver.get(id) ?? null;
    if (existsSync(obsPosterSrc)) {
      await copyIfChanged(obsPosterSrc, resolve(OBSERVER_POSTERS_OUT, `${id}.webp`));
      poster = `./observer-posters/${id}.webp`;
    }
    const hasGlobe = files.some((f) => /globe|orbit-globe/i.test(f));
    const hasNative = files.some((f) => /native/i.test(f));
    const hasTerrain = files.some((f) => /terrain|relief|basin/i.test(f));
    const title = expSpec?.name ?? catMeta?.name ?? id;
    const desc = expSpec?.desc ?? null;
    const planetType = expSpec?.planetType ?? (catMeta?.kind?.includes('气态') ? 'gas' : catMeta?.kind?.includes('冰巨') ? 'iceGiant' : null);
    const baseColor = expSpec?.color ?? null;

    const isMoon = Boolean(
      catMeta?.isMoon ||
      expSpec?.parentId ||
      /(?:-(?:i|ii|iii)|-moon)$/.test(id),
    );
    const FEATURED_MOONS = new Set(['ghalo-ii', 'velad-i', 'ctitan-i', 'scrown-ii']);
    const curated = Boolean(hasPreview && (!isMoon || FEATURED_MOONS.has(id)));

    const resolvedSystemId = catMeta?.systemId ?? expSpec?.systemId ?? sys.systemId;
    const sci = classifyObserverScience(id, resolvedSystemId);
    observers.push({
      id,
      title,
      systemId: resolvedSystemId,
      system: sys.system,
      desc,
      scienceTier: sci.scienceTier,
      scienceLabel: sci.scienceLabel,
      scienceNote: sci.scienceNote,
      planetType,
      color: baseColor,
      hasRing: Boolean(expSpec?.ring || catMeta?.hasRing),
      files,
      fileCount: files.length,
      poster,
      hasPreview,
      showcase: false,
      isMoon,
      curated,
      destinations: buildObserverDestinations(id, sys, catMeta, expSpec),
      traits: [
        sci.scienceLabel,
        hasPreview ? '可交互真身' : null,
        curated ? '殿堂主力' : (isMoon ? '星系卫星' : null),
        hasGlobe ? '独立球体' : null,
        hasTerrain ? '地貌模型' : null,
        hasNative ? '原生观测' : null,
      ].filter(Boolean),
    });
  }

  // Sort: showcase worlds first (Sol -> Featured Exoplanets), then previewable observers, then non-previewable
  observers.sort((a, b) => {
    const rank = (x) => (x.systemId === 'sol' ? 0 : x.systemId === 'featured-worlds' ? 1 : x.hasPreview ? 2 : 3);
    const rd = rank(a) - rank(b);
    if (rd !== 0) return rd;
    if (a.showcase && b.showcase) return 0;
    return (
      Number(Boolean(b.poster)) - Number(Boolean(a.poster)) ||
      a.system.localeCompare(b.system, 'zh-CN') ||
      a.id.localeCompare(b.id)
    );
  });

  scannedGlobes.sort((a, b) => a.id.localeCompare(b.id));
  const registryLines = [
    '// Auto-generated by tools/build-gallery.mjs — do not edit manually.',
    'export const ORBIT_GLOBE_LOADERS = {',
    ...globeLines,
    ...scannedGlobes.map((g) => g.line),
    '};',
    '',
  ];
  await writeFile(GENERATED_REGISTRY, registryLines.join('\n'), 'utf8');

  // 4. Flight slices
  const flights = [];
  for (const scene of FLIGHT_SCENES) {
    const posterSrc = resolve(FLIGHT_POSTERS_SRC, `${scene.id}.webp`);
    const posterPngSrc = resolve(FLIGHT_POSTERS_SRC, `${scene.id}.png`);
    let poster = null;
    if (existsSync(posterSrc)) {
      await copyIfChanged(posterSrc, resolve(FLIGHT_POSTERS_OUT, `${scene.id}.webp`));
      poster = `./flight-posters/${scene.id}.webp`;
    } else if (existsSync(posterPngSrc)) {
      await copyIfChanged(posterPngSrc, resolve(FLIGHT_POSTERS_OUT, `${scene.id}.png`));
      poster = `./flight-posters/${scene.id}.png`;
    }
    flights.push({
      id: scene.id,
      label: scene.label,
      body: scene.body ?? 'earth',
      height: scene.height ?? null,
      night: Boolean(scene.night),
      descent: Boolean(scene.descent),
      poster,
    });
  }

  // 5. Procedural artifacts metadata & posters
  const { GALLERY_ARTIFACTS } = await import('../src/gallery/artifacts.js');
  const artifacts = [];
  for (const a of GALLERY_ARTIFACTS) {
    const posterSrc = resolve(ARTIFACT_POSTERS_SRC, `${a.id}.webp`);
    let poster = null;
    if (existsSync(posterSrc)) {
      await copyIfChanged(posterSrc, resolve(ARTIFACT_POSTERS_OUT, `${a.id}.webp`));
      poster = `./artifact-posters/${a.id}.webp`;
    }
    artifacts.push({
      id: a.id,
      title: a.title,
      tag: a.tag,
      desc: a.desc,
      source: a.source,
      poster,
      destinations: ARTIFACT_DESTINATIONS[a.id] ?? [],
    });
  }

  const previewableCount = globeLines.length + scannedGlobes.length;
  const manifest = {
    generatedAt: new Date().toISOString(),
    counts: {
      models: models.length,
      artifacts: artifacts.length,
      observers: observers.length,
      previewableObservers: previewableCount,
      flights: flights.length,
      posters: posters.length,
      total: models.length + artifacts.length + observers.length + flights.length + posters.length,
    },
    models,
    artifacts,
    observers,
    flights,
    posters,
  };

  await writeFile(resolve(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  // 6. Copy HTML & CSS
  await copyFile(resolve(ROOT, 'src/gallery/index.html'), resolve(OUT_DIR, 'index.html'));
  await copyFile(resolve(ROOT, 'src/gallery/gallery.css'), resolve(OUT_DIR, 'gallery.css'));

  // 7. Bundle standalone Three.js viewer with lazy chunks for orbit globes & solar worlds
  await build({
    entryPoints: [resolve(ROOT, 'src/gallery/gallery.js')],
    bundle: true,
    splitting: true,
    chunkNames: 'chunks/[name]-[hash]',
    format: 'esm',
    minify: true,
    sourcemap: false,
    outdir: OUT_DIR,
    target: ['es2020'],
  });

  const jsStat = await stat(resolve(OUT_DIR, 'gallery.js'));
  console.log(
    JSON.stringify(
      {
        ok: true,
        outDir: 'dist/gallery',
        counts: manifest.counts,
        skippedGlbs,
        viewerBundleKB: Math.round(jsStat.size / 1024),
        lazyGlobes: previewableCount,
      },
      null,
      2,
    ),
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
