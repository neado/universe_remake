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
import { createFeatheredAtmosphereMesh } from '../scene/planetary-physics-engine.js';
import { disposeResource } from '../scene/dispose-utils.js';
import { encodeAtlasReturn } from '../atlas-return.js';
import { installHudPreference } from '../ui/hud-preference.js';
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
  { kind: 'observer', id: 'sol-earth' },
  { kind: 'observer', id: 'sol-saturn' },
  { kind: 'observer', id: 'sirius-3' },
  { kind: 'artifact', id: 'dyson-horizon-wonder' },
  { kind: 'observer', id: 'sol-sun' },
  { kind: 'observer', id: 'crab-anvil' },
  { kind: 'artifact', id: 'crab-nebula-wonder' },
  { kind: 'model', id: 'future-courtyard' },
  { kind: 'observer', id: 'sol-jupiter' },
  { kind: 'observer', id: 'world-imp-ecum' },
  { kind: 'artifact', id: 'cygnus-binary-wonder' },
  { kind: 'observer', id: 'proxima-b' },
  { kind: 'artifact', id: 'frost-starship' },
  { kind: 'observer', id: 'dyson-garden' },
  { kind: 'artifact', id: 'relativistic-black-hole' },
  { kind: 'flight', id: 'lowpass' },
  { kind: 'model', id: 'port-bearing-hub' },
  { kind: 'flight', id: 'volcanolake-panorama' },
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
  observerScope: 'curated', // 'curated' 殿堂主力 | 'all-3d' 全部 3D 天体与卫星 | 'all' 全部档案
  stageMode: 'model',
  stageItemId: '',
  lightPreset: 'museum',
  autoRotate: true,
  wireframe: false,
  showGrid: false,
  showAtmo: true,
  showStars: true,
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
  stageJumpAlt: document.getElementById('stage-jump-alt'),
  stageClose: document.getElementById('stage-close'),
  stageModeGroup: document.getElementById('stage-mode-group'),
  ctrlAtmo: document.getElementById('ctrl-atmo'),
  ctrlStars: document.getElementById('ctrl-stars'),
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

const stageHud = installHudPreference({
  host: dom.stageOverlay,
  isHidden: () => dom.stageOverlay.classList.contains('hud-hidden'),
  setHidden: hidden => dom.stageOverlay.classList.toggle('hud-hidden', hidden),
});

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

function atlasEntryUrl(hash = '') {
  const base = location.protocol === 'file:' ? '../atlas-drift.html' : '../index.html';
  return hash ? `${base}${hash}` : base;
}

function resolveDestinationUrl(dest) {
  if (!dest) return '';
  if (dest.combat) return '../combat/atlas-combat.html';
  if (dest.flyId) return atlasEntryUrl(`#fly=${encodeURIComponent(dest.flyId)}`);
  if (dest.exploreQuery) return `../explore/atlas-explore.html${dest.exploreQuery}`;
  if (dest.atlasState) {
    const encoded = encodeAtlasReturn(dest.atlasState);
    return encoded ? atlasEntryUrl(`#atlas=${encodeURIComponent(encoded)}`) : atlasEntryUrl();
  }
  return atlasEntryUrl();
}

function applyStageDestinations(destinations = []) {
  const valid = (destinations ?? [])
    .map((d) => ({ ...d, url: resolveDestinationUrl(d) }))
    .filter((d) => Boolean(d.url));
  if (dom.stageJump) {
    if (valid[0]) {
      dom.stageJump.hidden = false;
      dom.stageJump.href = valid[0].url;
      dom.stageJump.textContent = `${valid[0].label} →`;
    } else {
      dom.stageJump.hidden = true;
    }
  }
  if (dom.stageJumpAlt) {
    if (valid[1]) {
      dom.stageJumpAlt.hidden = false;
      dom.stageJumpAlt.href = valid[1].url;
      dom.stageJumpAlt.textContent = `${valid[1].label} →`;
    } else {
      dom.stageJumpAlt.hidden = true;
    }
  }
}

function renderSciencePill(obs, extraClass = '') {
  if (!obs?.scienceLabel) return '';
  const tier = obs.scienceTier || 'inferred';
  const cls = `science-pill is-${escapeHtml(tier)}${extraClass ? ` ${extraClass}` : ''}`;
  const title = obs.scienceNote ? ` title="${escapeHtml(obs.scienceNote)}"` : '';
  return `<span class="${cls}"${title}>${escapeHtml(obs.scienceLabel)}</span>`;
}

