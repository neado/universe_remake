import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ORBIT_GLOBE_LOADERS } from './orbit-globes.generated.js';
import { createProceduralPlanet, PLANET_RECIPES } from '../scene/celestial-primitives.js';
import { disposeResource } from '../scene/dispose-utils.js';
import { GALLERY_ARTIFACTS } from './artifacts.js';
import { RIBBON_LIGHTING_STYLES, RIBBON_PRESETS } from './starship-optics.js';

const CATEGORY_LABELS = {
  all: '全部',
  architecture: '建筑与星港',
  ship: '星舰与载具',
  cosmos: '宇宙与星球',
  character: '角色与装备',
};

const CATEGORY_GLYPH = {
  architecture: '◈',
  ship: '✦',
  cosmos: '◉',
  character: '⬢',
};

const FEATURED_ITEMS = [
  { kind: 'model', id: 'future-courtyard' },
  { kind: 'observer', id: 'sirius-3' },
  { kind: 'flight', id: 'lowpass' },
  { kind: 'model', id: 'port-bearing-hub' },
  { kind: 'observer', id: 'crab-anvil' },
  { kind: 'flight', id: 'canyon' },
  { kind: 'observer', id: 'dyson-garden' },
  { kind: 'flight', id: 'volcanolake-panorama' },
  { kind: 'model', id: 'ancient-stargate' },
  { kind: 'flight', id: 'citynight' },
  { kind: 'flight', id: 'stratosphere' },
  { kind: 'observer', id: 'proxima-b' },
  { kind: 'model', id: 'starship-explorer' },
  { kind: 'flight', id: 'garden' },
  { kind: 'observer', id: 'proxima-c-ii' },
  { kind: 'model', id: 'earth-epic' },
];

const state = {
  manifest: null,
  tab: 'featured',
  subfilter: 'all',
  query: '',
  activeModelIndex: -1,
  filteredModels: [],
  activeObserverIndex: -1,
  filteredObservers: [],
  activeArtifactIndex: -1,
  onlyWithPoster: true,
  stageMode: 'model',
  stageItemId: '',
  lightPreset: 'museum',
  autoRotate: true,
  wireframe: false,
  showGrid: false,
  animPaused: false,
};

