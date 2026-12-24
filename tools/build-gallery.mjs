import { readdir, readFile, writeFile, mkdir, stat, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, basename, extname } from 'node:path';
import { build } from 'esbuild';
import { FLIGHT_SCENES } from '../src/data/flight-scenes.js';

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
  'earth-epic': { title: '地球史诗球体', category: 'cosmos', tag: '行星资产', desc: '高精度地球壳体与地表层次展示球。' },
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
  'kep-22b': { title: 'Kepler-22b 海洋行星', observer: 'kep-icegiant', tag: '系外宜居' },
  'vela-ns': { title: '船帆座脉冲星遗迹', observer: 'vela-b', tag: '脉冲星' },
};

function inferSystem(id) {
  for (const rule of SYSTEM_PREFIXES) {
    if (rule.match.test(id)) return { systemId: rule.systemId, system: rule.system };
  }
  return { systemId: 'other', system: '深空独立天体' };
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

async function extractCatalogLabels() {
  const map = new Map();
  const catalogPath = resolve(ROOT, 'src/data/star-systems-catalog.js');
  if (!existsSync(catalogPath)) return map;
  const text = await readFile(catalogPath, 'utf8');
  const re = /id:\s*'([^']+)'[^}]{0,220}?(?:name|label):\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (!map.has(m[1])) map.set(m[1], m[2]);
  }
  return map;
}

async function run() {
  await mkdir(MODELS_OUT, { recursive: true });
  await mkdir(MODEL_POSTERS_OUT, { recursive: true });
  await mkdir(OBSERVER_POSTERS_OUT, { recursive: true });
  await mkdir(FLIGHT_POSTERS_OUT, { recursive: true });
  await mkdir(ARTIFACT_POSTERS_OUT, { recursive: true });
  await mkdir(POSTERS_OUT, { recursive: true });
  await mkdir(DRACO_OUT, { recursive: true });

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
    });
  }

  // Sort models: architecture -> ship -> cosmos -> character, then by size asc (fast first)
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

  // 3. Scan celestial-observers and build dynamic orbit-globe registry
  const labels = await extractCatalogLabels();
  const obsRoot = resolve(ROOT, 'src/celestial-observers');
  const obsEntries = await readdir(obsRoot, { withFileTypes: true });
  const observers = [];
  const globeEntries = [];
  for (const entry of obsEntries) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
    const id = entry.name;
    const dir = resolve(obsRoot, id);
    const files = (await readdir(dir)).sort();
    const sys = inferSystem(id);
    const orbitFile =
      files.find((f) => /^orbit-globe\.(m?js)$/.test(f)) ||
      files.find((f) => /^globe\.(m?js)$/.test(f));
    let previewExport = null;
    let previewKind = null;
    if (orbitFile) {
      const src = await readFile(resolve(dir, orbitFile), 'utf8');
      const mTr = src.match(/export\s+function\s+((?:create|make|build)\w+)\s*\(\s*(?:THREE|T)\s*,\s*(?:radius|r)\s*\)/);
      const mSpec = !mTr && src.match(/export\s+function\s+((?:create|make|build)\w+)\s*\(\s*(?:THREE|T)\s*,\s*(?:spec|w)\s*,\s*(?:star|starPos)\s*\)/);
      const mRad = !mTr && !mSpec && src.match(/export\s+function\s+((?:create|make|build)\w+)\s*\(\s*radius\s*\)/);
      if (mTr) {
        previewExport = mTr[1];
        previewKind = 'tr';
      } else if (mSpec) {
        previewExport = mSpec[1];
        previewKind = 'spec';
      } else if (mRad) {
        previewExport = mRad[1];
        previewKind = 'r';
      }
      if (previewExport) {
        globeEntries.push({ id, path: `../celestial-observers/${id}/${orbitFile}`, fn: previewExport, kind: previewKind });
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
    observers.push({
      id,
      title: labels.get(id) ?? id,
      systemId: sys.systemId,
      system: sys.system,
      files,
      fileCount: files.length,
      poster,
      hasPreview: Boolean(previewExport),
      traits: [
        previewExport ? '可交互真身' : null,
        hasGlobe ? '独立球体' : null,
        hasTerrain ? '地貌模型' : null,
        hasNative ? '原生观测' : null,
      ].filter(Boolean),
    });
  }
  observers.sort(
    (a, b) =>
      Number(Boolean(b.hasPreview)) - Number(Boolean(a.hasPreview)) ||
      Number(Boolean(b.poster)) - Number(Boolean(a.poster)) ||
      a.system.localeCompare(b.system, 'zh-CN') ||
      a.id.localeCompare(b.id),
  );

  globeEntries.sort((a, b) => a.id.localeCompare(b.id));
  const registryLines = [
    '// Auto-generated by tools/build-gallery.mjs — do not edit manually.',
    'export const ORBIT_GLOBE_LOADERS = {',
    ...globeEntries.map((g) => {
      if (g.kind === 'spec') {
        return `  ${JSON.stringify(g.id)}: () => import(${JSON.stringify(g.path)}).then((m) => (THREE, radius) => m.${g.fn}(THREE, { id: ${JSON.stringify(g.id)}, radius, pos: [0, 0, 0], ringTilt: [0.36, 0, 0.14], planetType: 'desert', ring: true }, new THREE.Vector3(-12, 8, 10))),`;
      }
      if (g.kind === 'r') {
        return `  ${JSON.stringify(g.id)}: () => import(${JSON.stringify(g.path)}).then((m) => (_THREE, radius) => m.${g.fn}(radius)),`;
      }
      return `  ${JSON.stringify(g.id)}: () => import(${JSON.stringify(g.path)}).then((m) => m.${g.fn}),`;
    }),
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
    artifacts.push({ id: a.id, title: a.title, tag: a.tag, desc: a.desc, source: a.source, poster });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    counts: {
      models: models.length,
      artifacts: artifacts.length,
      observers: observers.length,
      previewableObservers: globeEntries.length,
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

  // 5. Copy HTML & CSS
  await copyFile(resolve(ROOT, 'src/gallery/index.html'), resolve(OUT_DIR, 'index.html'));
  await copyFile(resolve(ROOT, 'src/gallery/gallery.css'), resolve(OUT_DIR, 'gallery.css'));

  // 6. Bundle standalone Three.js viewer with lazy chunks for orbit globes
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
        lazyGlobes: globeEntries.length,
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