function renderCardJumpBadge(destinations = []) {
  const primary = (destinations ?? [])[0];
  const url = resolveDestinationUrl(primary);
  if (!url) return '';
  const shortLabel = primary.flyId
    ? '实机飞行 ↗'
    : primary.exploreQuery
      ? '进探索界面 ↗'
      : primary.combat
        ? '进战斗界面 ↗'
        : '进精细界面 ↗';
  return `<a class="card-jump-link" href="${escapeHtml(url)}" data-stop-card="1" title="${escapeHtml(primary.label)}">${shortLabel}</a>`;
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
    const allObs = state.manifest.observers;
    const curatedCount = allObs.filter((o) => o.curated).length;
    const all3dCount = allObs.filter((o) => Boolean(o.hasPreview && o.poster)).length;
    const pool = state.observerScope === 'curated'
      ? allObs.filter((o) => o.curated)
      : state.observerScope === 'all-3d'
        ? allObs.filter((o) => Boolean(o.hasPreview && o.poster))
        : allObs;
    const systems = new Map();
    for (const o of pool) {
      systems.set(o.system, (systems.get(o.system) ?? 0) + 1);
    }
    const scopeBtns = [
      `<button type="button" class="filter-chip is-toggle ${state.observerScope === 'curated' ? 'is-active' : ''}" data-obs-scope="curated">✦ 殿堂主力天体 (${curatedCount})</button>`,
      `<button type="button" class="filter-chip is-toggle ${state.observerScope === 'all-3d' ? 'is-active' : ''}" data-obs-scope="all-3d">全部天体与卫星 (${all3dCount})</button>`,
      `<button type="button" class="filter-chip is-toggle ${state.observerScope === 'all' ? 'is-active' : ''}" data-obs-scope="all">全部档案 (${allObs.length})</button>`,
    ].join('');
    items = [
      { id: 'all', label: `全部星系 (${pool.length})` },
      ...[...systems.entries()].map(([name, count]) => ({ id: name, label: `${name} (${count})` })),
    ];
    dom.subfilterBar.hidden = false;
    dom.subfilterBar.innerHTML =
      scopeBtns +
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
          <article class="card" role="button" tabindex="0" data-open-model="${idx}">
            <div class="card-visual is-${escapeHtml(m.category)}">
              ${m.poster ? `<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">${CATEGORY_GLYPH[m.category] ?? '◈'}</span>`}
              <span class="badge">3D 模型 · ${escapeHtml(m.tag)}</span>
              <span class="size-badge">${formatBytes(m.sizeBytes)}</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(m.title)}</h3>
              <p class="card-desc">${escapeHtml(m.desc)}</p>
              <div class="card-foot">
                <span>${escapeHtml(CATEGORY_LABELS[m.category] ?? m.category)}</span>
                <div class="card-foot-actions">${renderCardJumpBadge(m.destinations)}<span>3D 把玩 →</span></div>
              </div>
            </div>
          </article>`);
      } else if (ref.kind === 'artifact') {
        const list = state.manifest.artifacts ?? [];
        const a = list.find((x) => x.id === ref.id);
        if (!a || !matchesQuery(`${a.id} ${a.title} ${a.tag} ${a.desc}`)) continue;
        const idx = list.indexOf(a);
        cards.push(`
          <article class="card" role="button" tabindex="0" data-open-artifact="${idx}">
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
                <div class="card-foot-actions">${renderCardJumpBadge(a.destinations)}<span>3D 把玩 →</span></div>
              </div>
            </div>
          </article>`);
      } else if (ref.kind === 'observer') {
        const previewList = state.manifest.observers.filter((x) => x.hasPreview);
        const o = previewList.find((x) => x.id === ref.id);
        if (!o || !matchesQuery(`${o.id} ${o.title} ${o.system} ${o.desc ?? ''}`)) continue;
        state.filteredObservers = previewList;
        const idx = previewList.indexOf(o);
        cards.push(`
          <article class="card" role="button" tabindex="0" data-open-observer="${idx}">
            <div class="card-visual">
              ${o.poster ? `<img src="${escapeHtml(o.poster)}" alt="${escapeHtml(o.title)}" loading="lazy">` : `<span class="glyph" aria-hidden="true">◉</span>`}
              <span class="badge">天体真身 · ${escapeHtml(o.system)}</span>
              ${renderSciencePill(o, 'is-card-overlay')}
              <span class="size-badge">3D 真身</span>
            </div>
            <div class="card-body">
              <h3 class="card-title">${escapeHtml(o.title)}</h3>
              <p class="card-desc">${escapeHtml(o.desc || `独立按需挂载 ${o.id} 原生着色器球体，支持气象流动与光照切换。`)}</p>
              <div class="card-foot">
                <span>${escapeHtml(o.system)}</span>
                <div class="card-foot-actions">${renderCardJumpBadge(o.destinations)}<span>3D 把玩 →</span></div>
              </div>
            </div>
          </article>`);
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
        <article class="card" role="button" tabindex="0" data-open-artifact="${realIdx}">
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
              <div class="card-foot-actions">${renderCardJumpBadge(a.destinations)}<span>3D 把玩 →</span></div>
            </div>
          </div>
        </article>`;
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
        <article class="card" role="button" tabindex="0" data-open-model="${idx}">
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
              <div class="card-foot-actions">${renderCardJumpBadge(m.destinations)}<span>3D 把玩 →</span></div>
            </div>
          </div>
        </article>`,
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

  // observers directory (搜索时自动跨全库检索，不因默认殿堂分级漏搜卫星)
  const hasSearch = state.query.trim().length > 0;
  const list = state.manifest.observers.filter((o) => {
    if (!hasSearch) {
      if (state.observerScope === 'curated' && !o.curated) return false;
      if (state.observerScope === 'all-3d' && !(o.hasPreview && o.poster)) return false;
    }
    if (state.subfilter !== 'all' && o.system !== state.subfilter) return false;
    return matchesQuery(`${o.id} ${o.title} ${o.system} ${o.scienceLabel ?? ''} ${o.scienceNote ?? ''} ${o.traits.join(' ')}`);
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
          ${renderSciencePill(o, 'is-card-overlay')}
          <span class="size-badge">${o.hasPreview ? '3D 真身' : `${o.fileCount} 模块`}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(o.title)}</h3>
          <p class="card-desc">ID: <code>${escapeHtml(o.id)}</code>${o.scienceNote ? ` · ${escapeHtml(o.scienceNote)}` : ''}</p>
          <div class="trait-row">
            ${(o.traits.length ? o.traits : ['天体资产']).map((t) => `<span class="trait${t === o.scienceLabel ? ` is-${escapeHtml(o.scienceTier || 'inferred')}` : ''}">${escapeHtml(t)}</span>`).join('')}
          </div>
          <div class="card-foot">
            <span>${escapeHtml(o.system)}</span>
            <div class="card-foot-actions">${previewIdx >= 0 ? renderCardJumpBadge(o.destinations) : ''}<span>${o.hasPreview ? '3D 把玩 →' : '进精细界面 →'}</span></div>
          </div>
        </div>`;
      if (previewIdx >= 0) {
        return `<article class="card" role="button" tabindex="0" data-open-observer="${previewIdx}">${inner}</article>`;
      }
      const fallbackUrl = resolveDestinationUrl(o.destinations?.[0]) || atlasEntryUrl();
      return `<a class="card" href="${escapeHtml(fallbackUrl)}">${inner}</a>`;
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
  // OrbitControls owns this canvas. A native fling can otherwise consume the
  // very next tap on Reset or Close even after the pointer has been released.
  renderer.domElement.addEventListener('touchstart', e => {
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 5000);
  camera.position.set(4, 2.5, 6);

  const controls = new OrbitControls(camera, renderer.domElement);
  // Static atlases can keep the last frame after orbit damping settles.
  // Camera changes include wheel, pinch, drag and automatic rotation.
  let dirty = true;
  const invalidate = () => { dirty = true; };
  controls.addEventListener('change', invalidate);
  dom.stageOverlay.addEventListener('click', invalidate);
  dom.stageModeGroup.addEventListener('change', invalidate);
  renderer.domElement.addEventListener('webglcontextrestored', invalidate);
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

  // 克制细腻的深空背景星幕（增强天体悬浮感，且不喧宾夺主）
  const starCount = 560;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  let starSeed = 0x9e3779b9;
  const nextRand = () => {
    starSeed = (Math.imul(1664525, starSeed) + 1013904223) >>> 0;
    return starSeed / 4294967296;
  };
  for (let i = 0; i < starCount; i += 1) {
    const r = 110 + nextRand() * 140;
    const theta = nextRand() * Math.PI * 2;
    const phi = Math.acos(2 * nextRand() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const tint = nextRand();
    const bright = 0.42 + 0.58 * (nextRand() ** 1.6);
    if (tint < 0.25) {
      starCol[i * 3] = 0.72 * bright;
      starCol[i * 3 + 1] = 0.86 * bright;
      starCol[i * 3 + 2] = 1.0 * bright;
    } else if (tint > 0.8) {
      starCol[i * 3] = 1.0 * bright;
      starCol[i * 3 + 1] = 0.87 * bright;
      starCol[i * 3 + 2] = 0.70 * bright;
    } else {
      starCol[i * 3] = 0.92 * bright;
      starCol[i * 3 + 1] = 0.95 * bright;
      starCol[i * 3 + 2] = 1.0 * bright;
    }
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starfield = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 0.52,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  starfield.visible = false;
  scene.add(starfield);

  const holder = new THREE.Group();
  scene.add(holder);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.40, 0.86);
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
    invalidate();
    const w = dom.stageCanvasWrap.clientWidth || window.innerWidth;
    const h = dom.stageCanvasWrap.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    viewer?.resizeOrbit?.();
    if (viewer?.observerView) camera.fov = observerFov(viewer.observerView, camera.aspect);
    if (viewer?.observerView?.zoomForAspect) camera.zoom = viewer.observerView.zoomForAspect(camera.aspect);
    camera.updateProjectionMatrix();
    viewer?.refreshSample?.();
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
    const dt = Math.min(clock.getDelta(), 0.08);
    // A closed, empty stage needs no WebGL passes. Offscreen poster
    // captures still mount their own mesh and can advance texture uploads.
    if (dom.stageOverlay.hidden && holder.children.length === 0) return;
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
    if (viewer.renderOnDemand && !dirty) return;
    dirty = false;
    if (viewer?.observerView && starfield.visible) {
      // A telescope field is much narrower than the standard gallery lens.
      starfield.scale.setScalar(.04);
      starfield.position.copy(camera.position).normalize().multiplyScalar(-14);
    }
    if (state.stageMode === 'observer' || state.stageMode === 'artifact') {
      composer.render();
      viewer?.checkAtlasAfterRender?.();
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
    starfield,
    holder,
    loader,
    composer,
    bloomPass,
    mixer: null,
    globeUpdate: null,
    globeDispose: null,
    atmoLayers: [],
    currentSunDir: new THREE.Vector3(-0.56, 0.42, 0.71).normalize(),
    lightUniforms: [],
    sunPosUniforms: [],
    weatherUniforms: [],
    defaultCamPos: new THREE.Vector3(4, 2.5, 6),
    defaultTarget: new THREE.Vector3(0, 0, 0),
    loadToken: 0,
    renderOnDemand: false,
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

// 仅包含接收世界空间方向向量的标准光照 uniform；物体局部坐标系 uniform（如 uStar / uLamp / uVeilSun / uReliefSun）统一交由 rawGlobe.update(elapsed, sunDir) 转换
const LIGHT_UNIFORM_KEYS = ['uLight', 'uSunDir', 'uSun', 'uAtmoSunDir'];
const TIME_UNIFORM_KEYS = ['uWeatherTime', 'uTime', 'seconds', 'uAtmoTime'];

function collectGlobeUniforms(root) {
  const lightSet = new Set();
  const sunPosSet = new Set();
  const weatherSet = new Set();
  const atmoLayers = [];
  root.traverse((obj) => {
    if (obj.userData?.isAtmosphereLayer) atmoLayers.push(obj);
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      const u = m?.uniforms;
      if (!u) continue;
      for (const key of LIGHT_UNIFORM_KEYS) {
        if (u[key]?.value?.isVector3) lightSet.add(u[key]);
      }
      if (u.uSunWorldPos?.value?.isVector3) sunPosSet.add(u.uSunWorldPos);
      for (const key of TIME_UNIFORM_KEYS) {
        if (u[key] && typeof u[key].value === 'number') weatherSet.add(u[key]);
      }
    }
  });
  return {
    lightUniforms: [...lightSet],
    sunPosUniforms: [...sunPosSet],
    weatherUniforms: [...weatherSet],
    atmoLayers,
  };
}

function isGlobeAsyncReady(root) {
  let pending = false;
  root.traverse((obj) => {
    const ud = obj.userData;
    if (ud?.mercuryTerrain?.state === 'pending') pending = true;
    if (ud?.ironBasin?.ready && !ud.ironBasin.ready()) pending = true;
    if (ud?.redSand?.ready && !ud.redSand.ready()) pending = true;
    if (typeof ud?.galleryAtlas?.ready === 'function' && !ud.galleryAtlas.ready()) pending = true;
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      const u = m?.uniforms;
      if (!u) continue;
      for (const key of ['uReady', 'uEmberReady', 'uCenReady']) {
        if (u[key] && typeof u[key].value === 'number' && u[key].value < 0.5) {
          pending = true;
        }
      }
    }
  });
  return !pending;
}

async function waitForGlobeReady(v, root, timeoutMs = 4500) {
  const start = performance.now();
  const token = v.loadToken;
  const terrain = root.userData.mercuryTerrain;
  let frame = v.renderer.info.render.frame;
  while (!isGlobeAsyncReady(root) && performance.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 45));
    if (token !== v.loadToken) return;
    // Hidden poster tabs may have no animation frames. Advance at most one
    // upload per render, and only when the normal viewer loop has stalled.
    if (terrain?.needsRender && frame === v.renderer.info.render.frame) v.composer.render();
    frame = v.renderer.info.render.frame;
  }
  if (terrain) {
    if (terrain.state === 'pending') terrain.useFallback();
    return;
  }
  // 留两帧确保异步加载完成的 Texture 完成 WebGL 上传
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