const dom = {
  statArtifacts: document.getElementById('stat-artifacts'),
  statModels: document.getElementById('stat-models'),
  statObservers: document.getElementById('stat-observers'),
  statFlights: document.getElementById('stat-flights'),
  statPosters: document.getElementById('stat-posters'),
  searchInput: document.getElementById('search-input'),
  btnRandom: document.getElementById('btn-random'),
  tabs: document.getElementById('tabs'),
  subfilterBar: document.getElementById('subfilter-bar'),
  grid: document.getElementById('asset-grid'),
  labShell: document.getElementById('lab-shell'),
  labStage: document.getElementById('lab-stage'),
  labPresets: document.getElementById('lab-presets'),
  labWallpaper: document.getElementById('lab-wallpaper'),
  labCopy: document.getElementById('lab-copy'),
  shipLabShell: document.getElementById('ship-lab-shell'),
  shipLabStage: document.getElementById('ship-lab-stage'),
  stageOverlay: document.getElementById('stage-overlay'),
  stageCanvasWrap: document.getElementById('stage-canvas-wrap'),
  stageLoading: document.getElementById('stage-loading'),
  stageLoadingText: document.getElementById('stage-loading-text'),
  stageTitle: document.getElementById('stage-title'),
  stageTag: document.getElementById('stage-tag'),
  stageDesc: document.getElementById('stage-desc'),
  stageTelemetry: document.getElementById('stage-telemetry'),
  stagePrev: document.getElementById('stage-prev'),
  stageNext: document.getElementById('stage-next'),
  stageJump: document.getElementById('stage-jump'),
  stageClose: document.getElementById('stage-close'),
  ctrlAutoRotate: document.getElementById('ctrl-autorotate'),
  ctrlWireframe: document.getElementById('ctrl-wireframe'),
  ctrlGrid: document.getElementById('ctrl-grid'),
  ctrlReset: document.getElementById('ctrl-reset'),
  ctrlWallpaper: document.getElementById('ctrl-wallpaper'),
  ctrlAnim: document.getElementById('ctrl-anim'),
  lightbox: document.getElementById('lightbox'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxTitle: document.getElementById('lightbox-title'),
  lightboxTag: document.getElementById('lightbox-tag'),
  lightboxClose: document.getElementById('lightbox-close'),
};

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

function atlasEntryUrl(hash = '') {
  const base = location.protocol === 'file:' ? '../atlas-drift.html' : '../index.html';
  return hash ? `${base}${hash}` : base;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function wireTopLinks() {
  const atlasLink = document.getElementById('link-atlas');
  if (atlasLink) atlasLink.href = atlasEntryUrl();
}

function renderSubfilters() {
  if (!state.manifest) return;
  let items = [];
  if (state.tab === 'models') {
    items = Object.entries(CATEGORY_LABELS).map(([id, label]) => ({ id, label }));
  } else if (state.tab === 'observers') {
    const withPosterCount = state.manifest.observers.filter((o) => Boolean(o.poster)).length;
    const pool = state.onlyWithPoster
      ? state.manifest.observers.filter((o) => Boolean(o.poster))
      : state.manifest.observers;
    const systems = new Map();
    for (const o of pool) {
      systems.set(o.system, (systems.get(o.system) ?? 0) + 1);
    }
    const modeToggle = `<button type="button" class="filter-chip is-toggle ${state.onlyWithPoster ? 'is-active' : ''}" data-toggle-poster="1">${state.onlyWithPoster ? `仅看高清有图 (${withPosterCount})` : `显示全部档案 (${state.manifest.observers.length})`}</button>`;
    items = [
      { id: 'all', label: `全部星系 (${pool.length})` },
      ...[...systems.entries()].map(([name, count]) => ({ id: name, label: `${name} (${count})` })),
    ];
    dom.subfilterBar.hidden = false;
    dom.subfilterBar.innerHTML =
      modeToggle +
      items
        .map(
          (item) =>
            `<button type="button" class="filter-chip ${state.subfilter === item.id ? 'is-active' : ''}" data-filter="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button>`,
        )
        .join('');
    return;
  } else {
    dom.subfilterBar.hidden = true;
    dom.subfilterBar.innerHTML = '';
    return;
  }

  dom.subfilterBar.hidden = false;
  dom.subfilterBar.innerHTML = items
    .map(
      (item) =>
        `<button type="button" class="filter-chip ${state.subfilter === item.id ? 'is-active' : ''}" data-filter="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button>`,
    )
    .join('');
}

function matchesQuery(text) {
  const q = state.query.trim().toLowerCase();
  if (!q) return true;
  return text.toLowerCase().includes(q);
}

function renderGrid() {
  if (!state.manifest) return;
  if (state.tab === 'lab') {
    dom.subfilterBar.hidden = true;
    dom.grid.hidden = true;
    if (dom.shipLabShell) dom.shipLabShell.hidden = true;
    dom.labShell.hidden = false;
    ensureLab();
    return;
  }
  if (state.tab === 'ship-lab') {
    dom.subfilterBar.hidden = true;
    dom.grid.hidden = true;
    dom.labShell.hidden = true;
    dom.shipLabShell.hidden = false;
    ensureShipLab();
    return;
  }
  dom.grid.hidden = false;
  if (dom.labShell) dom.labShell.hidden = true;
  if (dom.shipLabShell) dom.shipLabShell.hidden = true;
  renderSubfilters();

  if (state.tab === 'featured') {
    const cards = [];
    for (const ref of FEATURED_ITEMS) {
      if (ref.kind === 'model') {
        const m = state.manifest.models.find((x) => x.id === ref.id);
        if (!m || !matchesQuery(`${m.id} ${m.title} ${m.tag} ${m.desc}`)) continue;
        const idx = state.manifest.models.indexOf(m);
        state.filteredModels = state.manifest.models;
        cards.push(`
          <button type="button" class="card" data-open-model="${idx}">
            <div class="card-visual is-${escapeHtml(m.category)}">
              ${m.poster ? `<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">${CATEGORY_GLYPH[m.category] ?? '◈'}</span>`}
              <span class="badge">3D 模型 · ${escapeHtml(m.tag)}</span>
              <span class="size-badge">${formatBytes(m.sizeBytes)}</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(m.title)}</h3>
              <p class="card-desc">${escapeHtml(m.desc)}</p>
              <div class="card-foot"><span>${escapeHtml(CATEGORY_LABELS[m.category] ?? m.category)}</span><span>点击 3D 把玩 →</span></div>
            </div>
          </button>`);
      } else if (ref.kind === 'observer') {
        const previewList = state.manifest.observers.filter((x) => x.hasPreview);
        const o = previewList.find((x) => x.id === ref.id);
        if (!o || !matchesQuery(`${o.id} ${o.title} ${o.system}`)) continue;
        state.filteredObservers = previewList;
        const idx = previewList.indexOf(o);
        cards.push(`
          <button type="button" class="card" data-open-observer="${idx}">
            <div class="card-visual">
              ${o.poster ? `<img src="${escapeHtml(o.poster)}" alt="${escapeHtml(o.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">◉</span>`}
              <span class="badge">天体真身 · ${escapeHtml(o.system)}</span>
              <span class="size-badge">3D 真身</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(o.title)}</h3>
              <p class="card-desc">独立按需挂载 <code>${escapeHtml(o.id)}</code> 原生着色器球体，支持气象流动与光照切换。</p>
              <div class="card-foot"><span>${escapeHtml(o.system)}</span><span>点击 3D 把玩 →</span></div>
            </div>
          </button>`);
      } else if (ref.kind === 'flight') {
        const f = state.manifest.flights.find((x) => x.id === ref.id);
        if (!f || !matchesQuery(`${f.id} ${f.label} ${f.body}`)) continue;
        const h = f.height != null ? (f.height >= 1000 ? `${(f.height / 1000).toFixed(f.height % 1000 === 0 ? 0 : 1)} km` : `${f.height} m`) : '直达机位';
        cards.push(`
          <a class="card" href="${atlasEntryUrl(`#fly=${encodeURIComponent(f.id)}`)}">
            <div class="card-visual">
              ${f.poster ? `<img src="${escapeHtml(f.poster)}" alt="${escapeHtml(f.label)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">✈</span>`}
              <span class="badge">飞行剧照</span>
              <span class="size-badge">${escapeHtml(h)}</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(f.label)}</h3>
              <p class="card-desc">绕过层层菜单，直接切入 <code>#fly=${escapeHtml(f.id)}</code> 实机视角。</p>
              <div class="card-foot"><span>目标 · ${escapeHtml(f.body)}</span><span>直达实机 →</span></div>
            </div>
          </a>`);
      }
    }
    dom.grid.innerHTML = cards.length ? cards.join('') : '<div class="empty-state">没有匹配的精选展品。</div>';
    return;
  }

  if (state.tab === 'artifacts') {
    const list = (state.manifest.artifacts ?? []).filter((a) => matchesQuery(`${a.id} ${a.title} ${a.tag} ${a.desc}`));
    if (!list.length) {
      dom.grid.innerHTML = '<div class="empty-state">没有匹配的程序造物。</div>';
      return;
    }
    dom.grid.innerHTML = list
      .map((a) => {
        const realIdx = state.manifest.artifacts.findIndex((x) => x.id === a.id);
        return `
        <button type="button" class="card" data-open-artifact="${realIdx}">
          <div class="card-visual is-cosmos">
            ${a.poster ? `<img src="${escapeHtml(a.poster)}" alt="${escapeHtml(a.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">✧</span>`}
            <span class="badge">${escapeHtml(a.tag)}</span>
            <span class="size-badge">实时生成</span>
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(a.title)}</h3>
            <p class="card-desc">${escapeHtml(a.desc)}</p>
            <div class="card-foot">
              <span>${escapeHtml(a.source)}</span>
              <span>点击 3D 把玩 →</span>
            </div>
          </div>
        </button>`;
      })
      .join('');
    return;
  }

  if (state.tab === 'models') {
    const list = state.manifest.models.filter((m) => {
      if (state.subfilter !== 'all' && m.category !== state.subfilter) return false;
      return matchesQuery(`${m.id} ${m.title} ${m.tag} ${m.desc} ${CATEGORY_LABELS[m.category] ?? ''}`);
    });
    state.filteredModels = list;
    if (!list.length) {
      dom.grid.innerHTML = '<div class="empty-state">没有匹配的 3D 模型。</div>';
      return;
    }
    dom.grid.innerHTML = list
      .map(
        (m, idx) => `
        <button type="button" class="card" data-open-model="${idx}">
          <div class="card-visual is-${escapeHtml(m.category)}">
            ${m.poster ? `<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">${CATEGORY_GLYPH[m.category] ?? '◈'}</span>`}
            <span class="badge">${escapeHtml(m.tag)}</span>
            <span class="size-badge">${formatBytes(m.sizeBytes)}</span>
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(m.title)}</h3>
            <p class="card-desc">${escapeHtml(m.desc)}</p>
            <div class="card-foot">
              <span>${escapeHtml(CATEGORY_LABELS[m.category] ?? m.category)}</span>
              <span>点击 3D 把玩 →</span>
            </div>
          </div>
        </button>`,
      )
      .join('');
    return;
  }

  if (state.tab === 'flights') {
    const list = state.manifest.flights.filter((f) => matchesQuery(`${f.id} ${f.label} ${f.body}`));
    if (!list.length) {
      dom.grid.innerHTML = '<div class="empty-state">没有匹配的飞行切片。</div>';
      return;
    }
    dom.grid.innerHTML = list
      .map((f) => {
        const heightText = f.height != null
          ? f.height >= 1000
            ? `${(f.height / 1000).toFixed(f.height % 1000 === 0 ? 0 : 1)} km`
            : `${f.height} m`
          : f.descent
            ? '完整再入'
            : '近轨全景';
        const tag = f.night ? '夜景机位' : f.descent ? '完整下降' : '直达机位';
        return `
          <a class="card" href="${atlasEntryUrl(`#fly=${encodeURIComponent(f.id)}`)}">
            <div class="card-visual ${f.poster ? '' : 'is-cosmos'}">
              ${f.poster ? `<img src="${escapeHtml(f.poster)}" alt="${escapeHtml(f.label)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">✈</span>`}
              <span class="badge">${tag}</span>
              <span class="size-badge">${escapeHtml(heightText)}</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(f.label)}</h3>
              <p class="card-desc">跳过主图谱层层跳转，直接切入 <code>#fly=${escapeHtml(f.id)}</code> 实机视角。</p>
              <div class="card-foot">
                <span>目标 · ${escapeHtml(f.body)}</span>
                <span>直达实机 →</span>
              </div>
            </div>
          </a>`;
      })
      .join('');
    return;
  }

  if (state.tab === 'posters') {
    const list = state.manifest.posters.filter((p) => matchesQuery(`${p.id} ${p.title} ${p.tag} ${p.observer ?? ''}`));
    if (!list.length) {
      dom.grid.innerHTML = '<div class="empty-state">没有匹配的深空海报。</div>';
      return;
    }
    dom.grid.innerHTML = list
      .map(
        (p, idx) => `
        <button type="button" class="card" data-open-poster="${idx}">
          <div class="card-visual">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy">
            <span class="badge">${escapeHtml(p.tag)}</span>
            <span class="size-badge">${formatBytes(p.sizeBytes)}</span>
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(p.title)}</h3>
            <p class="card-desc">${p.observer ? `关联天体观测器：${escapeHtml(p.observer)}` : '深空高光定妆海报'}</p>
            <div class="card-foot">
              <span>WebP 高清原图</span>
              <span>放大预览 →</span>
            </div>
          </div>
        </button>`,
      )
      .join('');
    return;
  }

  // observers directory
  const list = state.manifest.observers.filter((o) => {
    if (state.onlyWithPoster && !o.poster) return false;
    if (state.subfilter !== 'all' && o.system !== state.subfilter) return false;
    return matchesQuery(`${o.id} ${o.title} ${o.system} ${o.traits.join(' ')}`);
  });
  state.filteredObservers = list.filter((o) => o.hasPreview);
  if (!list.length) {
    dom.grid.innerHTML = '<div class="empty-state">没有匹配的专属天体。</div>';
    return;
  }
  dom.grid.innerHTML = list
    .map((o) => {
      const previewIdx = o.hasPreview ? state.filteredObservers.findIndex((x) => x.id === o.id) : -1;
      const inner = `
        <div class="card-visual ${o.poster ? '' : 'is-cosmos'}">
          ${o.poster ? `<img src="${escapeHtml(o.poster)}" alt="${escapeHtml(o.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">◉</span>`}
          <span class="badge">${escapeHtml(o.system)}</span>
          <span class="size-badge">${o.hasPreview ? '3D 真身' : `${o.fileCount} 模块`}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(o.title)}</h3>
          <p class="card-desc">ID: <code>${escapeHtml(o.id)}</code></p>
          <div class="trait-row">
            ${(o.traits.length ? o.traits : ['天体资产']).map((t) => `<span class="trait">${escapeHtml(t)}</span>`).join('')}
          </div>
          <div class="card-foot">
            <span>${escapeHtml(o.system)}</span>
            <span>${o.hasPreview ? '点击 3D 把玩 →' : '前往星系 →'}</span>
          </div>
        </div>`;
      if (previewIdx >= 0) {
        return `<button type="button" class="card" data-open-observer="${previewIdx}">${inner}</button>`;
      }
      return `<a class="card" href="${atlasEntryUrl(`#system=${encodeURIComponent(o.systemId)}`)}">${inner}</a>`;
    })
    .join('');
}

/* ==================== 独立 3D 单品展台 ==================== */
let viewer = null;

function ensureViewer() {
  if (viewer) return viewer;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  dom.stageCanvasWrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 5000);
  camera.position.set(4, 2.5, 6);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = state.autoRotate;
  controls.autoRotateSpeed = 1.1;

  const hemi = new THREE.HemisphereLight(0xdce8ff, 0x1b2232, 0.9);
  const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
  key.position.set(6, 9, 7);
  const rim = new THREE.DirectionalLight(0x78b2ff, 1.2);
  rim.position.set(-7, 4, -6);
  scene.add(hemi, key, rim);

  const grid = new THREE.GridHelper(24, 24, 0xd8b982, 0x263246);
  grid.visible = state.showGrid;
  if (Array.isArray(grid.material)) {
    grid.material.forEach((m) => { m.transparent = true; m.opacity = 0.35; });
  } else {
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
  }
  scene.add(grid);

  const holder = new THREE.Group();
  scene.add(holder);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.42, 0.84);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  const draco = new DRACOLoader();
  draco.setDecoderPath('./draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  const clock = new THREE.Clock();

  function resize() {
    const w = dom.stageCanvasWrap.clientWidth || window.innerWidth;
    const h = dom.stageCanvasWrap.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  let rafId = 0;
  let elapsed = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);
    const dt = clock.getDelta();
    if (!state.animPaused) elapsed += dt;
    if (viewer?.mixer && !state.animPaused) viewer.mixer.update(dt);
    if (viewer?.weatherUniforms?.length && !state.animPaused) {
      for (const u of viewer.weatherUniforms) u.value += dt;
    }
    if (viewer?.globeUpdate && !state.animPaused) {
      try {
        viewer.globeUpdate(state.stageMode === 'artifact' ? dt : elapsed, state.stageMode === 'artifact' ? elapsed : viewer.currentSunDir);
      } catch {}
    }
    controls.update();
    if (state.stageMode === 'observer' || state.stageMode === 'artifact') {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  viewer = {
    renderer,
    scene,
    camera,
    controls,
    hemi,
    key,
    rim,
    grid,
    holder,
    loader,
    composer,
    bloomPass,
    mixer: null,
    globeUpdate: null,
    currentSunDir: new THREE.Vector3(-0.68, 0.48, 0.55).normalize(),
    lightUniforms: [],
    weatherUniforms: [],
    defaultCamPos: new THREE.Vector3(4, 2.5, 6),
    defaultTarget: new THREE.Vector3(0, 0, 0),
    loadToken: 0,
    resize,
    stop() {
      cancelAnimationFrame(rafId);
    },
  };

  window.addEventListener('resize', resize);
  resize();
  animate();
  return viewer;
}

function collectGlobeUniforms(root) {
  const lightSet = new Set();
  const weatherSet = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      const u = m?.uniforms;
      if (!u) continue;
      if (u.uLight?.value?.set) lightSet.add(u.uLight);
      if (u.uSunDir?.value?.set) lightSet.add(u.uSunDir);
      if (u.uWeatherTime && typeof u.uWeatherTime.value === 'number') weatherSet.add(u.uWeatherTime);
    }
  });
  return { lightUniforms: [...lightSet], weatherUniforms: [...weatherSet] };
}

function applyLightPreset(name) {
  state.lightPreset = name;
  document.querySelectorAll('[data-light]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.light === name);
  });
  if (!viewer) return;
  const isObs = state.stageMode === 'observer';
  if (name === 'museum') {
    viewer.renderer.toneMappingExposure = isObs ? 1.32 : 1.12;
    viewer.hemi.color.setHex(0xdce8ff);
    viewer.hemi.intensity = 0.9;
    viewer.key.color.setHex(0xfff1d6);
    viewer.key.intensity = 2.2;
    viewer.key.position.set(6, 9, 7);
    viewer.rim.color.setHex(0x78b2ff);
    viewer.rim.intensity = 1.2;
  } else if (name === 'solar') {
    viewer.renderer.toneMappingExposure = isObs ? 1.44 : 1.22;
    viewer.hemi.color.setHex(0xffffff);
    viewer.hemi.intensity = 1.0;
    viewer.key.color.setHex(0xfff6e0);
    viewer.key.intensity = 3.2;
    viewer.key.position.set(12, 10, 4);
    viewer.rim.color.setHex(0x9ac6ff);
    viewer.rim.intensity = 0.7;
  } else {
    viewer.renderer.toneMappingExposure = isObs ? 1.18 : 1.0;
    viewer.hemi.color.setHex(0x5274a8);
    viewer.hemi.intensity = 0.55;
    viewer.key.color.setHex(0xbcd8ff);
    viewer.key.intensity = 1.8;
    viewer.key.position.set(-8, 6, 5);
    viewer.rim.color.setHex(0xd8b982);
    viewer.rim.intensity = 1.5;
  }
  const sunDir = viewer.currentSunDir;
  if (name === 'museum') sunDir.set(-0.68, 0.48, 0.55).normalize();
  else if (name === 'solar') sunDir.set(0.82, 0.36, 0.44).normalize();
  else sunDir.set(-0.85, 0.25, -0.45).normalize();
  for (const u of viewer.lightUniforms ?? []) {
    u.value.copy(sunDir);
  }
  if (viewer.globeUpdate) {
    try { viewer.globeUpdate(0, sunDir); } catch {}
  }
}

function applyWireframe(enabled) {
  state.wireframe = enabled;
  dom.ctrlWireframe.classList.toggle('is-active', enabled);
  if (!viewer) return;
  viewer.holder.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (m && 'wireframe' in m) m.wireframe = enabled;
    });
  });
}

function clearHolder(v) {
  if (v.mixer) {
    v.mixer.stopAllAction();
    v.mixer = null;
  }
  v.globeUpdate = null;
  v.lightUniforms = [];
  v.weatherUniforms = [];
  while (v.holder.children.length) {
    const child = v.holder.children.pop();
    disposeResource(child);
  }
}

function resetCamera() {
  if (!viewer) return;
  viewer.camera.position.copy(viewer.defaultCamPos);
  viewer.controls.target.copy(viewer.defaultTarget);
  viewer.controls.update();
}

function openModelByIndex(index) {
  const list = state.filteredModels.length ? state.filteredModels : state.manifest?.models ?? [];
  if (!list.length) return;
  const wrapped = ((index % list.length) + list.length) % list.length;
  state.stageMode = 'model';
  state.activeModelIndex = wrapped;
  const model = list[wrapped];
  state.stageItemId = model.id;

  dom.stageOverlay.hidden = false;
  dom.stageTitle.textContent = model.title;
  dom.stageTag.textContent = `${model.tag} · ${wrapped + 1} / ${list.length}`;
  dom.stageDesc.textContent = model.desc;
  dom.stageTelemetry.innerHTML = `<span>${formatBytes(model.sizeBytes)}</span><span>${escapeHtml(model.source)}</span>`;
  dom.stageLoading.hidden = false;
  dom.stageLoadingText.textContent = `正在载入 ${model.title} (${formatBytes(model.sizeBytes)})…`;
  dom.ctrlAnim.hidden = true;
  if (dom.stageJump) dom.stageJump.hidden = true;
  history.replaceState(null, '', `#model=${encodeURIComponent(model.id)}`);

  const v = ensureViewer();
  v.resize();
  const token = ++v.loadToken;
  clearHolder(v);

  v.loader.load(
    model.file,
    (gltf) => {
      if (token !== v.loadToken) return;
      const root = gltf.scene;
      let meshes = 0;
      let vertices = 0;
      let triangles = 0;
      const matSet = new Set();

      root.traverse((obj) => {
        if (!obj.isMesh) return;
        meshes += 1;
        const pos = obj.geometry?.attributes?.position;
        if (pos) vertices += pos.count;
        if (obj.geometry?.index) {
          triangles += obj.geometry.index.count / 3;
        } else if (pos) {
          triangles += pos.count / 3;
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m && matSet.add(m));
      });

      // Normalize scale and center nicely inside stage
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 6 / maxDim;
      root.scale.setScalar(scale);
      root.position.sub(center.multiplyScalar(scale));
      v.holder.add(root);

      const scaledSize = size.clone().multiplyScalar(scale);
      v.grid.position.y = -scaledSize.y / 2;

      const dist = Math.max(7.2, maxDim * scale * 1.45);
      v.defaultTarget.set(0, 0, 0);
      v.defaultCamPos.set(dist * 0.78, dist * 0.48, dist * 0.88);
      resetCamera();
      applyWireframe(state.wireframe);
      applyLightPreset(state.lightPreset);

      if (gltf.animations && gltf.animations.length > 0) {
        v.mixer = new THREE.AnimationMixer(root);
        gltf.animations.forEach((clip) => v.mixer.clipAction(clip).play());
        state.animPaused = false;
        dom.ctrlAnim.hidden = false;
        dom.ctrlAnim.textContent = '暂停动画';
        dom.ctrlAnim.classList.add('is-active');
      }

      dom.stageTelemetry.innerHTML = [
        `<span>大小 ${formatBytes(model.sizeBytes)}</span>`,
        `<span>网格 ${meshes}</span>`,
        `<span>三角面 ${Math.round(triangles).toLocaleString()}</span>`,
        `<span>顶点 ${vertices.toLocaleString()}</span>`,
        `<span>材质 ${matSet.size}</span>`,
        `<span>原尺寸 ${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)}</span>`,
        gltf.animations?.length ? `<span>动画 ${gltf.animations.length} 轨</span>` : '',
      ].filter(Boolean).join('');

      dom.stageLoading.hidden = true;
    },
    (evt) => {
      if (token !== v.loadToken || !evt.total) return;
      const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
      dom.stageLoadingText.textContent = `正在载入 ${model.title} · ${pct}%`;
    },
    (err) => {
      if (token !== v.loadToken) return;
      dom.stageLoadingText.textContent = `模型载入失败：${err?.message ?? '未知错误'}`;
    },
  );
}