function computeAccurateBox(root, { isModel = false, isComet = false, isObserver = false } = {}) {
  root.updateMatrixWorld(true);
  if (Number.isFinite(root.userData?.fitRadius) && root.userData.fitRadius > 0) {
    const r = root.userData.fitRadius;
    return new THREE.Box3(new THREE.Vector3(-r, -r, -r), new THREE.Vector3(r, r, r));
  }
  if (isComet) {
    // 彗星优先围绕彗核附近构图，兼顾彗核清晰度与双尾舒展
    const core =
      root.userData?.pilgrimComet?.core ||
      root.userData?.dysonComet?.core ||
      root.children.find((c) => /core|nucleus|rock/i.test(c.name)) ||
      root.children[0];
    if (core) {
      const coreBox = new THREE.Box3().setFromObject(core);
      if (!coreBox.isEmpty() && Number.isFinite(coreBox.min.x)) {
        const size = new THREE.Vector3();
        coreBox.getSize(size);
        const r = Math.max(size.x, size.y, size.z, 2.0) * 2.1;
        const center = new THREE.Vector3();
        coreBox.getCenter(center);
        return new THREE.Box3(
          new THREE.Vector3(center.x - r, center.y - r * 0.72, center.z - r),
          new THREE.Vector3(center.x + r, center.y + r * 0.72, center.z + r),
        );
      }
    }
  }

  const box = new THREE.Box3();
  const tmpV = new THREE.Vector3();

  // 天体模式：逐网格采样真实世界坐标顶点求紧密包围盒，彻底消灭旋转球体局部 AABB 角点 √3 膨胀导致的小圆豆 Bug，
  // 同时跳过喷流粒子与非环超大透明气幕，确保球体本体稳居画面中央饱满占屏。
  if (isObserver) {
    const tmpBox = new THREE.Box3();
    let coreMaxR = 0;
    const primaryBody = root.userData?.planetBody || (root.isMesh ? root : null);
    if (primaryBody?.geometry?.attributes?.position) {
      const p = primaryBody.geometry.attributes.position;
      const step = Math.max(1, Math.floor(p.count / 240));
      for (let i = 0; i < p.count; i += step) {
        tmpV.fromBufferAttribute(p, i).applyMatrix4(primaryBody.matrixWorld);
        coreMaxR = Math.max(coreMaxR, tmpV.length());
      }
    }
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry?.attributes?.position) return;
      if (obj.userData?.isAtmosphereLayer) return;
      if (/plume|jet|spray|particle|mist|streamer|veil|curtain/i.test(obj.name || '')) return;
      const isRing = /ring|division/i.test(obj.name || '') || obj.geometry.type === 'RingGeometry' || obj.geometry.type === 'PlaneGeometry';
      const isTransparent = Array.isArray(obj.material)
        ? obj.material.every((m) => m?.transparent)
        : Boolean(obj.material?.transparent);
      const pos = obj.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 640));
      tmpBox.makeEmpty();
      let maxD = 0;
      for (let i = 0; i < pos.count; i += step) {
        tmpV.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
        if (Number.isFinite(tmpV.x) && Number.isFinite(tmpV.y) && Number.isFinite(tmpV.z)) {
          tmpBox.expandByPoint(tmpV);
          maxD = Math.max(maxD, tmpV.length());
        }
      }
      if (!isRing && isTransparent && coreMaxR > 0.5 && maxD > coreMaxR * 1.18) return;
      if (!tmpBox.isEmpty()) box.union(tmpBox);
    });
    if (!box.isEmpty() && Number.isFinite(box.min.x)) {
      return box;
    }
  }

  let usedSkinned = false;

  if (isModel) {
    root.traverse((obj) => {
      if (!obj.isSkinnedMesh || !obj.geometry?.attributes?.position) return;
      usedSkinned = true;
      obj.skeleton?.update?.();
      const pos = obj.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 1200));
      for (let i = 0; i < pos.count; i += step) {
        obj.getVertexPosition(i, tmpV);
        tmpV.applyMatrix4(obj.matrixWorld);
        if (Number.isFinite(tmpV.x) && Number.isFinite(tmpV.y) && Number.isFinite(tmpV.z)) {
          box.expandByPoint(tmpV);
        }
      }
    });
  }

  if (!usedSkinned || box.isEmpty()) {
    box.setFromObject(root);
  }
  if (box.isEmpty() || !Number.isFinite(box.min.x) || !Number.isFinite(box.max.x)) {
    box.set(new THREE.Vector3(-3, -3, -3), new THREE.Vector3(3, 3, 3));
  }
  return box;
}