async function openObserverByIndex(index) {
  const list = state.filteredObservers.length
    ? state.filteredObservers
    : (state.manifest?.observers ?? []).filter((o) => o.hasPreview);
  if (!list.length) return;
  const wrapped = ((index % list.length) + list.length) % list.length;
  state.stageMode = 'observer';
  state.activeObserverIndex = wrapped;
  const obs = list[wrapped];
  state.stageItemId = obs.id;

  dom.stageOverlay.hidden = false;
  dom.stageTitle.textContent = obs.title;
  dom.stageTag.textContent = `${obs.system} · 天体真身 ${wrapped + 1} / ${list.length}`;
  dom.stageDesc.textContent = `独立按需挂载 src/celestial-observers/${obs.id}/ 原生着色器球体，支持实时光照方向切换与气象流动。`;
  dom.stageTelemetry.innerHTML = `<span>ID ${escapeHtml(obs.id)}</span><span>模块 ${obs.fileCount}</span>`;
  dom.stageLoading.hidden = false;
  dom.stageLoadingText.textContent = `正在载入天体 ${obs.title}…`;
  dom.ctrlAnim.hidden = true;
  if (dom.stageJump) {
    dom.stageJump.hidden = false;
    dom.stageJump.href = atlasEntryUrl(`#system=${encodeURIComponent(obs.systemId)}`);
  }
  history.replaceState(null, '', `#observer=${encodeURIComponent(obs.id)}`);

  const v = ensureViewer();
  v.resize();
  const token = ++v.loadToken;
  clearHolder(v);

  try {
    const loadFactory = ORBIT_GLOBE_LOADERS[obs.id];
    if (!loadFactory) throw new Error(`No globe loader for ${obs.id}`);
    const factory = await loadFactory();
    if (token !== v.loadToken) return;
    const rawGlobe = factory(THREE, 2.8);
    const globe = rawGlobe?.isObject3D ? rawGlobe : rawGlobe?.group ?? rawGlobe;
    v.holder.add(globe);
    v.globeUpdate = typeof rawGlobe?.update === 'function' ? rawGlobe.update.bind(rawGlobe) : null;
    const { lightUniforms, weatherUniforms } = collectGlobeUniforms(globe);
    v.lightUniforms = lightUniforms;
    v.weatherUniforms = weatherUniforms;
    if (weatherUniforms.length > 0 || v.globeUpdate) {
      state.animPaused = false;
      dom.ctrlAnim.hidden = false;
      dom.ctrlAnim.textContent = '暂停气候';
      dom.ctrlAnim.classList.add('is-active');
    }

    // Auto-fit camera distance so wide rings aren't clipped
    const box = new THREE.Box3().setFromObject(globe);
    const size = new THREE.Vector3();
    box.getSize(size);
    const span = Math.max(size.x, size.y, size.z, 5.6);
    const fitScale = Math.min(2.2, Math.max(1.0, span / 6.6));
    v.grid.position.y = -Math.max(3.4, size.y * 0.55);
    v.defaultTarget.set(0, 0, 0);
    v.defaultCamPos.set(5.4 * fitScale, 2.2 * fitScale, 6.2 * fitScale);
    resetCamera();
    applyWireframe(state.wireframe);
    applyLightPreset(state.lightPreset);

    let verts = 0;
    let tris = 0;
    globe.traverse((obj) => {
      if (!obj.isMesh) return;
      const p = obj.geometry?.attributes?.position?.count ?? 0;
      verts += p;
      tris += obj.geometry?.index ? obj.geometry.index.count / 3 : p / 3;
    });
    dom.stageTelemetry.innerHTML = [
      `<span>ID ${escapeHtml(obs.id)}</span>`,
      `<span>星系 ${escapeHtml(obs.system)}</span>`,
      tris ? `<span>三角面 ${Math.round(tris).toLocaleString()}</span>` : '',
      `<span>Bloom · ACES 1.32</span>`,
      weatherUniforms.length ? `<span>动态气象 · 已启用</span>` : '',
    ].filter(Boolean).join('');

    dom.stageLoading.hidden = true;
  } catch (err) {
    if (token !== v.loadToken) return;
    dom.stageLoadingText.textContent = `天体载入失败：${err?.message ?? '未知错误'}`;
  }
}