function computeFrustumFitCamera(box, aspect, fovDeg, viewDirNorm, padding = 1.12, { spherical = false } = {}) {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const dir = viewDirNorm.clone().normalize();
  const vFov = THREE.MathUtils.degToRad(fovDeg);
  const tanV = Math.tan(vFov * 0.5);
  const tanH = tanV * Math.max(0.5, aspect);

  // 对单球/近似等轴天体直接使用解析外接球公式，避免立方体尖角 √3 虚增导致球体缩水
  const maxS = Math.max(size.x, size.y, size.z, 0.001);
  const minS = Math.max(Math.min(size.x, size.y, size.z), 0.001);
  if (spherical && maxS / minS < 1.32) {
    const r = maxS * 0.5;
    const sinHalf = Math.sin(vFov * 0.5);
    const reqDist = Math.max((r * padding) / sinHalf, (r * padding) / (tanH * 0.92));
    return {
      target: center,
      position: center.clone().addScaledVector(dir, reqDist),
      distance: reqDist,
    };
  }

  // 对带环星/椭球/非对称建筑按椭球内收角点投影，既不切环又饱满占屏
  const cornerScale = spherical ? 0.84 : 0.96;
  const half = size.clone().multiplyScalar(0.5 * cornerScale);
  const corners = [
    new THREE.Vector3(-half.x, -half.y, -half.z),
    new THREE.Vector3(-half.x, -half.y, half.z),
    new THREE.Vector3(-half.x, half.y, -half.z),
    new THREE.Vector3(-half.x, half.y, half.z),
    new THREE.Vector3(half.x, -half.y, -half.z),
    new THREE.Vector3(half.x, -half.y, half.z),
    new THREE.Vector3(half.x, half.y, -half.z),
    new THREE.Vector3(half.x, half.y, half.z),
  ];

  const upRef = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(upRef, dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();

  let reqDist = 3.8;
  for (const rel of corners) {
    const x = Math.abs(rel.dot(right));
    const y = Math.abs(rel.dot(up));
    const z = rel.dot(dir);
    const dY = (y * padding) / tanV + z;
    const dX = (x * padding) / tanH + z;
    reqDist = Math.max(reqDist, dY, dX);
  }
  return {
    target: center,
    position: center.clone().addScaledVector(dir, reqDist),
    distance: reqDist,
  };
}

function detectGlobeModes(root, rawGlobe) {
  let found = null;
  root.traverse((obj) => {
    if (found) return;
    const ud = obj.userData || {};
    if (ud.galleryModes?.options?.length) {
      found = ud.galleryModes;
    } else if (ud.umbraRing?.setMode) {
      found = {
        label: '环影仰角',
        options: [
          { id: 'natural', label: '自然光影' },
          { id: 'north', label: '北半球夏至' },
          { id: 'equinox', label: '分点平射' },
          { id: 'south', label: '南半球夏至' },
        ],
        current: 'natural',
        set(id) {
          if (id === 'natural') ud.umbraRing.reset();
          else ud.umbraRing.setMode(id);
          this.current = id;
        },
      };
    } else if (ud.outerAzure?.setBand) {
      found = {
        label: '甲烷波段',
        options: [
          { id: 'visible', label: '可见光云羽' },
          { id: 'methane', label: '甲烷强吸收' },
        ],
        current: 'visible',
        set(id) {
          ud.outerAzure.setBand(id);
          this.current = id;
        },
      };
    } else if (ud.ironBasin?.setMode) {
      found = {
        label: '地貌对照',
        options: [
          { id: 'natural', label: '自然光照' },
          { id: 'ray', label: '低掠自阴影' },
          { id: 'flat', label: '纯反照率' },
        ],
        current: 'natural',
        set(id) {
          ud.ironBasin.setMode(id);
          this.current = id;
        },
      };
    } else if (ud.redSand?.setMode) {
      found = {
        label: '地貌对照',
        options: [
          { id: 'natural', label: '自然光照' },
          { id: 'relief', label: '浮雕阴影' },
          { id: 'albedo', label: '纯反照率' },
        ],
        current: 'natural',
        set(id) {
          ud.redSand.setMode(id);
          this.current = id;
        },
      };
    } else if (ud.riftLake?.set) {
      found = {
        label: '热红外对照',
        options: [
          { id: 'visible', label: '可见光熔岩' },
          { id: 'rock', label: '纯岩壳地形' },
          { id: 'fine', label: '高分热红外' },
          { id: 'coarse', label: '粗采热红外' },
        ],
        current: 'visible',
        set(id) {
          ud.riftLake.set(id);
          this.current = id;
        },
      };
    } else if (ud.cryoVeil?.setMode) {
      found = {
        label: '冰幕喷流',
        options: [
          { id: 'all', label: '完整冰幕+喷流' },
          { id: 'curtain', label: '仅褶皱冰幕' },
          { id: 'none', label: '纯冰壳地貌' },
        ],
        current: 'all',
        set(id) {
          ud.cryoVeil.setMode(id);
          this.current = id;
        },
      };
    } else if (ud.cassiniAsh?.setMode) {
      found = {
        label: '地形对照',
        options: [
          { id: 'natural', label: '真实凹凸' },
          { id: 'grazing', label: '斜光浮雕' },
          { id: 'smooth', label: '平滑对照' },
        ],
        current: 'natural',
        set(id) {
          ud.cassiniAsh.setMode(id);
          this.current = id;
        },
      };
    } else if (ud.mesaLights?.set) {
      found = {
        label: '双星彩影',
        options: [
          { id: 'both', label: '红蓝双星合光' },
          { id: 'warm', label: '仅红巨星照明' },
          { id: 'cool', label: '仅蓝巨星照明' },
          { id: 'clay', label: '中性灰岩对照' },
        ],
        current: 'both',
        set(id) {
          ud.mesaLights.set(id);
          this.current = id;
        },
      };
    } else if (ud.ashIsland?.setTime) {
      found = {
        label: '熔岩推进',
        options: [
          { id: '0.28', label: '早期前沿' },
          { id: '0.58', label: '中段包抄' },
          { id: '0.92', label: '东岸会合' },
        ],
        current: '0.58',
        set(id) {
          ud.ashIsland.setTime(Number(id));
          this.current = id;
        },
      };
    } else if (ud.dysonComet?.setMode) {
      found = {
        label: '双曝光模式',
        options: [
          { id: 'composite', label: '复合双曝光' },
          { id: 'short', label: '短曝彗核洼地' },
          { id: 'long', label: '长曝尘流羽幕' },
        ],
        current: 'composite',
        set(id) {
          ud.dysonComet.setMode(id);
          this.current = id;
        },
      };
    } else if (ud.pilgrimComet?.setLayer) {
      found = {
        label: '双尾分层',
        options: [
          { id: 'both', label: '完整双尾' },
          { id: 'dust', label: '宽弯尘埃尾' },
          { id: 'ion', label: '冰蓝离子尾' },
          { id: 'nucleus', label: '仅彗核主体' },
        ],
        current: 'both',
        set(id) {
          ud.pilgrimComet.setLayer(id);
          this.current = id;
        },
      };
    } else if (ud.olympus?.set) {
      found = {
        label: '风带示踪',
        options: [
          { id: 'off', label: '自然多涡旋云' },
          { id: 'on', label: '叠加急流示踪' },
        ],
        current: 'off',
        set(id) {
          ud.olympus.set({ guides: id === 'on' });
          this.current = id;
        },
      };
    } else if (ud.cloudRelief?.setMode) {
      found = {
        label: '云影高度',
        options: [
          { id: 'natural', label: '自然轨道光' },
          { id: 'low', label: '低云投影' },
          { id: 'high', label: '高云投影' },
          { id: 'noshadow', label: '关闭云影对照' },
        ],
        current: 'natural',
        set(id) {
          if (id === 'natural') ud.cloudRelief.natural();
          else if (id === 'noshadow') ud.cloudRelief.setMode('high', false);
          else ud.cloudRelief.setMode(id, true);
          this.current = id;
        },
      };
    } else if (ud.hephaistosLava?.setLayer) {
      found = {
        label: '熔岩分层',
        options: [
          { id: 'natural', label: '自然合成' },
          { id: 'vents', label: '强热裂口' },
          { id: 'basalt', label: '纯玄武岩壳' },
          { id: 'thermal', label: '夜面热辐射' },
        ],
        current: 'natural',
        set(id) {
          ud.hephaistosLava.setLayer(id);
          this.current = id;
        },
      };
    }
  });
  if (!found && typeof rawGlobe?.setBand === 'function') {
    found = {
      label: '观测波段',
      options: [
        { id: '0', label: '波段 1' },
        { id: '1', label: '波段 2' },
        { id: '2', label: '波段 3' },
      ],
      current: '0',
      set(id) {
        rawGlobe.setBand(Number(id));
        this.current = id;
      },
    };
  }
  return found;
}

function renderStageModes(modeSpec) {
  if (!dom.stageModeGroup) return;
  if (!modeSpec || !modeSpec.options?.length) {
    dom.stageModeGroup.hidden = true;
    dom.stageModeGroup.onclick = null;
    dom.stageModeGroup.innerHTML = '';
    return;
  }
  dom.stageModeGroup.hidden = false;
  dom.stageModeGroup.innerHTML = modeSpec.options
    .map(
      (opt) =>
        `<button type="button" class="chip ${opt.id === modeSpec.current ? 'is-active' : ''}" aria-pressed="${opt.id === modeSpec.current}" data-obs-mode="${escapeHtml(opt.id)}">${escapeHtml(opt.label)}</button>`,
    )
    .join('');
  dom.stageModeGroup.onclick = (e) => {
    const btn = e.target.closest('[data-obs-mode]');
    if (!btn) return;
    const id = btn.dataset.obsMode;
    try { modeSpec.set(id); } catch {}
    dom.stageModeGroup.querySelectorAll('[data-obs-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.obsMode === id);
      b.setAttribute('aria-pressed', String(b.dataset.obsMode === id));
    });
  };
}