async function openArtifactByIndex(index) {
  const list = state.manifest?.artifacts ?? [];
  if (!list.length) return;
  const wrapped = ((index % list.length) + list.length) % list.length;
  state.stageMode = 'artifact';
  state.activeArtifactIndex = wrapped;
  const meta = list[wrapped];
  const def = GALLERY_ARTIFACTS.find((x) => x.id === meta.id);
  if (!def) return;
  state.stageItemId = meta.id;

  dom.stageOverlay.hidden = false;
  dom.stageTitle.textContent = meta.title;
  dom.stageTag.textContent = `${meta.tag} · ${wrapped + 1} / ${list.length}`;
  dom.stageDesc.textContent = meta.desc;
  dom.stageTelemetry.innerHTML = `<span>${escapeHtml(meta.source)}</span><span>正在生成…</span>`;
  dom.stageLoading.hidden = false;
  dom.stageLoadingText.textContent = `正在实时构造 ${meta.title}…`;
  dom.ctrlAnim.hidden = true;
  if (dom.stageJump) dom.stageJump.hidden = true;
  history.replaceState(null, '', `#artifact=${encodeURIComponent(meta.id)}`);

  const v = ensureViewer();
  v.resize();
  v.scene.background = new THREE.Color(0x060a12);
  const token = ++v.loadToken;
  clearHolder(v);

  try {
    const built = await def.load(THREE);
    if (token !== v.loadToken) return;
    const obj = built.object;
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 6 / maxDim;
    obj.scale.setScalar(scale);
    obj.position.sub(center.multiplyScalar(scale));
    v.holder.add(obj);
    v.globeUpdate = typeof built.update === 'function' ? built.update : null;
    if (v.globeUpdate) {
      state.animPaused = false;
      dom.ctrlAnim.hidden = false;
      dom.ctrlAnim.textContent = '暂停动画';
      dom.ctrlAnim.classList.add('is-active');
    }

    const scaled = size.clone().multiplyScalar(scale);
    v.grid.position.y = -scaled.y / 2;
    const dist = Math.max(7.2, maxDim * scale * (def.camScale || 1.38));
    v.defaultTarget.set(0, 0, 0);
    v.defaultCamPos.set(dist * 0.78, dist * 0.42, dist * 0.88);
    resetCamera();
    applyWireframe(state.wireframe);
    v.renderer.toneMappingExposure = 1.28;

    let meshes = 0;
    let tris = 0;
    obj.traverse((n) => {
      if (!n.isMesh) return;
      meshes += 1;
      const p = n.geometry?.attributes?.position?.count ?? 0;
      tris += n.geometry?.index ? n.geometry.index.count / 3 : p / 3;
    });
    dom.stageTelemetry.innerHTML = [
      `<span>${escapeHtml(meta.source)}</span>`,
      `<span>网格 ${meshes}</span>`,
      `<span>三角面 ${Math.round(tris).toLocaleString()}</span>`,
      `<span>实时程序生成 · Bloom</span>`,
    ].join('');
    dom.stageLoading.hidden = true;
  } catch (err) {
    if (token !== v.loadToken) return;
    dom.stageLoadingText.textContent = `造物构建失败：${err?.message ?? '未知错误'}`;
  }
}

function closeStage() {
  dom.stageOverlay.hidden = true;
  if (viewer) {
    viewer.loadToken += 1;
    viewer.scene.background = null;
    clearHolder(viewer);
  }
  if (location.hash.startsWith('#model=') || location.hash.startsWith('#observer=') || location.hash.startsWith('#artifact=')) {
    history.replaceState(null, '', location.pathname + location.search);
  }
}

function openPosterLightbox(index) {
  const list = state.manifest.posters.filter((p) => matchesQuery(`${p.id} ${p.title} ${p.tag} ${p.observer ?? ''}`));
  const poster = list[index];
  if (!poster) return;
  dom.lightboxImg.src = poster.image;
  dom.lightboxImg.alt = poster.title;
  dom.lightboxTitle.textContent = poster.title;
  dom.lightboxTag.textContent = poster.tag;
  dom.lightbox.hidden = false;
}

function bindEvents() {
  dom.searchInput.addEventListener('input', () => {
    state.query = dom.searchInput.value;
    renderGrid();
  });

  if (dom.btnRandom) {
    dom.btnRandom.addEventListener('click', () => {
      if (!state.manifest) return;
      const models = state.manifest.models ?? [];
      const arts = state.manifest.artifacts ?? [];
      const obs = (state.manifest.observers ?? []).filter((o) => o.hasPreview);
      const total = models.length + arts.length + obs.length;
      if (!total) return;
      const pick = Math.floor(Math.random() * total);
      if (pick < models.length) {
        state.filteredModels = models;
        openModelByIndex(pick);
      } else if (pick < models.length + arts.length) {
        openArtifactByIndex(pick - models.length);
      } else {
        state.filteredObservers = obs;
        openObserverByIndex(pick - models.length - arts.length);
      }
    });
  }

  dom.tabs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    state.tab = btn.dataset.tab;
    state.subfilter = 'all';
    dom.tabs.querySelectorAll('.tab').forEach((t) => {
      const active = t === btn;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderGrid();
  });

  dom.subfilterBar.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-poster]');
    if (toggleBtn) {
      state.onlyWithPoster = !state.onlyWithPoster;
      state.subfilter = 'all';
      renderGrid();
      return;
    }
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    state.subfilter = btn.dataset.filter;
    renderGrid();
  });

  dom.grid.addEventListener('click', (e) => {
    const modelBtn = e.target.closest('[data-open-model]');
    if (modelBtn) {
      openModelByIndex(Number(modelBtn.dataset.openModel));
      return;
    }
    const artBtn = e.target.closest('[data-open-artifact]');
    if (artBtn) {
      openArtifactByIndex(Number(artBtn.dataset.openArtifact));
      return;
    }
    const obsBtn = e.target.closest('[data-open-observer]');
    if (obsBtn) {
      openObserverByIndex(Number(obsBtn.dataset.openObserver));
      return;
    }
    const posterBtn = e.target.closest('[data-open-poster]');
    if (posterBtn) {
      openPosterLightbox(Number(posterBtn.dataset.openPoster));
    }
  });

  dom.stageClose.addEventListener('click', closeStage);
  dom.stagePrev.addEventListener('click', () => {
    if (state.stageMode === 'observer') openObserverByIndex(state.activeObserverIndex - 1);
    else if (state.stageMode === 'artifact') openArtifactByIndex(state.activeArtifactIndex - 1);
    else openModelByIndex(state.activeModelIndex - 1);
  });
  dom.stageNext.addEventListener('click', () => {
    if (state.stageMode === 'observer') openObserverByIndex(state.activeObserverIndex + 1);
    else if (state.stageMode === 'artifact') openArtifactByIndex(state.activeArtifactIndex + 1);
    else openModelByIndex(state.activeModelIndex + 1);
  });

  document.querySelectorAll('[data-light]').forEach((btn) => {
    btn.addEventListener('click', () => applyLightPreset(btn.dataset.light));
  });

  dom.ctrlAutoRotate.addEventListener('click', () => {
    state.autoRotate = !state.autoRotate;
    dom.ctrlAutoRotate.classList.toggle('is-active', state.autoRotate);
    if (viewer) viewer.controls.autoRotate = state.autoRotate;
  });

  dom.ctrlWireframe.addEventListener('click', () => applyWireframe(!state.wireframe));

  dom.ctrlGrid.addEventListener('click', () => {
    state.showGrid = !state.showGrid;
    dom.ctrlGrid.classList.toggle('is-active', state.showGrid);
    if (viewer) viewer.grid.visible = state.showGrid;
  });

  dom.ctrlReset.addEventListener('click', resetCamera);

  if (dom.ctrlWallpaper) {
    dom.ctrlWallpaper.addEventListener('click', () => {
      if (!viewer) return;
      const src = viewer.renderer.domElement;
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      const ctx = out.getContext('2d');
      const grad = ctx.createRadialGradient(out.width * 0.5, out.height * 0.45, out.width * 0.04, out.width * 0.5, out.height * 0.5, out.width * 0.72);
      grad.addColorStop(0, state.stageMode === 'observer' ? '#0b1424' : '#1b2434');
      grad.addColorStop(1, '#04070d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
      if (state.stageMode === 'observer') viewer.composer.render();
      else viewer.renderer.render(viewer.scene, viewer.camera);
      ctx.drawImage(src, 0, 0, out.width, out.height);
      const a = document.createElement('a');
      a.download = `atlas-drift-${state.stageItemId || 'wallpaper'}.png`;
      a.href = out.toDataURL('image/png');
      a.click();
    });
  }

  dom.ctrlAnim.addEventListener('click', () => {
    state.animPaused = !state.animPaused;
    const isObs = state.stageMode === 'observer';
    dom.ctrlAnim.textContent = state.animPaused ? (isObs ? '恢复气候' : '播放动画') : (isObs ? '暂停气候' : '暂停动画');
    dom.ctrlAnim.classList.toggle('is-active', !state.animPaused);
  });

  dom.lightboxClose.addEventListener('click', () => { dom.lightbox.hidden = true; });
  dom.lightbox.addEventListener('click', (e) => {
    if (e.target === dom.lightbox) dom.lightbox.hidden = true;
  });

  window.addEventListener('keydown', (e) => {
    if (!dom.lightbox.hidden && e.key === 'Escape') {
      dom.lightbox.hidden = true;
      return;
    }
    if (dom.stageOverlay.hidden) return;
    if (e.key === 'Escape') closeStage();
    if (e.key === 'ArrowLeft') {
      if (state.stageMode === 'observer') openObserverByIndex(state.activeObserverIndex - 1);
      else if (state.stageMode === 'artifact') openArtifactByIndex(state.activeArtifactIndex - 1);
      else openModelByIndex(state.activeModelIndex - 1);
    }
    if (e.key === 'ArrowRight') {
      if (state.stageMode === 'observer') openObserverByIndex(state.activeObserverIndex + 1);
      else if (state.stageMode === 'artifact') openArtifactByIndex(state.activeArtifactIndex + 1);
      else openModelByIndex(state.activeModelIndex + 1);
    }
  });
}