let cachedRayleighFactory = null;
async function maybeAttachAtmosphereShell(globe, obs, sunDir) {
  if (!obs || obs.showcase) return;
  const pType = obs.planetType;
  const eligible = ['gas', 'iceGiant', 'ocean', 'eyeball', 'terrestrial', 'toxic', 'desert'].includes(pType);
  if (!eligible) return;

  // 若球体自身已自带外层大气壳或 BackSide 晕壳则不重复叠加
  let alreadyHasAtmo = false;
  globe.traverse((obj) => {
    if (obj.userData?.isAtmosphereLayer) alreadyHasAtmo = true;
    if (obj.isMesh && obj.material?.transparent && /atmo|limb|haze|halo|dust-limb/i.test(obj.name || '')) {
      alreadyHasAtmo = true;
    }
  });
  if (alreadyHasAtmo) return;

  // 使用物理外缘指数羽化 BackSide 瑞利大气（彻底消除硬塑料圆框）
  const colorMap = {
    gas: obs.color ? `#${Number(obs.color).toString(16).padStart(6, '0')}` : '#9bc5ff',
    iceGiant: '#68c8ff',
    ocean: '#50b8ff',
    eyeball: '#ff9662',
    terrestrial: '#62b8ff',
    toxic: '#d8b44c',
    desert: '#e4965c',
  };
  const intensityMap = { gas: 0.30, iceGiant: 0.38, ocean: 0.48, eyeball: 0.40, terrestrial: 0.44, toxic: 0.28, desert: 0.22 };
  let bodyRadius = 2.8;
  const primaryMesh = globe.userData?.planetBody || (globe.isMesh ? globe : null);
  if (primaryMesh?.geometry) {
    primaryMesh.geometry.computeBoundingSphere?.();
    const r = primaryMesh.geometry.boundingSphere?.radius;
    if (Number.isFinite(r) && r > 0.2) bodyRadius = r * Math.max(primaryMesh.scale.x, primaryMesh.scale.z);
  }
  const atmo = createFeatheredAtmosphereMesh(THREE, bodyRadius, {
    color: colorMap[pType] || '#68b8ff',
    intensity: intensityMap[pType] ?? 0.34,
    thicknessRatio: 1.052,
    name: 'gallery-rayleigh-atmosphere',
  });
  atmo.visible = state.showAtmo;
  if (atmo.material?.uniforms?.uSunWorldPos) {
    atmo.material.uniforms.uSunWorldPos.value.copy(sunDir).multiplyScalar(120);
  }
  globe.add(atmo);
}

function applyAtmoVisibility() {
  if (!viewer) return;
  for (const layer of viewer.atmoLayers ?? []) {
    layer.visible = state.showAtmo;
  }
}

function setObserverSun(sunDir, name, view) {
  const custom = view?.sun?.[name];
  if (custom) sunDir.fromArray(custom).normalize();
  else if (name === 'museum') sunDir.set(-0.56, 0.42, 0.71).normalize();
  else if (name === 'solar') sunDir.set(0.76, 0.34, 0.55).normalize();
  else sunDir.set(-0.84, 0.24, -0.49).normalize();
}

function observerFov(view, aspect) {
  const half = THREE.MathUtils.degToRad(view.fov * .5);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / Math.min(1, aspect)));
}

// The interactive globe and its catalogue capture must use the same projection.
function fitObserver(v, globe, obs) {
  const view = globe.userData.galleryView;
  const isComet = obs?.planetType === 'comet' || /comet/i.test(obs?.id);
  const box = computeAccurateBox(globe, { isComet, isObserver: true });
  const dir = new THREE.Vector3(...(view?.direction ?? (isComet ? [0.68, 0.36, 0.64] : [0.56, 0.28, 0.78])));
  if (view) {
    v.previousFov = v.camera.fov;
    v.camera.fov = observerFov(view, v.camera.aspect);
    v.camera.updateProjectionMatrix();
  }
  // The telescope lens above already fits the short side, including in portrait.
  const fit = view
    ? { target: box.getCenter(new THREE.Vector3()), position: dir.normalize().multiplyScalar(
        globe.userData.fitRadius * view.padding / Math.sin(THREE.MathUtils.degToRad(view.fov * .5))
      ) }
    : computeFrustumFitCamera(box, v.camera.aspect, v.camera.fov, dir, isComet ? 1.32 : 1.15, { spherical: !isComet });
  return { box, fit };
}

function restoreProjection(v) {
  if (v.previousFov == null) return;
  v.camera.fov = v.previousFov;
  v.previousFov = null;
  v.camera.updateProjectionMatrix();
}