async function init() {
  wireTopLinks();
  bindEvents();
  const res = await fetch('./manifest.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  state.manifest = await res.json();

  if (dom.statArtifacts) dom.statArtifacts.textContent = state.manifest.counts.artifacts ?? 0;
  dom.statModels.textContent = state.manifest.counts.models;
  dom.statObservers.textContent = state.manifest.counts.observers;
  dom.statFlights.textContent = state.manifest.counts.flights;
  dom.statPosters.textContent = state.manifest.counts.posters;

  renderGrid();

  // Support #model=<id>, #observer=<id>, and #artifact=<id> deep links
  if (location.hash.startsWith('#model=')) {
    const id = decodeURIComponent(location.hash.slice('#model='.length));
    const idx = state.filteredModels.findIndex((m) => m.id === id);
    if (idx >= 0) openModelByIndex(idx);
  } else if (location.hash.startsWith('#artifact=')) {
    const id = decodeURIComponent(location.hash.slice('#artifact='.length));
    state.tab = 'artifacts';
    dom.tabs.querySelectorAll('.tab').forEach((t) => {
      const active = t.dataset.tab === 'artifacts';
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderGrid();
    const idx = (state.manifest.artifacts ?? []).findIndex((a) => a.id === id);
    if (idx >= 0) openArtifactByIndex(idx);
  } else if (location.hash.startsWith('#observer=')) {
    const id = decodeURIComponent(location.hash.slice('#observer='.length));
    state.tab = 'observers';
    dom.tabs.querySelectorAll('.tab').forEach((t) => {
      const active = t.dataset.tab === 'observers';
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderGrid();
    const idx = state.filteredObservers.findIndex((o) => o.id === id);
    if (idx >= 0) openObserverByIndex(idx);
  }
}

init().catch((err) => {
  dom.grid.innerHTML = `<div class="empty-state">加载资产清单失败：${escapeHtml(err?.message ?? err)}</div>`;
});

/* ==================== 🧪 天体配方工坊 ==================== */
let lab = null;
const labParams = { ...PLANET_RECIPES[0] };

const LAB_KEYS = [
  'archetype', 'colorA', 'colorB', 'atmoColor', 'ringColor',
  'swirl', 'emission', 'cloudShadow', 'atmosphere', 'weatherSpeed',
  'ringEnabled', 'ringWidth', 'ringDensity', 'ringTilt',
];

function syncLabControls() {
  for (const key of LAB_KEYS) {
    const el = document.getElementById(`lab-${key}`);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = Boolean(labParams[key]);
    else el.value = String(labParams[key]);
  }
  dom.labPresets?.querySelectorAll('.chip').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.recipe === labParams.id);
  });
}

function ensureLab() {
  if (lab) {
    lab.resize();
    return lab;
  }
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  dom.labStage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060b14);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(6.4, 2.5, 7.6);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.65;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.44, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const planet = createProceduralPlanet(THREE, labParams, 2.5);
  scene.add(planet.group);

  // Subtle ambient star points
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 45 + Math.random() * 55;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.28, transparent: true, opacity: 0.72 })));

  function resize() {
    const w = dom.labStage.clientWidth || 640;
    const h = dom.labStage.clientHeight || 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const dt = clock.getDelta();
    if (state.tab !== 'lab') return;
    planet.update(dt);
    controls.update();
    composer.render();
  }
  loop();

  // Render preset chips
  dom.labPresets.innerHTML = PLANET_RECIPES.map(
    (r) => `<button type="button" class="chip" data-recipe="${escapeHtml(r.id)}" title="${escapeHtml(r.desc)}">${escapeHtml(r.name)}</button>`,
  ).join('');
  dom.labPresets.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-recipe]');
    if (!btn) return;
    const found = PLANET_RECIPES.find((r) => r.id === btn.dataset.recipe);
    if (!found) return;
    Object.assign(labParams, found);
    planet.applyParams(labParams);
    syncLabControls();
  });

  // Wire controls
  for (const key of LAB_KEYS) {
    const el = document.getElementById(`lab-${key}`);
    if (!el) continue;
    const evtName = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evtName, () => {
      labParams.id = 'custom';
      if (el.type === 'checkbox') labParams[key] = el.checked;
      else if (el.type === 'range' || key === 'archetype') labParams[key] = Number(el.value);
      else labParams[key] = el.value;
      planet.applyParams({ [key]: labParams[key] });
      syncLabControls();
    });
  }

  dom.labWallpaper?.addEventListener('click', () => {
    composer.render();
    const a = document.createElement('a');
    a.download = `atlas-recipe-${labParams.id || 'custom'}.png`;
    a.href = renderer.domElement.toDataURL('image/png');
    a.click();
  });

  dom.labCopy?.addEventListener('click', async () => {
    const json = JSON.stringify(labParams, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      dom.labCopy.textContent = '✓ 已复制 JSON';
      setTimeout(() => { dom.labCopy.textContent = '📋 复制配方 JSON'; }, 1600);
    } catch {
      prompt('复制以下天体配方 JSON：', json);
    }
  });

  syncLabControls();
  lab = { renderer, composer, planet, resize };
  return lab;
}

/* ==================== ✨ 星舰眼视光与环带定制工作台 ==================== */
let shipLab = null;
const shipState = {
  source: 'frost',
  variant: 'elysanthem',
  preset: 'filigree-star',
  lighting: 'pearl-star',
  profile: 2,
  thickness: 1,
  thrust: 0.36,
  keystar: 1.0,
  speed: 1.0,
  exposure: 1.28,
  autoRotate: true,
};