function applyLightPreset(name) {
  if (!viewer?.observerView) state.lightPreset = name;
  document.querySelectorAll('[data-light]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.light === name);
  });
  if (!viewer) return;
  const isObs = state.stageMode === 'observer';
  if (name === 'museum') {
    viewer.renderer.toneMappingExposure = isObs ? 1.30 : 1.12;
    viewer.hemi.color.setHex(0xdce8ff);
    viewer.hemi.intensity = 0.9;
    viewer.key.color.setHex(0xfff1d6);
    viewer.key.intensity = 2.2;
    viewer.key.position.set(6, 9, 7);
    viewer.rim.color.setHex(0x78b2ff);
    viewer.rim.intensity = 1.2;
  } else if (name === 'solar') {
    viewer.renderer.toneMappingExposure = isObs ? 1.42 : 1.22;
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
  if (viewer.observerView?.exposure != null) {
    viewer.renderer.toneMappingExposure = viewer.observerView.exposure;
  }
  const sunDir = viewer.currentSunDir;
  setObserverSun(sunDir, name, viewer.observerView);
  for (const u of viewer.lightUniforms ?? []) {
    u.value.copy(sunDir);
  }
  for (const u of viewer.sunPosUniforms ?? []) {
    u.value.copy(sunDir).multiplyScalar(120);
  }
  if (viewer.globeUpdate && state.stageMode === 'observer') {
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
  v.renderOnDemand = false;
  v.checkAtlasAfterRender = null;
  delete dom.stageOverlay.dataset.galileanView;
  if (dom.ctrlWallpaper) dom.ctrlWallpaper.disabled = false;
  delete dom.stageOverlay.dataset.mercuryTerrain;
  if (v.resizeOrbit) {
    v.resizeOrbit = null;
    v.controls.minDistance = 0;
    v.controls.maxDistance = Infinity;
    v.controls.enablePan = true;
  }
  v.removeSiteControls?.();
  v.removeSiteControls = null;
  restoreProjection(v);
  if (v.observerView) {
    v.observerView = null;
    v.starfield.scale.setScalar(1);
    v.starfield.position.set(0, 0, 0);
    v.controls.autoRotate = state.autoRotate;
    dom.ctrlAutoRotate.classList.toggle('is-active', state.autoRotate);
    if (v.scene.background === v.observerBackground) v.scene.background = null;
    v.observerBackground = null;
  }
  if (v.mixer) {
    v.mixer.stopAllAction();
    v.mixer = null;
  }
  if (typeof v.globeDispose === 'function') {
    try { v.globeDispose(); } catch {}
    v.globeDispose = null;
  }
  v.globeUpdate = null;
  v.lightUniforms = [];
  v.sunPosUniforms = [];
  v.weatherUniforms = [];
  v.atmoLayers = [];
  renderStageModes(null);
  if (dom.ctrlAtmo) dom.ctrlAtmo.hidden = true;
  if (dom.ctrlStars) dom.ctrlStars.hidden = true;
  while (v.holder.children.length) {
    const child = v.holder.children.pop();
    disposeResource(child);
  }
}

// Disable damping for one update before replacing the pose. OrbitControls
// otherwise keeps applying the previous exhibit's angular momentum.
function clearOrbitDrift(controls) {
  const { autoRotate, enableDamping } = controls;
  controls.autoRotate = false;
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = enableDamping;
  controls.autoRotate = autoRotate;
}

// Keep the orbit centred during a two-finger dolly. The frame may include
// rings, so the nearest safe distance must come from the body itself.
function installGlobeOrbit(v, globe, box, fit) {
  const radius = globe.userData.galleryOrbitRadius;
  if (!(radius > 0)) return;
  const { controls, camera, defaultCamPos, defaultTarget } = v;
  controls.enablePan = false;
  controls.minDistance = radius * 1.05;
  // Telescope-fit views supply explicit position and target instead of the
  // generic fit.distance field. Derive the same distance before clamping.
  const fitDistance = fit.distance ?? fit.position.distanceTo(fit.target);
  controls.maxDistance = fitDistance * 3;
  const direction = fit.position.clone().sub(fit.target).normalize();
  v.resizeOrbit = () => {
    const view = globe.userData.galleryView;
    if (view) {
      camera.fov = observerFov(view, camera.aspect);
      camera.updateProjectionMatrix();
      const distance = globe.userData.fitRadius * view.padding
        / Math.sin(THREE.MathUtils.degToRad(view.fov * .5));
      const nextPosition = direction.clone().multiplyScalar(distance).add(defaultTarget);
      const scale = nextPosition.distanceTo(defaultTarget) / defaultCamPos.distanceTo(defaultTarget);
      camera.position.sub(controls.target).multiplyScalar(scale).add(controls.target);
      defaultCamPos.copy(nextPosition);
      controls.maxDistance = distance * 3;
      controls.update();
      return;
    }
    const next = computeFrustumFitCamera(box, camera.aspect, camera.fov, direction, 1.15, { spherical: true });
    const scale = next.distance / defaultCamPos.distanceTo(defaultTarget);
    camera.position.sub(controls.target).multiplyScalar(scale).add(controls.target);
    defaultCamPos.copy(next.position);
    controls.maxDistance = next.distance * 3;
    controls.update();
  };
}

function installSiteControls(v, globe) {
  const view = v.observerView;
  if (!view?.sites?.length) return;
  const select = document.createElement('select');
  select.className = 'chip';
  select.style.colorScheme = 'dark';
  select.setAttribute('aria-label', '跳转地标');
  select.add(new Option('跳转地标 ▾', ''));
  view.sites.forEach((label, i) => select.add(new Option(label, String(i))));
  select.onchange = () => {
    if (select.value === '') return;
    resetCamera(Number(select.value));
    select.value = '';
    select.blur();
  };
  dom.stageModeGroup.prepend(select);
  const sample = document.createElement('span');
  dom.stageTelemetry.prepend(sample);
  const detail = document.createElement('span');
  sample.after(detail);
  detail.hidden = true;
  view.onDetailChange = state => {
    detail.dataset.marsLoading = String(state === 'loading');
    detail.textContent = { loading: '载入 Viking 分幅…', ready: 'Viking 分幅 · 程序微地形',
      fallback: '部分分幅不可用 · 沿用全球底图', procedural: '全球底图 · 程序微地形' }[state] ?? '';
    detail.hidden = !state;
  };
  const update = () => {
    const text = view.readout(v.camera);
    if (sample.textContent !== text) sample.textContent = text;
  };
  const { minDistance } = v.controls;
  v.controls.minDistance = globe.userData.fitRadius * 1.05;
  v.controls.addEventListener('change', update);
  v.refreshSample = update;
  view.refresh = update;
  update();
  v.removeSiteControls = () => {
    v.controls.removeEventListener('change', update);
    v.controls.minDistance = minDistance;
    v.refreshSample = null;
    view.onDetailChange = view.refresh = null;
    detail.remove();
    v.camera.zoom = 1;
    v.camera.updateProjectionMatrix();
    sample.remove();
    select.remove();
  };
}

function resetCamera(site = 0) {
  if (!viewer) return;
  clearOrbitDrift(viewer.controls);
  if (viewer.observerView?.focus) {
    viewer.controls.autoRotate = false;
    dom.ctrlAutoRotate.classList.remove('is-active');
    viewer.observerView.focus(site);
    viewer.camera.zoom = viewer.observerView.zoomForAspect(viewer.camera.aspect);
    viewer.camera.updateProjectionMatrix();
  }
  viewer.camera.position.copy(viewer.defaultCamPos);
  viewer.controls.target.copy(viewer.defaultTarget);
  viewer.controls.update();
  viewer.refreshSample?.();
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
  stageHud.wake();
  dom.stageTitle.textContent = model.title;
  dom.stageTag.textContent = `${model.tag} · ${wrapped + 1} / ${list.length}`;
  dom.stageDesc.textContent = model.desc;
  dom.stageTelemetry.innerHTML = `<span>${formatBytes(model.sizeBytes)}</span><span>${escapeHtml(model.source)}</span>`;
  dom.stageLoading.hidden = false;
  dom.stageLoadingText.textContent = `正在载入 ${model.title} (${formatBytes(model.sizeBytes)})…`;
  dom.ctrlAnim.hidden = true;
  applyStageDestinations(model.destinations);
  history.replaceState(null, '', `#model=${encodeURIComponent(model.id)}`);

  const v = ensureViewer();
  v.resize();
  v.starfield.visible = false;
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

      const box = computeAccurateBox(root, { isModel: true });
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 6 / maxDim;
      root.scale.setScalar(scale);
      root.position.sub(center.multiplyScalar(scale));
      v.holder.add(root);

      const fittedBox = computeAccurateBox(root, { isModel: true });
      const fittedSize = new THREE.Vector3();
      fittedBox.getSize(fittedSize);
      v.grid.position.y = fittedBox.min.y;

      const viewDir = model.category === 'character'
        ? new THREE.Vector3(0.32, 0.14, 0.94)
        : new THREE.Vector3(0.76, 0.44, 0.86);
      const fit = computeFrustumFitCamera(fittedBox, v.camera.aspect, v.camera.fov, viewDir, 1.32);
      v.defaultTarget.copy(fit.target);
      v.defaultCamPos.copy(fit.position);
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

function showObserverDetails(obs, wrapped, count) {
  dom.stageTitle.textContent = obs.title;
  dom.stageTag.textContent = `${obs.system}${obs.scienceLabel ? ` · ${obs.scienceLabel}` : ''} · 天体真身 ${wrapped + 1} / ${count}`;
  const baseDesc = obs.desc || `独立按需挂载 src/celestial-observers/${obs.id}/ 原生着色器球体，支持实时光照方向切换与气象流动。`;
  dom.stageDesc.innerHTML = `<span class="stage-instruction">${escapeHtml(baseDesc)}</span>${obs.scienceNote ? `<span class="stage-science-note">${renderSciencePill(obs)}<span>${escapeHtml(obs.scienceNote)}</span></span>` : ''}`;
  dom.stageTelemetry.innerHTML = `${renderSciencePill(obs)}<span>ID ${escapeHtml(obs.id)}</span><span>模块 ${obs.fileCount}</span>`;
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
  stageHud.wake();
  const mercury = obs.id === 'sol-mercury';
  const loadingTitle = mercury ? '水星 · Mercury' : obs.title;
  showObserverDetails(mercury ? {
    ...obs, title: loadingTitle, scienceLabel: '', scienceNote: '', desc: '正在载入信使号全球地形与卡洛里斯盆地数据…',
  } : obs, wrapped, list.length);
  dom.stageLoading.hidden = false;
  dom.stageLoadingText.textContent = `正在载入天体 ${loadingTitle}…`;
  dom.ctrlAnim.hidden = true;
  applyStageDestinations(obs.destinations);
  history.replaceState(null, '', `#observer=${encodeURIComponent(obs.id)}`);

  const v = ensureViewer();
  v.resize();
  v.starfield.visible = state.showStars;
  const token = ++v.loadToken;
  clearHolder(v);
  if (dom.ctrlWallpaper) dom.ctrlWallpaper.disabled = true;
  if (mercury) {
    dom.stageOverlay.dataset.mercuryTerrain = 'pending';
  }

  try {
    const loadFactory = ORBIT_GLOBE_LOADERS[obs.id];
    if (!loadFactory) throw new Error(`No globe loader for ${obs.id}`);
    const factory = await loadFactory();
    if (token !== v.loadToken) return;
    const rawGlobe = await factory(THREE, 2.8, v.renderer.capabilities);
    if (token !== v.loadToken) {
      rawGlobe?.dispose?.();
      disposeResource(rawGlobe?.group ?? rawGlobe);
      return;
    }
    const globe = rawGlobe?.isObject3D ? rawGlobe : rawGlobe?.group ?? rawGlobe;
    v.holder.add(globe);
    v.globeUpdate = typeof rawGlobe?.update === 'function' ? rawGlobe.update.bind(rawGlobe) : null;
    v.globeDispose = typeof rawGlobe?.dispose === 'function' ? rawGlobe.dispose.bind(rawGlobe) : null;

    await maybeAttachAtmosphereShell(globe, obs, v.currentSunDir);
    if (token !== v.loadToken) return;

    const { lightUniforms, sunPosUniforms, weatherUniforms, atmoLayers } = collectGlobeUniforms(globe);
    v.lightUniforms = lightUniforms;
    v.sunPosUniforms = sunPosUniforms;
    v.weatherUniforms = weatherUniforms;
    v.atmoLayers = atmoLayers;
    applyAtmoVisibility();
    if (dom.ctrlAtmo && atmoLayers.length > 0) {
      dom.ctrlAtmo.hidden = false;
      dom.ctrlAtmo.classList.toggle('is-active', state.showAtmo);
    }

    const galleryAtlas = globe.userData.galleryAtlas;
    const galilean = globe.userData.galleryView?.galilean;
    const modeSpec = detectGlobeModes(globe, rawGlobe);
    if (!galilean) renderStageModes(modeSpec);

    if (weatherUniforms.length > 0 || v.globeUpdate) {
      state.animPaused = false;
      dom.ctrlAnim.hidden = false;
      dom.ctrlAnim.textContent = '暂停气候';
      dom.ctrlAnim.classList.add('is-active');
    }

    // 等异步地形/反照率贴图完全解码就绪后再隐藏加载遮罩
    if (!mercury && !isGlobeAsyncReady(globe)) {
      dom.stageLoadingText.textContent = galleryAtlas
        ? `正在生成 ${obs.title} 的地貌…`
        : `正在解码 ${obs.title} 高清地形贴图…`;
      await waitForGlobeReady(v, globe, 4500);
      if (token !== v.loadToken) return;
    }

    const { box, fit } = fitObserver(v, globe, obs);
    v.observerView = globe.userData.galleryView ?? null;
    if (v.observerView) {
      v.controls.autoRotate = false;
      dom.ctrlAutoRotate.classList.remove('is-active');
      v.starfield.visible = false;
      v.observerBackground = new THREE.Color(0x000000);
      v.scene.background = v.observerBackground;
    }
    if (dom.ctrlStars) {
      dom.ctrlStars.hidden = false;
      dom.ctrlStars.classList.toggle('is-active', v.starfield.visible);
    }
    v.grid.position.y = box.min.y - 0.6;
    v.defaultTarget.copy(fit.target);
    v.defaultCamPos.copy(fit.position);
    installGlobeOrbit(v, globe, box, fit);
    resetCamera();
    applyWireframe(state.wireframe);
    applyLightPreset(v.observerView ? 'museum' : state.lightPreset);

    // Upload is driven by the visible mesh, so fit Mercury before waiting.
    let displayed = obs;
    if (galilean) {
      const context = v.renderer.getContext();
      if (context.isContextLost()) throw new Error('图形设备连接已中断');
      // The texture can arrive after the initial wait on slow devices.
      // Enable the controls only after the current mesh has drawn it.
      const finishView = () => {
        if (context.isContextLost() || (galleryAtlas && !galleryAtlas.ready())) return;
        v.checkAtlasAfterRender = null;
        v.renderOnDemand = !v.globeUpdate && !weatherUniforms.length;
        dom.stageOverlay.dataset.galileanView = 'ready';
        stageHud.wake();
        showObserverDetails(obs, wrapped, list.length);
        dom.stageTelemetry.replaceChildren();
        renderStageModes(modeSpec);
        installSiteControls(v, globe);
        if (dom.ctrlWallpaper) dom.ctrlWallpaper.disabled = false;
      };
      v.composer.render();
      if (context.isContextLost()) throw new Error('图形设备连接已中断');
      if (!galleryAtlas || galleryAtlas.ready()) {
        finishView();
      } else {
        dom.stageOverlay.dataset.galileanView = 'preview';
        showObserverDetails({
          ...obs, title: `${obs.title}（程序预览）`,
          desc: '地貌载入完成后将自动开放地标和光照对照。长时间停留在预览时，请关闭后重新打开。',
        }, wrapped, list.length);
        v.checkAtlasAfterRender = finishView;
      }
      dom.stageLoading.hidden = true;
      return;
    }
    if (mercury) {
      const terrain = globe.userData.mercuryTerrain;
      if (!terrain) throw new Error('无法确认水星地形来源');
      dom.stageLoadingText.textContent = '正在载入信使号测绘地形…';
      await waitForGlobeReady(v, globe);
      if (token !== v.loadToken) return;
      v.composer.render();
      if (v.renderer.getContext().isContextLost()) throw new Error('图形设备连接已中断');
      dom.stageOverlay.dataset.mercuryTerrain = terrain.state;
      displayed = terrain.state === 'measured' ? {
        ...obs, desc: '信使号测绘地形已载入。放大观察卡洛里斯盆地的山脊与撞击坑。',
        scienceNote: '地形来自信使号高程与灰度影像，表面色调和日照由程序模拟。',
      } : {
        ...obs, title: '水星 · Mercury（程序地貌）', scienceTier: 'inferred', scienceLabel: '程序模拟',
        desc: '未能载入信使号测绘数据，当前显示程序模拟地貌。可继续观赏，或刷新页面重试。', scienceNote: '',
      };
      showObserverDetails(displayed, wrapped, list.length);
      if (dom.ctrlWallpaper) dom.ctrlWallpaper.disabled = false;
    }

    let verts = 0;
    let tris = 0;
    globe.traverse((obj) => {
      if (!obj.isMesh) return;
      const p = obj.geometry?.attributes?.position?.count ?? 0;
      verts += p;
      tris += obj.geometry?.index ? obj.geometry.index.count / 3 : p / 3;
    });
    const specClass = globe.userData?.starSpectralClass || globe.userData?.gasGiantPhysics?.starSpectralClass || null;
    dom.stageTelemetry.innerHTML = [
      renderSciencePill(displayed),
      `<span>ID ${escapeHtml(obs.id)}</span>`,
      `<span>星系 ${escapeHtml(obs.system)}</span>`,
      specClass ? `<span>主星光谱 ${escapeHtml(specClass)} 型</span>` : '',
      tris ? `<span>三角面 ${Math.round(tris).toLocaleString()}</span>` : '',
      atmoLayers.length ? `<span>网页同源大气 · 已装配</span>` : '',
      modeSpec ? `<span>${escapeHtml(modeSpec.label)} · ${modeSpec.options.length} 档</span>` : '',
      weatherUniforms.length ? `<span>动态气候 · 已启用</span>` : '',
    ].filter(Boolean).join('');
    installSiteControls(v, globe);
    if (dom.ctrlWallpaper) dom.ctrlWallpaper.disabled = false;
    dom.stageLoading.hidden = true;
  } catch (err) {
    if (token !== v.loadToken) return;
    if (mercury) {
      delete dom.stageOverlay.dataset.mercuryTerrain;
      if (dom.ctrlWallpaper) dom.ctrlWallpaper.disabled = false;
      showObserverDetails({
        ...obs,
        title: '水星 · Mercury（加载失败）',
        scienceTier: 'inferred',
        scienceLabel: '数据不可用',
        desc: '信使号测绘数据未能载入，当前无法确认水星表面显示状态。可关闭后重试。',
        scienceNote: err?.message ?? '未知错误',
      }, wrapped, list.length);
    }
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
  stageHud.wake();
  dom.stageTitle.textContent = meta.title;
  dom.stageTag.textContent = `${meta.tag} · ${wrapped + 1} / ${list.length}`;
  dom.stageDesc.textContent = meta.desc;
  dom.stageTelemetry.innerHTML = `<span>${escapeHtml(meta.source)}</span><span>正在生成…</span>`;
  dom.stageLoading.hidden = false;
  dom.stageLoadingText.textContent = `正在实时构造 ${meta.title}…`;
  dom.ctrlAnim.hidden = true;
  applyStageDestinations(meta.destinations);
  history.replaceState(null, '', `#artifact=${encodeURIComponent(meta.id)}`);

  const v = ensureViewer();
  v.resize();
  v.scene.background = new THREE.Color(0x060a12);
  v.starfield.visible = state.showStars;
  if (dom.ctrlStars) {
    dom.ctrlStars.hidden = false;
    dom.ctrlStars.classList.toggle('is-active', state.showStars);
  }
  const token = ++v.loadToken;
  clearHolder(v);

  try {
    const built = await def.load(THREE);
    if (token !== v.loadToken) return;
    const obj = built.object;
    const box = computeAccurateBox(obj);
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

    const modeSpec = detectGlobeModes(obj, built);
    renderStageModes(modeSpec);

    const fittedBox = computeAccurateBox(obj);
    v.grid.position.y = fittedBox.min.y;
    const fit = computeFrustumFitCamera(
      fittedBox,
      v.camera.aspect,
      v.camera.fov,
      new THREE.Vector3(0.76, 0.40, 0.86),
      def.camScale || 1.30,
    );
    v.defaultTarget.copy(fit.target);
    v.defaultCamPos.copy(fit.position);
    resetCamera();
    applyWireframe(state.wireframe);
    v.renderer.toneMappingExposure = 1.26;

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
      modeSpec ? `<span>${escapeHtml(modeSpec.label)} · ${modeSpec.options.length} 档</span>` : '',
      `<span>实时程序生成 · Bloom</span>`,
    ].filter(Boolean).join('');
    dom.stageLoading.hidden = true;
  } catch (err) {
    if (token !== v.loadToken) return;
    dom.stageLoadingText.textContent = `造物构建失败：${err?.message ?? '未知错误'}`;
  }
}

function closeStage() {
  dom.stageOverlay.hidden = true;
  dom.stageOverlay.classList.remove('hud-hidden');
  stageHud.close();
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
    const scopeBtn = e.target.closest('[data-obs-scope]');
    if (scopeBtn) {
      state.observerScope = scopeBtn.dataset.obsScope;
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
    if (e.target.closest('[data-stop-card]')) return;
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

  dom.grid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('a')) return;
    const card = e.target.closest('article.card');
    if (!card) return;
    e.preventDefault();
    card.click();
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
    const enabled = !(viewer?.controls.autoRotate ?? state.autoRotate);
    if (!viewer?.observerView) state.autoRotate = enabled;
    dom.ctrlAutoRotate.classList.toggle('is-active', enabled);
    if (viewer) viewer.controls.autoRotate = enabled;
  });

  dom.ctrlWireframe.addEventListener('click', () => applyWireframe(!state.wireframe));

  dom.ctrlGrid.addEventListener('click', () => {
    state.showGrid = !state.showGrid;
    dom.ctrlGrid.classList.toggle('is-active', state.showGrid);
    if (viewer) viewer.grid.visible = state.showGrid;
  });

  dom.ctrlAtmo?.addEventListener('click', () => {
    state.showAtmo = !state.showAtmo;
    dom.ctrlAtmo.classList.toggle('is-active', state.showAtmo);
    applyAtmoVisibility();
  });

  dom.ctrlStars?.addEventListener('click', () => {
    const enabled = !(viewer?.starfield.visible ?? state.showStars);
    if (!viewer?.observerView) state.showStars = enabled;
    dom.ctrlStars.classList.toggle('is-active', enabled);
    if (viewer?.starfield) viewer.starfield.visible = enabled;
  });

  dom.ctrlReset.addEventListener('click', () => resetCamera());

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
      const suffix = dom.stageOverlay.dataset.mercuryTerrain === 'fallback' ? '-procedural' : '';
      a.download = `atlas-drift-${state.stageItemId || 'wallpaper'}${suffix}.png`;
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
    if (e.target.matches('select') && e.key !== 'Escape') return;
    if (e.code === 'KeyU' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.matches('input,textarea,select')) {
      dom.stageOverlay.classList.toggle('hud-hidden');
    }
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

  function openFromHash() {
    if (!state.manifest) return;
    if (location.hash.startsWith('#model=')) {
      const id = decodeURIComponent(location.hash.slice('#model='.length));
      const models = state.manifest.models ?? [];
      state.filteredModels = models;
      const idx = models.findIndex((m) => m.id === id);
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
      const targetObs = (state.manifest.observers ?? []).find((o) => o.id === id);
      if (targetObs && !targetObs.curated && state.observerScope === 'curated') {
        state.observerScope = 'all-3d';
      }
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
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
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
  const prevStars = v.starfield.visible;
  const prevMode = state.stageMode;
  state.stageMode = 'artifact';
  v.controls.autoRotate = false;
  v.grid.visible = false;
  v.starfield.visible = true;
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
  v.renderer.toneMappingExposure = 1.26;

  const built = await def.load(THREE);
  const obj = built.object;
  const box = computeAccurateBox(obj);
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

  const fittedBox = computeAccurateBox(obj);
  const fit = computeFrustumFitCamera(
    fittedBox,
    width / height,
    v.camera.fov,
    new THREE.Vector3(0.74, 0.38, 0.86),
    def.camScale || 1.28,
  );
  v.controls.target.copy(fit.target);
  v.camera.position.copy(fit.position);
  v.controls.update();

  v.scene.background = new THREE.Color(0x050912);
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
  v.starfield.visible = prevStars;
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
  const prevStars = v.starfield.visible;
  const prevMode = state.stageMode;
  state.stageMode = 'model';
  v.controls.autoRotate = false;
  v.grid.visible = false;
  v.starfield.visible = false;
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
  const box = computeAccurateBox(root, { isModel: true });
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 6 / maxDim;
  root.scale.setScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
  v.holder.add(root);

  const fittedBox = computeAccurateBox(root, { isModel: true });
  const viewDir = model.category === 'character'
    ? new THREE.Vector3(0.32, 0.14, 0.94)
    : new THREE.Vector3(0.76, 0.44, 0.86);
  const fit = computeFrustumFitCamera(fittedBox, width / height, v.camera.fov, viewDir, 1.32);
  v.controls.target.copy(fit.target);
  v.camera.position.copy(fit.position);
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

  v.starfield.visible = prevStars;
  state.stageMode = prevMode;
  v.controls.autoRotate = prevAuto;
  v.grid.visible = prevGrid;
  v.resize();
  return dataUrl;
};

// Used by tools/capture-gallery-posters.mjs --only=observers (2x supersampled + Bloom + async wait + frustum fit)
window.__galleryCaptureObserver = async (observerId, width = 960, height = 600) => {
  const loadFactory = ORBIT_GLOBE_LOADERS[observerId];
  if (!loadFactory) throw new Error(`No globe loader for ${observerId}`);
  const obs = state.manifest?.observers?.find((o) => o.id === observerId) ?? null;

  const v = ensureViewer();
  const prevAuto = v.controls.autoRotate;
  const prevGrid = v.grid.visible;
  const prevStars = v.starfield.visible;
  const prevMode = state.stageMode;
  const prevBackground = v.scene.background;
  const prevExposure = v.renderer.toneMappingExposure;
  const token = ++v.loadToken;
  state.stageMode = 'observer';
  v.controls.autoRotate = false;
  v.grid.visible = false;
  v.starfield.visible = true;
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
  v.renderer.toneMappingExposure = 1.30;

  try {
    const factory = await loadFactory();
    if (token !== v.loadToken) throw new Error('Observer capture was superseded');
    const rawGlobe = await factory(THREE, 2.8, v.renderer.capabilities);
    if (token !== v.loadToken) {
      try { rawGlobe?.dispose?.(); } catch {}
      disposeResource(rawGlobe?.group ?? rawGlobe);
      throw new Error('Observer capture was superseded');
    }
    const globe = rawGlobe?.isObject3D ? rawGlobe : rawGlobe?.group ?? rawGlobe;
    v.renderer.toneMappingExposure = globe.userData.galleryView?.exposure ?? 1.30;
    v.holder.add(globe);
    v.globeDispose = typeof rawGlobe?.dispose === 'function' ? rawGlobe.dispose.bind(rawGlobe) : null;

    setObserverSun(v.currentSunDir, 'museum', globe.userData.galleryView);
    await maybeAttachAtmosphereShell(globe, obs, v.currentSunDir);
    if (token !== v.loadToken) throw new Error('Observer capture was superseded');
    const { lightUniforms, sunPosUniforms, weatherUniforms } = collectGlobeUniforms(globe);
    v.lightUniforms = lightUniforms;
    v.sunPosUniforms = sunPosUniforms;
    v.weatherUniforms = weatherUniforms;
    for (const u of lightUniforms) u.value.copy(v.currentSunDir);
    for (const u of sunPosUniforms) u.value.copy(v.currentSunDir).multiplyScalar(120);
    for (const u of weatherUniforms) u.value = 3.2;
    if (typeof rawGlobe?.update === 'function') {
      try { rawGlobe.update(3.2, v.currentSunDir); } catch {}
    }

    const { fit } = fitObserver(v, globe, obs);
    clearOrbitDrift(v.controls);
    v.controls.target.copy(fit.target);
    v.camera.position.copy(fit.position);
    v.controls.update();

    // Fit first so Mercury's visible mesh can stage its two PDS textures. The
    // wait helper advances uploads if a hidden capture page has no live RAF.
    if (!isGlobeAsyncReady(globe) || observerId === 'sol-mercury') {
      await waitForGlobeReady(v, globe, observerId === 'sol-mercury' ? 4500 : 4800);
    }
    if (token !== v.loadToken) throw new Error('Observer capture was superseded');
    if (observerId === 'sol-mercury') {
      const terrain = globe.userData.mercuryTerrain;
      if (terrain?.state !== 'measured') {
        throw new Error(`Mercury PDS terrain is ${terrain?.state ?? 'unavailable'}; preserving the previous poster`);
      }
    }

    // Render directly into deep space background + subtle Bloom
    if (globe.userData.galleryView) v.starfield.visible = false;
    v.scene.background = new THREE.Color(globe.userData.galleryView ? 0x000000 : 0x050912);
    v.composer.render();
    v.composer.render();
    if (observerId === 'sol-mercury'
        && (globe.userData.mercuryTerrain?.state !== 'measured' || v.renderer.getContext().isContextLost())) {
      throw new Error('Mercury PDS terrain was not present in the captured render; preserving the previous poster');
    }
    if (globe.userData.galleryAtlas
        && (!globe.userData.galleryAtlas.ready() || v.renderer.getContext().isContextLost())) {
      throw new Error(`${observerId} procedural atlas missing from rendered poster`);
    }

    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(v.renderer.domElement, 0, 0, width, height);

    return out.toDataURL('image/webp', 0.94);
  } finally {
    if (token === v.loadToken) {
      state.stageMode = prevMode;
      v.starfield.visible = prevStars;
      v.grid.visible = prevGrid;
      v.controls.autoRotate = prevAuto;
      try { clearHolder(v); } catch {}
      v.scene.background = prevBackground;
      v.renderer.toneMappingExposure = prevExposure;
      try { v.resize(); } catch {}
    }
  }
};