function applyShipOpticsToObject() {
  if (!shipLab?.currentObj) return;
  const finish = RIBBON_LIGHTING_STYLES[shipState.lighting] ?? RIBBON_LIGHTING_STYLES['pearl-star'];
  const accent = finish.accent ?? [1, 0.85, 0.65];
  const obj = shipLab.currentObj;

  // Frost starship procedural uniforms
  if (typeof obj.userData?.setSpacePalette === 'function') {
    const baseHex = '#' + finish.color.toString(16).padStart(6, '0');
    const accentColor = new THREE.Color(accent[0], accent[1], accent[2]);
    const deepColor = new THREE.Color(finish.color).multiplyScalar(0.32);
    obj.userData.setSpacePalette({
      hull: baseHex,
      hullShadow: '#' + deepColor.getHexString(),
      energy: '#' + accentColor.getHexString(),
      energyHot: '#f4fbff',
      edge: '#' + accentColor.clone().lerp(new THREE.Color('#ffdca4'), 0.4).getHexString(),
      edgeShadow: '#3f4c64',
      void: '#08111f',
    });
  }
  if (obj.userData?.keyStar?.set) {
    obj.userData.keyStar.set(0.68, 0.48, 0.56, shipState.keystar);
  }
  if (typeof obj.userData?.setVariant === 'function') {
    obj.userData.setVariant(shipState.variant);
  }

  // GLB morph targets & PBR materials (starship-explorer.glb)
  obj.traverse((n) => {
    if (!n.isMesh) return;
    if (n.morphTargetDictionary && n.morphTargetInfluences) {
      const dict = n.morphTargetDictionary;
      if (dict.ThickerSection !== undefined) n.morphTargetInfluences[dict.ThickerSection] = shipState.thickness;
      if (dict.WideRibbon !== undefined) n.morphTargetInfluences[dict.WideRibbon] = Number(shipState.profile === 1);
      if (dict.SculptedRibbon !== undefined) n.morphTargetInfluences[dict.SculptedRibbon] = Number(shipState.profile === 2);
    }
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of mats) {
      if (m?.isMeshStandardMaterial && /ribbon|band|wing|hull/i.test(n.name + m.name)) {
        m.color.setHex(finish.color);
        m.roughness = finish.roughness;
        m.metalness = finish.metalness;
        m.envMapIntensity = finish.reflection;
        m.needsUpdate = true;
      }
    }
  });
  shipLab.renderer.toneMappingExposure = shipState.exposure;
}

async function loadShipIntoLab(source) {
  if (!shipLab) return;
  shipState.source = source;
  const v = shipLab;
  while (v.holder.children.length) disposeResource(v.holder.children.pop());
  v.currentObj = null;

  document.getElementById('ship-variant-row').style.display = source === 'frost' ? 'flex' : 'none';
  document.getElementById('ship-profile-row').style.display = source === 'glb' ? 'flex' : 'none';
  document.getElementById('ship-thickness-row').style.display = source === 'glb' ? 'flex' : 'none';

  let root = null;
  if (source === 'frost') {
    const { createFrostStarship } = await import('../scene/frost-starship.js');
    root = createFrostStarship();
  } else {
    const gltf = await new Promise((resolve, reject) => v.loader.load('./models/starship-explorer.glb', resolve, undefined, reject));
    root = gltf.scene;
  }

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 6 / maxDim;
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  v.holder.add(root);
  v.currentObj = root;
  applyShipOpticsToObject();
  if (typeof root.userData?.advance === 'function') {
    root.userData.advance(0.04, shipState.thrust, false);
  }
}

function ensureShipLab() {
  if (shipLab) {
    shipLab.resize();
    return shipLab;
  }
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = shipState.exposure;
  dom.shipLabStage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060a12);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const hemi = new THREE.HemisphereLight(0xdce8ff, 0x162033, 0.95);
  const key = new THREE.DirectionalLight(0xfff1d6, 2.3);
  key.position.set(7, 9, 8);
  const rim = new THREE.DirectionalLight(0x7cb6ff, 1.35);
  rim.position.set(-7, 4, -6);
  scene.add(hemi, key, rim);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  camera.position.set(6.4, 2.8, 7.2);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.autoRotate = shipState.autoRotate;
  controls.autoRotateSpeed = 0.85;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.44, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const holder = new THREE.Group();
  scene.add(holder);

  const draco = new DRACOLoader();
  draco.setDecoderPath('./draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  // Fill dropdowns from Explore presets
  const presetEl = document.getElementById('ship-preset');
  const lightingEl = document.getElementById('ship-lighting');
  presetEl.innerHTML = Object.entries(RIBBON_PRESETS)
    .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.label)}</option>`)
    .join('');
  lightingEl.innerHTML = Object.entries(RIBBON_LIGHTING_STYLES)
    .map(([k, v]) => `<option value="${escapeHtml(k)}">${escapeHtml(v.label)}</option>`)
    .join('');
  presetEl.value = shipState.preset;
  lightingEl.value = shipState.lighting;

  function resize() {
    const w = dom.shipLabStage.clientWidth || 640;
    const h = dom.shipLabStage.clientHeight || 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloom.resolution.set(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const dt = clock.getDelta();
    if (state.tab !== 'ship-lab') return;
    if (shipLab?.currentObj?.userData?.advance) {
      shipLab.currentObj.userData.advance(dt * shipState.speed, shipState.thrust, false);
    } else if (shipLab?.currentObj && shipState.speed > 0) {
      shipLab.currentObj.rotation.y += dt * 0.16 * shipState.speed;
    }
    controls.update();
    composer.render();
  }
  loop();

  // Wire controls
  document.getElementById('ship-source').addEventListener('change', (e) => loadShipIntoLab(e.target.value));
  document.getElementById('ship-variant').addEventListener('change', (e) => {
    shipState.variant = e.target.value;
    applyShipOpticsToObject();
  });
  presetEl.addEventListener('change', (e) => {
    const p = RIBBON_PRESETS[e.target.value];
    if (!p) return;
    shipState.preset = e.target.value;
    shipState.lighting = p.lighting;
    shipState.profile = p.profile;
    shipState.thickness = p.thickness;
    shipState.speed = p.speed;
    lightingEl.value = p.lighting;
    document.getElementById('ship-profile').value = String(p.profile);
    document.getElementById('ship-thickness').value = String(p.thickness);
    document.getElementById('ship-speed').value = String(p.speed);
    applyShipOpticsToObject();
  });
  lightingEl.addEventListener('change', (e) => {
    shipState.lighting = e.target.value;
    applyShipOpticsToObject();
  });
  document.getElementById('ship-profile').addEventListener('change', (e) => {
    shipState.profile = Number(e.target.value);
    applyShipOpticsToObject();
  });
  document.getElementById('ship-thickness').addEventListener('input', (e) => {
    shipState.thickness = Number(e.target.value);
    applyShipOpticsToObject();
  });
  document.getElementById('ship-thrust').addEventListener('input', (e) => { shipState.thrust = Number(e.target.value); });
  document.getElementById('ship-keystar').addEventListener('input', (e) => {
    shipState.keystar = Number(e.target.value);
    applyShipOpticsToObject();
  });
  document.getElementById('ship-speed').addEventListener('input', (e) => { shipState.speed = Number(e.target.value); });
  document.getElementById('ship-exposure').addEventListener('input', (e) => {
    shipState.exposure = Number(e.target.value);
    renderer.toneMappingExposure = shipState.exposure;
  });
  document.getElementById('ship-shots').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-shot]');
    if (!btn) return;
    document.querySelectorAll('#ship-shots .chip').forEach((b) => b.classList.toggle('is-active', b === btn));
    const shot = btn.dataset.shot;
    const pos = shot === 'ribbon' ? [3.2, 1.35, 3.8] : shot === 'core' ? [1.55, 0.58, 1.95] : [6.4, 2.8, 7.2];
    camera.position.set(...pos);
    controls.target.set(0, 0, 0);
    controls.update();
  });
  document.getElementById('ship-autorotate').addEventListener('click', (e) => {
    shipState.autoRotate = !shipState.autoRotate;
    controls.autoRotate = shipState.autoRotate;
    e.currentTarget.textContent = shipState.autoRotate ? '暂停旋转' : '自动旋转';
  });
  document.getElementById('ship-wallpaper').addEventListener('click', () => {
    composer.render();
    const a = document.createElement('a');
    a.download = `atlas-starship-${shipState.source}-${shipState.preset}.png`;
    a.href = renderer.domElement.toDataURL('image/png');
    a.click();
  });

  shipLab = { renderer, scene, camera, controls, composer, holder, loader, currentObj: null, resize };
  loadShipIntoLab(shipState.source);
  return shipLab;
}

// Used by tools/capture-gallery-posters.mjs --only=artifacts (2x SSAA + Bloom)
window.__galleryCaptureArtifact = async (artifactId, width = 960, height = 600) => {
  const def = GALLERY_ARTIFACTS.find((x) => x.id === artifactId);
  if (!def) throw new Error(`Artifact not found: ${artifactId}`);

  const v = ensureViewer();
  const prevAuto = v.controls.autoRotate;
  const prevGrid = v.grid.visible;
  const prevMode = state.stageMode;
  state.stageMode = 'artifact';
  v.controls.autoRotate = false;
  v.grid.visible = false;
  clearHolder(v);

  const rw = width * 2;
  const rh = height * 2;
  v.camera.aspect = width / height;
  v.camera.updateProjectionMatrix();
  v.renderer.setPixelRatio(1);
  v.renderer.setSize(rw, rh, false);
  v.composer.setPixelRatio(1);
  v.composer.setSize(rw, rh);
  v.bloomPass.resolution.set(rw, rh);
  v.renderer.toneMappingExposure = 1.28;

  const built = await def.load(THREE);
  const obj = built.object;
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 6 / maxDim;
  obj.scale.setScalar(scale);
  obj.position.sub(center.multiplyScalar(scale));
  v.holder.add(obj);
  if (typeof built.update === 'function') {
    try { built.update(0.8, 2.4); } catch {}
  }

  const dist = Math.max(7.2, maxDim * scale * (def.camScale || 1.38));
  v.controls.target.set(0, 0, 0);
  v.camera.position.set(dist * 0.78, dist * 0.42, dist * 0.88);
  v.controls.update();

  v.scene.background = new THREE.Color(0x060a12);
  v.composer.render();
  v.composer.render();

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(v.renderer.domElement, 0, 0, width, height);

  v.scene.background = null;
  state.stageMode = prevMode;
  const dataUrl = out.toDataURL('image/webp', 0.94);
  v.controls.autoRotate = prevAuto;
  v.grid.visible = prevGrid;
  v.resize();
  return dataUrl;
};

// Used by tools/capture-gallery-posters.mjs to capture 2x supersampled studio posters.
window.__galleryCapture = async (modelId, width = 960, height = 600) => {
  if (!state.manifest) throw new Error('Manifest not ready');
  const model = state.manifest.models.find((m) => m.id === modelId);
  if (!model) throw new Error(`Model not found: ${modelId}`);

  const v = ensureViewer();
  const prevAuto = v.controls.autoRotate;
  const prevGrid = v.grid.visible;
  const prevMode = state.stageMode;
  state.stageMode = 'model';
  v.controls.autoRotate = false;
  v.grid.visible = false;
  v.scene.background = null;
  clearHolder(v);
  applyLightPreset('museum');

  const rw = width * 2;
  const rh = height * 2;
  v.camera.aspect = width / height;
  v.camera.updateProjectionMatrix();
  v.renderer.setPixelRatio(1);
  v.renderer.setSize(rw, rh, false);

  const gltf = await new Promise((resolve, reject) => {
    v.loader.load(model.file, resolve, undefined, reject);
  });

  const root = gltf.scene;
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 6 / maxDim;
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  v.holder.add(root);

  const dist = Math.max(7.2, maxDim * scale * 1.48);
  v.controls.target.set(0, 0, 0);
  v.camera.position.set(dist * 0.78, dist * 0.44, dist * 0.88);
  v.controls.update();

  // Render two frames at 2x resolution for clean glass/metallic edges
  v.renderer.toneMappingExposure = 1.24;
  v.renderer.render(v.scene, v.camera);
  v.renderer.render(v.scene, v.camera);

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.45, width * 0.04, width * 0.5, height * 0.5, width * 0.72);
  if (model.category === 'ship') {
    bg.addColorStop(0, '#182b47');
    bg.addColorStop(1, '#06090f');
  } else if (model.category === 'cosmos') {
    bg.addColorStop(0, '#132f3d');
    bg.addColorStop(1, '#05080f');
  } else if (model.category === 'character') {
    bg.addColorStop(0, '#271e3f');
    bg.addColorStop(1, '#07080f');
  } else {
    bg.addColorStop(0, '#24221c');
    bg.addColorStop(0.42, '#101827');
    bg.addColorStop(1, '#05080e');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(v.renderer.domElement, 0, 0, width, height);

  const dataUrl = out.toDataURL('image/webp', 0.94);

  state.stageMode = prevMode;
  v.controls.autoRotate = prevAuto;
  v.grid.visible = prevGrid;
  v.resize();
  return dataUrl;
};

// Used by tools/capture-gallery-posters.mjs --only=observers (2x supersampled + Bloom)
window.__galleryCaptureObserver = async (observerId, width = 960, height = 600) => {
  const loadFactory = ORBIT_GLOBE_LOADERS[observerId];
  if (!loadFactory) throw new Error(`No globe loader for ${observerId}`);

  const v = ensureViewer();
  const prevAuto = v.controls.autoRotate;
  const prevGrid = v.grid.visible;
  const prevMode = state.stageMode;
  state.stageMode = 'observer';
  v.controls.autoRotate = false;
  v.grid.visible = false;
  clearHolder(v);

  // Render at 2x resolution for crisp ring gaps, craters, and cloud filaments
  const rw = width * 2;
  const rh = height * 2;
  v.camera.aspect = width / height;
  v.camera.updateProjectionMatrix();
  v.renderer.setPixelRatio(1);
  v.renderer.setSize(rw, rh, false);
  v.composer.setPixelRatio(1);
  v.composer.setSize(rw, rh);
  v.bloomPass.resolution.set(rw, rh);
  v.renderer.toneMappingExposure = 1.32;

  const factory = await loadFactory();
  const rawGlobe = factory(THREE, 2.8);
  const globe = rawGlobe?.isObject3D ? rawGlobe : rawGlobe?.group ?? rawGlobe;
  v.holder.add(globe);
  const { lightUniforms, weatherUniforms } = collectGlobeUniforms(globe);
  v.lightUniforms = lightUniforms;
  v.weatherUniforms = weatherUniforms;
  v.currentSunDir.set(-0.68, 0.48, 0.55).normalize();
  for (const u of lightUniforms) u.value.copy(v.currentSunDir);
  for (const u of weatherUniforms) u.value = 3.2;
  if (typeof rawGlobe?.update === 'function') {
    try { rawGlobe.update(3.2, v.currentSunDir); } catch {}
  }

  const box = new THREE.Box3().setFromObject(globe);
  const size = new THREE.Vector3();
  box.getSize(size);
  const span = Math.max(size.x, size.y, size.z, 5.6);
  const fitScale = Math.min(2.2, Math.max(1.0, span / 6.6));
  v.controls.target.set(0, 0, 0);
  v.camera.position.set(5.4 * fitScale, 2.0 * fitScale, 6.2 * fitScale);
  v.controls.update();

  // Render directly into deep space background + subtle Bloom
  v.scene.background = new THREE.Color(0x060b14);
  v.composer.render();
  v.composer.render();

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(v.renderer.domElement, 0, 0, width, height);

  // Reset transparent background for GLB stage
  v.scene.background = null;
  state.stageMode = prevMode;

  const dataUrl = out.toDataURL('image/webp', 0.94);
  v.controls.autoRotate = prevAuto;
  v.grid.visible = prevGrid;
  v.resize();
  return dataUrl;
};
