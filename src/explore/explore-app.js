import * as THREE from 'three';
import { ExploreScene, STAR_SYSTEMS } from './explore-scene.js';

const canvas = document.getElementById('explore-canvas');
const starshipUrl = window.__ATLAS_STARSHIP_URL__ || './assets/combat/starship-explorer.glb';
const shuttleUrl = window.__ATLAS_LANDING_SHUTTLE_URL__ || './assets/combat/elysanthem-shuttle.glb';
const stationUrl = window.__ATLAS_STATION_URL__ || './assets/combat/atlas-station.glb';
const stargateUrl = window.__ATLAS_STARGATE_URL__ || './assets/combat/ancient-stargate.glb';
const frigateUrl = window.__ATLAS_FRIGATE_URL__ || './assets/combat/escort-frigate.glb';
const colonyFleetUrl = window.__ATLAS_COLONY_FLEET_URL__ || './assets/combat/colony-fleet.glb';
const outpostUrl = window.__ATLAS_OUTPOST_URL__ || './assets/combat/research-outpost.glb';
const colonyComplexUrl = window.__ATLAS_COLONY_COMPLEX_URL__ || './assets/combat/colony-complex.glb';
const portDockArmUrl = window.__ATLAS_PORT_DOCK_ARM_URL__ || './assets/combat/port-dock-arm.glb';
const portBearingHubUrl = window.__ATLAS_PORT_BEARING_HUB_URL__ || './assets/combat/port-bearing-hub.glb';
const elysanthemUrl = window.__ATLAS_ELYSANTHEM_URL__ || './assets/combat/elysanthem-habitat.glb';
const biosphereTerrain = window.__ATLAS_BIOSPHERE_TERRAIN__ || {
  color: './assets/combat/biosphere-terrain-color.webp',
  normal: './assets/combat/biosphere-terrain-normal.webp',
  rough: './assets/combat/biosphere-terrain-rough.webp',
};

const sysNameEl = document.getElementById('sys-name');
const sysSpecEl = document.getElementById('sys-spec');
const discoverEl = document.getElementById('discover-count');
const drawerEl = document.getElementById('starmap-drawer');
const listEl = document.getElementById('starmap-list');
const scanToastEl = document.getElementById('scan-toast');
const choicesEl = document.getElementById('encounter-choices');
const warpBannerEl = document.getElementById('warp-banner');
const warpTitleEl = document.getElementById('warp-title');
const warpSubEl = document.getElementById('warp-sub');
const shieldBtn = document.getElementById('btn-shield');
const audioBtn = document.getElementById('btn-audio');
const deepSpaceBtn = document.getElementById('btn-deepspace');
const camBtn = document.getElementById('btn-cam');
const qualityBtn = document.getElementById('btn-quality');
const exitScenicBtn = document.getElementById('btn-exit-scenic');
const toggleHudBtn = document.getElementById('btn-toggle-hud');
const showHudBtn = document.getElementById('btn-show-hud');
const topBarEl = document.querySelector('.bridge-topbar');
const controlsEl = document.querySelector('.bridge-controls');
const markersEl = document.getElementById('space-markers');
let hudHidden = false;
function setHudHidden(next) {
  hudHidden = Boolean(next);
  document.body.classList.toggle('hud-hidden', hudHidden);
  if (toggleHudBtn) toggleHudBtn.setAttribute('aria-pressed', String(hudHidden));
  if (showHudBtn) showHudBtn.hidden = !hudHidden;
}

const CAM_LABELS = {
  cruise: '机位·巡航 [C]',
  bridge: '机位·星核舱 [C]',
  flyby: '机位·掠影 [C]',
  system: '机位·星系 [C]',
  galaxy: '机位·河系 [C]',
  scenic: '机位·观星 [C]',
};

const input = {};
const flightKeys = {
  KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right',
  Space: 'up', KeyZ: 'down', ArrowLeft: 'yawLeft', ArrowRight: 'yawRight',
  ArrowUp: 'pitchUp', ArrowDown: 'pitchDown', KeyR: 'rollLeft', KeyY: 'rollRight', ShiftLeft: 'fine', KeyK: 'brake',
};
let scanHideTimer = null;

// Zero-byte Web Audio synthesizer for Bridge Ambience, Golden-Ratio Harmonics, Scan Pulse, Phaser & Hyperspace
const bridgeAudio = {
  ctx: null,
  enabled: false,
  ambienceNodes: null,
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled && !this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended' && this.enabled) this.ctx.resume();
    if (this.enabled) this.startAmbience();
    else this.stopAmbience();
    if (audioBtn) audioBtn.textContent = this.enabled ? '声音·开' : '声音·关';
  },
  startAmbience() {
    if (!this.enabled || !this.ctx || this.ambienceNodes) return;
    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.022, now + 1.8);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.connect(master).connect(this.ctx.destination);
    // Golden-ratio overtone series: 110 Hz, 178 Hz (110 * phi), 288 Hz (178 * phi)
    const freqs = [110, 178, 288];
    const oscs = freqs.map((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(idx === 0 ? 0.55 : (idx === 1 ? 0.30 : 0.16), now);
      osc.connect(g).connect(filter);
      osc.start(now);
      return osc;
    });
    this.ambienceNodes = { master, oscs };
  },
  stopAmbience() {
    if (!this.ambienceNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { master, oscs } = this.ambienceNodes;
    this.ambienceNodes = null;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch {} }); }, 560);
    } catch {}
  },
  portalCross() {
    if (!this.enabled || !this.ctx) return;
    // Crystalline azure-gold glass resonance chord on shield crossing
    [440, 712, 1152].forEach((f, i) => this.tone(f, 1.35 - i * 0.18, 'sine', 0.036 - i * 0.008));
  },
  tone(freq, dur, type = 'sine', gainVal = 0.08, sweepTo = null) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  scan() { this.tone(520, 0.45, 'sine', 0.07, 980); },
  phaser() { this.tone(860, 0.36, 'sawtooth', 0.06, 220); },
  kinetic() { this.tone(240, 0.28, 'triangle', 0.11, 72); },
  warp() { this.tone(110, 1.4, 'triangle', 0.12, 440); },
  shield() { this.tone(240, 0.25, 'sine', 0.06, 360); },
  orbitalBurn() {
    this.tone(72, 1.15, 'sawtooth', 0.055, 138);
    this.tone(144, 0.95, 'triangle', 0.045, 220);
  },
  slingshotWave() {
    this.tone(190, 1.25, 'sine', 0.065, 680);
    this.tone(310, 1.1, 'triangle', 0.04, 960);
  },
};

const bridgeReticleEl = document.getElementById('bridge-reticle');
const reticleWeaponEl = document.getElementById('reticle-weapon');
const reticleTargetEl = document.getElementById('reticle-target');
const reticleFlightEl = document.getElementById('reticle-flight');
const approachBtn = document.getElementById('btn-approach');
const repairBtn = document.getElementById('btn-repair');
const fireBtn = document.getElementById('btn-phaser');
const colonyBtn = document.getElementById('btn-colony');
const ringEntryBtn = document.getElementById('btn-ring-entry');
const ringDiveBtn = document.getElementById('btn-ring-dive');
const cinematicDiveHudEl = document.getElementById('cinematic-dive-hud');
let prevRingEntryInAir = false;
let colonyPanelOpen = false;
let colonyPanelEl = null;
let colonyPanelRenderedKey = '';

function syncColonyPanel(st) {
  const canShowGuide = st.cameraMode !== 'galaxy' && st.cameraMode !== 'scenic';
  if (colonyBtn) {
    colonyBtn.hidden = !canShowGuide;
    colonyBtn.classList.toggle('btn-colony-on', canShowGuide && colonyPanelOpen);
  }
  if (!canShowGuide || !colonyPanelOpen || typeof scene === 'undefined') {
    if (colonyPanelEl) colonyPanelEl.hidden = true;
    return;
  }
  if (!colonyPanelEl) {
    colonyPanelEl = document.createElement('aside');
    colonyPanelEl.className = 'colony-panel';
    colonyPanelEl.innerHTML = `<div class="colony-panel-head"><span id="colony-panel-title">全星系天体 · 探索导览</span></div><div class="colony-panel-list"></div>`;
    document.body.appendChild(colonyPanelEl);
  }
  const titleEl = colonyPanelEl.querySelector('#colony-panel-title');
  const listEl = colonyPanelEl.querySelector('.colony-panel-list');
  const inImperial = st.systemId === 'imperial-core';
  const catalog = scene.getExplorationCatalog?.() || [];
  const renderKey = `${st.systemId}:${catalog.length}:${inImperial ? (scene.colonyDistricts?.length || 0) : 0}`;

  if (titleEl) {
    const shortSys = (st.systemName || '').split('·')[0].trim() || '当前星系';
    titleEl.textContent = `${shortSys} · 天体环式探索视角`;
  }

  if (listEl && colonyPanelRenderedKey !== renderKey) {
    colonyPanelRenderedKey = renderKey;
    listEl.innerHTML = '';

    // 第一组：当前星系所有天体的「环式电影探索视角」
    const bodyHead = document.createElement('div');
    bodyHead.className = 'colony-panel-section';
    bodyHead.textContent = `星系天体奇观 (${catalog.length}) · 点击启动环式俯冲`;
    listEl.appendChild(bodyHead);

    for (const item of catalog) {
      const btn = document.createElement('button');
      btn.className = 'colony-item';
      btn.dataset.bodyId = item.id;
      btn.innerHTML = `<strong>${item.name}</strong><small>${item.kind}</small><span class="colony-tag">✦ ${item.phenomenonTag}</span>`;
      btn.addEventListener('click', () => {
        const res = scene.startBodyShowcase(item.id);
        if (res && scanToastEl) {
          bridgeAudio.scan();
          document.getElementById('scan-kind').textContent = `环式探索视角 · ${res.phenomenonTag || item.kind}`;
          document.getElementById('scan-title').textContent = res.name;
          document.getElementById('scan-dist').textContent = '电影巡礼中';
          document.getElementById('scan-desc').textContent = `${res.subtitle ? `${res.subtitle} — ` : ''}${res.desc || ''}`;
          if (choicesEl) choicesEl.hidden = true;
          scanToastEl.hidden = false;
          clearTimeout(scanHideTimer);
          scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 7000);
        }
      });
      listEl.appendChild(btn);
    }

    // 第二组：帝国核心母港 28,000 km 巨环专属分区近景导览
    if (inImperial && scene.colonyDistricts?.length) {
      const distHead = document.createElement('div');
      distHead.className = 'colony-panel-section';
      distHead.textContent = '阿特拉斯巨环 · 殖民地分区近景';
      listEl.appendChild(distHead);

      for (const d of scene.colonyDistricts) {
        const btn = document.createElement('button');
        btn.className = 'colony-item';
        btn.dataset.distId = d.id;
        btn.innerHTML = `<strong>${d.name}</strong><small>${d.kind}</small>`;
        btn.addEventListener('click', () => {
          const res = scene.focusColonyDistrict(d.id);
          if (res && scanToastEl) {
            bridgeAudio.scan();
            document.getElementById('scan-kind').textContent = `殖民地分区 · ${res.kind}`;
            document.getElementById('scan-title').textContent = res.name;
            document.getElementById('scan-dist').textContent = '近景参观中';
            document.getElementById('scan-desc').textContent = res.desc;
            if (choicesEl) choicesEl.hidden = true;
            scanToastEl.hidden = false;
            clearTimeout(scanHideTimer);
            scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 7000);
          }
        });
        listEl.appendChild(btn);
      }
    }
  }

  // 高亮当前正在巡礼的天体按钮
  if (listEl) {
    const activeBody = st.wonderDiveActive ? st.wonderDiveBodyId : (st.ringDiveActive ? 'imp-station' : null);
    listEl.querySelectorAll('[data-body-id]').forEach((el) => {
      el.classList.toggle('is-active', Boolean(activeBody && el.dataset.bodyId === activeBody));
    });
  }
  colonyPanelEl.hidden = false;
}

function fireActiveWeapon() {
  if (scene.weaponMode === 'kinetic') bridgeAudio.kinetic();
  else bridgeAudio.phaser();
  return scene.firePhaser();
}

function renderStatus(st) {
  const shuttleBtn = document.getElementById('btn-landing-shuttle');
  if (shuttleBtn) {
    shuttleBtn.hidden = st.systemId !== 'imperial-core';
    shuttleBtn.textContent = st.shuttleActive ? '回收登陆艇 [L]' : '放飞登陆艇 [L]';
  }
  if (sysNameEl) sysNameEl.textContent = st.systemName;
  if (sysSpecEl) sysSpecEl.textContent = st.spectral;
  if (discoverEl) {
    const sum = st.archiveSummary;
    const resStr = sum ? ` · 共鸣 ${sum.resonatedBeacons}/${sum.totalBeacons}` : '';
    discoverEl.textContent = `奇观 ${st.discoveredCount}${resStr}`;
  }
  if (shieldBtn) {
    shieldBtn.classList.toggle('btn-shield-on', Boolean(st.shieldActive));
    shieldBtn.textContent = st.shieldActive ? '护盾·开 [Q]' : '护盾 [Q]';
  }
  if (camBtn) camBtn.textContent = CAM_LABELS[st.cameraMode] ?? '机位·巡航 [C]';
  if (ringEntryBtn) {
    const inImp = st.systemId === 'imperial-core' && st.cameraMode !== 'galaxy' && st.cameraMode !== 'scenic';
    ringEntryBtn.hidden = !inImp;
    ringEntryBtn.classList.toggle('btn-colony-on', Boolean(st.ringEntryAssist));
    ringEntryBtn.textContent = st.ringEntryAssist ? '入环视角·开 [J]' : '入环视角·关 [J]';
  }
  if (ringDiveBtn) {
    const canDive = Boolean(st.hasSystemDive) && st.cameraMode !== 'galaxy' && st.cameraMode !== 'scenic';
    ringDiveBtn.hidden = !canDive;
    const diving = Boolean(st.activeDiveActive);
    ringDiveBtn.classList.toggle('btn-colony-on', diving);
    const idleLabel = st.systemId === 'imperial-core' ? '天穹俯冲 [P]' : '奇观俯冲 [P]';
    ringDiveBtn.textContent = diving ? '中止俯冲 [P]' : idleLabel;
  }
  if (st.ringEntryInAir && !prevRingEntryInAir && scanToastEl) {
    document.getElementById('scan-kind').textContent = '端面防护罩 · 空气腔体';
    document.getElementById('scan-title').textContent = '已进入 28,000 km 环内全空间大气';
    document.getElementById('scan-dist').textContent = '700 km 宽 · 1:40 巨环';
    document.getElementById('scan-desc').textContent = '星舰已穿越圆形切面透明防护罩，当前身处充满澄澈空气的 28,000 × 700 km 人造环内世界。';
    if (choicesEl) choicesEl.hidden = true;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 5200);
  }
  prevRingEntryInAir = Boolean(st.ringEntryInAir);
  if (qualityBtn) qualityBtn.textContent = st.qualityMode === 'perf' ? '画质·流畅' : '画质·电影';
  if (deepSpaceBtn) {
    deepSpaceBtn.classList.toggle('btn-deepspace-on', Boolean(st.showDeepSpace));
    deepSpaceBtn.textContent = st.telescopeTargetId ? '退出望远镜 [Esc]' : (st.showDeepSpace ? '深空·开 [O]' : '深空观测 [O]');
  }
  syncDeepPanel(st);
  syncColonyPanel(st);
  document.querySelectorAll('[data-timescale]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.timescale) === st.timeScale);
  });
  document.querySelectorAll('[data-scale]').forEach((b) => {
    const s = b.dataset.scale;
    const active = (s === 'cruise' && (st.cameraMode === 'cruise' || st.cameraMode === 'flyby'))
      || (s === 'bridge' && st.cameraMode === 'bridge')
      || (s === 'system' && st.cameraMode === 'system')
      || (s === 'galaxy' && st.cameraMode === 'galaxy');
    b.classList.toggle('is-active', active);
  });
  document.querySelectorAll('[data-weapon]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.weapon === st.weaponMode);
  });
  if (fireBtn) {
    fireBtn.textContent = st.weaponMode === 'kinetic' ? '动能发射 [F]' : '光束打击 [F]';
  }
  if (approachBtn) {
    const ap = st.flightTelemetry?.autopilotActive;
    approachBtn.classList.toggle('btn-colony-on', Boolean(ap));
    approachBtn.textContent = ap ? '取消飞近 [N]' : '自动飞近 [N]';
  }
  if (repairBtn) {
    const cnt = st.craterCount ?? 0;
    repairBtn.hidden = cnt <= 0;
    repairBtn.textContent = `修复弹坑 (${cnt})`;
  }
  if (bridgeReticleEl) {
    bridgeReticleEl.hidden = st.cameraMode !== 'bridge' || st.warpState !== 'idle';
  }
  if (reticleWeaponEl) {
    reticleWeaponEl.textContent = st.weaponMode === 'kinetic' ? '动能投射弹头' : '高能轨道光束';
  }
  const isScenic = st.cameraMode === 'scenic';
  const isCinematicDive = Boolean(st.activeDiveActive) && !isScenic;
  document.body.classList.toggle('is-scenic', isScenic);
  document.body.classList.toggle('is-cinematic-dive', isCinematicDive);
  if (cinematicDiveHudEl) {
    cinematicDiveHudEl.hidden = !isCinematicDive;
    if (isCinematicDive) {
      if (st.wonderDiveActive) {
        const sub = st.wonderDiveSubtitle ? ` · ${st.wonderDiveSubtitle}` : ' · 电影广角掠影';
        cinematicDiveHudEl.textContent = `✦ ${st.wonderDiveName || '奇观俯冲'}${sub} · [Esc] 随时接管驾驶`;
      } else {
        cinematicDiveHudEl.textContent = `${st.ringDiveName || '天穹俯冲 2.0'} · 离地 ${st.ringDiveAltitudeKm ?? 0} km · [Shift+P] 切换航线 · [Esc] 接管驾驶`;
      }
    }
  }
  if (topBarEl) topBarEl.hidden = isScenic;
  if (controlsEl) controlsEl.hidden = isScenic || st.cameraMode === 'galaxy';
  if (exitScenicBtn) exitScenicBtn.hidden = !isScenic;
  document.querySelectorAll('[data-imp]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.imp) === st.impulseLevel);
  });
  if (warpBannerEl) {
    if (st.warpState === 'charging') {
      warpBannerEl.hidden = false;
      warpTitleEl.textContent = '曲速引擎充能中...';
      warpSubEl.textContent = '偏导护盾已升起 · 正在对齐超空间航道';
    } else if (st.warpState === 'streaking') {
      warpBannerEl.hidden = false;
      warpTitleEl.textContent = '超空间曲速巡航 · WARP 8';
      warpSubEl.textContent = '外界河外星系、深空星云与恒星系正以宏观大尺度高速掠过';
    } else {
      warpBannerEl.hidden = true;
    }
  }
  renderStarMap(st.systemId);
}

const scene = new ExploreScene(canvas, { starshipUrl, shuttleUrl, stationUrl, stargateUrl, frigateUrl, colonyFleetUrl, outpostUrl, colonyComplexUrl, portDockArmUrl, portBearingHubUrl, elysanthemUrl, biosphereTerrain, onStateChange: renderStatus });
scene.onPortalCross = () => bridgeAudio.portalCross();
scene.onResonanceTrigger = (beacon, newlyDiscovered) => {
  bridgeAudio.portalCross();
  if (scanToastEl) {
    document.getElementById('scan-kind').textContent = newlyDiscovered ? '✦ 准晶共鸣激活 · 已入档案' : '✦ 准晶共鸣回响';
    document.getElementById('scan-title').textContent = beacon.name;
    const sum = scene.archiveStore?.getSummary();
    document.getElementById('scan-dist').textContent = sum ? `共鸣 ${sum.resonatedBeacons}/${sum.totalBeacons}` : '同频谐振';
    document.getElementById('scan-desc').textContent = beacon.desc;
    if (choicesEl) choicesEl.hidden = true;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 5600);
  }
};

scene.onOrbitalEvent = (ev) => {
  if (!ev) return;
  if (ev.type === 'escape-burn' || ev.type === 'launch') bridgeAudio.orbitalBurn();
  else if (ev.type === 'slingshot' || ev.type === 'metric-surf') bridgeAudio.slingshotWave();
  else if (ev.type === 'arrived' || ev.type === 'enter-orbit') bridgeAudio.portalCross();
};

// Phase D：轨道探索遥测面板（.orbital-hud-panel）、唤醒操作条（.orbital-action-toast）与总观渺小感徽章
const orbitalHudEl = document.createElement('section');
orbitalHudEl.className = 'orbital-hud-panel';
orbitalHudEl.innerHTML = `
  <div class="orbital-hud-head">
    <span id="orb-state-pill" class="orbital-state-pill state-orbit">自由巡航</span>
    <strong id="orb-body-label">开放星域</strong>
    <small id="orb-grid-label">网格·关 [M]</small>
  </div>
  <div class="orbital-telemetry-row">
    <span><small>轨高</small><b id="orb-alt">0 km</b></span>
    <span><small>轨速</small><b id="orb-vel">0.0 km/s</b></span>
    <span><small>偏心率 e</small><b id="orb-ecc">0.00</b></span>
    <span><small>时间膨胀 τ</small><b id="orb-tau">1.000</b></span>
  </div>
  <div id="orb-burn-wrap" class="orbital-burn-bar" hidden>
    <div id="orb-burn-fill" class="orbital-burn-fill"></div>
  </div>
`;
document.body.appendChild(orbitalHudEl);

const orbitalToastEl = document.createElement('div');
orbitalToastEl.className = 'orbital-action-toast';
orbitalToastEl.hidden = true;
document.body.appendChild(orbitalToastEl);

const overviewChipEl = document.createElement('div');
overviewChipEl.className = 'overview-mode-chip';
overviewChipEl.textContent = '✦ 总观效应 · 低轨贴飞 [W/S 调轨 · G 脱轨点火 · F 解除]';
overviewChipEl.hidden = true;
document.body.appendChild(overviewChipEl);

const orbStatePillEl = orbitalHudEl.querySelector('#orb-state-pill');
const orbBodyLabelEl = orbitalHudEl.querySelector('#orb-body-label');
const orbGridLabelEl = orbitalHudEl.querySelector('#orb-grid-label');
const orbAltEl = orbitalHudEl.querySelector('#orb-alt');
const orbVelEl = orbitalHudEl.querySelector('#orb-vel');
const orbEccEl = orbitalHudEl.querySelector('#orb-ecc');
const orbTauEl = orbitalHudEl.querySelector('#orb-tau');
const orbBurnWrapEl = orbitalHudEl.querySelector('#orb-burn-wrap');
const orbBurnFillEl = orbitalHudEl.querySelector('#orb-burn-fill');
let lastOrbToastKey = '';

function syncOrbitalHud() {
  const tel = scene.getOrbitalTelemetry();
  if (!tel) return;
  const st = tel.state || 'FREE';
  const gridMode = scene.spacetimeGrid?.visibilityMode || 'off';
  const gridTxt = gridMode === 'on' ? '网格·常开 [M]' : (gridMode === 'off' ? '网格·关 [M]' : '网格·自动 [M]');
  const showHud = st !== 'FREE' || gridMode === 'on';
  orbitalHudEl.hidden = !showHud;

  if (showHud) {
    orbStatePillEl.textContent = tel.stateLabel || '自由巡航';
    orbStatePillEl.className = 'orbital-state-pill ' + (
      st === 'ESCAPE_BURN' || st === 'LAUNCH_ASCENT' ? 'state-burn'
        : (st === 'TRANSFER_CRUISE' ? 'state-transfer'
          : (st === 'GRAVITY_SLINGSHOT' ? 'state-slingshot'
            : (st === 'METRIC_SURF' ? 'state-warp-dip' : 'state-orbit')))
    );
    const bodyText = tel.hostBody && tel.targetBody && tel.hostBody.id !== tel.targetBody.id
      ? `${tel.hostBody.name} → ${tel.targetBody.name}`
      : (tel.hostBody?.name || tel.targetBody?.name || '开放星域');
    orbBodyLabelEl.textContent = bodyText;
    orbGridLabelEl.textContent = gridTxt;
    orbAltEl.textContent = `${Math.round((tel.altitude || 0) * 10)} km`;
    orbVelEl.textContent = `${(tel.speedKmS || 0).toFixed(1)} km/s`;
    orbEccEl.textContent = (tel.eccentricity || 0).toFixed(2);
    orbTauEl.textContent = (tel.timeDilation || 1).toFixed(3);
    const showBurn = st === 'ESCAPE_BURN' || st === 'LAUNCH_ASCENT';
    orbBurnWrapEl.hidden = !showBurn;
    if (showBurn) {
      orbBurnFillEl.style.width = `${Math.min(100, Math.round((tel.burnProgress || 0) * 100))}%`;
    }
  }

  overviewChipEl.hidden = !((tel.overviewFactor || 0) > 0.25 && scene.cameraMode === 'cruise');

  const toastKey = `${st}:${tel.slingshotReady}:${tel.metricSurfReady}`;
  if (toastKey !== lastOrbToastKey) {
    lastOrbToastKey = toastKey;
    orbitalToastEl.innerHTML = '';
    if (st === 'PARKING_ORBIT') {
      orbitalToastEl.hidden = false;
      orbitalToastEl.innerHTML = `
        <span>轨道已锁定 · <b>${tel.hostBody?.name || '行星'}</b></span>
        <button data-orb-act="burn">脱轨点火 [G]</button>
        <button data-orb-act="grid">时空网格 [M]</button>
        <button data-orb-act="free">解除轨道 [F]</button>
      `;
    } else if (st === 'TRANSFER_CRUISE') {
      orbitalToastEl.hidden = false;
      const slingBtn = tel.slingshotReady ? `<button data-orb-act="slingshot">引力弹弓 [V]</button>` : '';
      const surfBtn = tel.metricSurfReady ? `<button data-orb-act="metric">曲率滑降 [X]</button>` : '';
      orbitalToastEl.innerHTML = `
        <span>星际转移中 · 目标 <b>${tel.targetBody?.name || '天体'}</b></span>
        ${slingBtn}${surfBtn}
        <button data-orb-act="free">解除 [F]</button>
      `;
    } else if (st === 'ESCAPE_BURN') {
      orbitalToastEl.hidden = false;
      orbitalToastEl.innerHTML = `<span>✦ 脱轨点火推进中 · 剩余 Δv ${tel.deltaVRemaining} m/s</span>`;
    } else if (st === 'GRAVITY_SLINGSHOT' || st === 'METRIC_SURF') {
      orbitalToastEl.hidden = false;
      orbitalToastEl.innerHTML = `<span>✦ ${tel.stateLabel} · 相对论时间膨胀 τ=${(tel.timeDilation || 1).toFixed(3)}</span>`;
    } else {
      orbitalToastEl.hidden = true;
    }
  }
}

orbitalToastEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-orb-act]');
  if (!btn) return;
  const act = btn.dataset.orbAct;
  if (act === 'burn') scene.startEscapeBurn();
  else if (act === 'slingshot') scene.triggerGravitySlingshot();
  else if (act === 'metric') scene.triggerMetricSurf();
  else if (act === 'grid') scene.cycleSpacetimeGridMode();
  else if (act === 'free') scene.disengageOrbit();
});

function renderStarMap(currentId) {
  if (!listEl) return;
  listEl.innerHTML = '';

  const innerWarpBtn = document.createElement('button');
  innerWarpBtn.className = 'sys-card';
  innerWarpBtn.innerHTML = `
    <div class="sys-row"><span>✦ 跃迁直达 · 28,000 km 母港环内空域</span><span>0.0 LY</span></div>
    <small>环内跃迁信标 · 直接空降在 700 km 宽满空间空气腔体，仰望 1:40 巨环天桥与主地标</small>
  `;
  innerWarpBtn.addEventListener('click', () => {
    drawerEl.hidden = true;
    bridgeAudio.warp();
    scene.warpToHomeportInterior();
  });
  listEl.appendChild(innerWarpBtn);

  for (const sys of STAR_SYSTEMS) {
    const btn = document.createElement('button');
    btn.className = `sys-card${sys.id === currentId ? ' is-current' : ''}`;
    btn.innerHTML = `
      <div class="sys-row"><span>${sys.name}</span><span>${sys.distanceLy}</span></div>
      <small>${sys.spectral} · ${sys.summary}</small>
    `;
    btn.addEventListener('click', () => {
      drawerEl.hidden = true;
      bridgeAudio.warp();
      scene.startWarp(sys.id);
    });
    listEl.appendChild(btn);
  }
}

function doScan() {
  bridgeAudio.scan();
  const res = scene.triggerScan();
  renderStatus(scene.getStatus());
  if (!scanToastEl) return;
  scanToastEl.hidden = false;
  if (choicesEl) {
    choicesEl.innerHTML = '';
    choicesEl.hidden = true;
  }
  if (res.hit && res.wonder) {
    document.getElementById('scan-kind').textContent = res.wonder.kind;
    document.getElementById('scan-title').textContent = res.wonder.name;
    document.getElementById('scan-dist').textContent = `${res.distance}m`;
    document.getElementById('scan-desc').textContent = res.wonder.encounter?.prompt || res.wonder.desc;
    if (res.wonder.encounter?.choices && choicesEl) {
      choicesEl.hidden = false;
      for (const ch of res.wonder.encounter.choices) {
        const b = document.createElement('button');
        b.textContent = ch;
        b.addEventListener('click', () => {
          document.getElementById('scan-desc').textContent = `指令已执行：${ch}（舰桥日志已归档）`;
          choicesEl.hidden = true;
        });
        choicesEl.appendChild(b);
      }
    }
  } else {
    document.getElementById('scan-kind').textContent = '深空扫描';
    document.getElementById('scan-title').textContent = '附近暂无高能奇观';
    document.getElementById('scan-dist').textContent = '--';
    document.getElementById('scan-desc').textContent = '请驾驶星舰靠近行星、星门、戴森环或黑洞奇点后再扫描。';
  }
  clearTimeout(scanHideTimer);
  scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 6500);
}

function warpToNextSystem() {
  const cur = scene.getStatus().systemId;
  const idx = STAR_SYSTEMS.findIndex((s) => s.id === cur);
  const next = STAR_SYSTEMS[(idx + 1) % STAR_SYSTEMS.length];
  bridgeAudio.warp();
  scene.startWarp(next.id);
}

document.getElementById('btn-audio')?.addEventListener('click', () => bridgeAudio.toggle());
document.getElementById('btn-cam')?.addEventListener('click', () => scene.cycleCameraMode());
exitScenicBtn?.addEventListener('click', () => scene.cycleCameraMode());
toggleHudBtn?.addEventListener('click', () => setHudHidden(!hudHidden));
showHudBtn?.addEventListener('click', () => setHudHidden(false));

function enableHorizontalBarScroll(el) {
  if (!el) return;
  el.addEventListener('wheel', (e) => {
    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  let drag = null;
  let suppressClick = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (el.scrollWidth <= el.clientWidth) return;
    if (e.target.closest?.('[data-turn]')) return;
    const rect = el.getBoundingClientRect();
    // Let native scrollbar clicks at the bottom edge of the container pass through untouched.
    if (e.clientY >= rect.bottom - 14) return;
    drag = { id: e.pointerId, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      suppressClick = true;
      el.classList.add('is-scroll-dragging');
    }
    if (drag.moved) {
      el.scrollLeft = drag.startLeft - dx;
    }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasMoved = drag.moved;
    drag = null;
    el.classList.remove('is-scroll-dragging');
    if (wasMoved) {
      setTimeout(() => { suppressClick = false; }, 40);
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  el.addEventListener('click', (e) => {
    if (!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClick = false;
  }, true);
}

enableHorizontalBarScroll(document.querySelector('.bridge-actions'));
enableHorizontalBarScroll(document.querySelector('.helm-group'));
enableHorizontalBarScroll(document.querySelector('.ops-group'));

document.getElementById('btn-quality')?.addEventListener('click', () => scene.toggleQualityMode());
document.getElementById('btn-starmap')?.addEventListener('click', () => { drawerEl.hidden = !drawerEl.hidden; });
document.getElementById('btn-close-map')?.addEventListener('click', () => { drawerEl.hidden = true; });
document.getElementById('btn-approach')?.addEventListener('click', () => {
  const tel = scene.getFlightTelemetry();
  if (tel?.autopilotActive) scene.stopApproach();
  else {
    const aim = scene.getAimTarget();
    scene.approachWonder(aim?.item?.spec?.id ?? null);
  }
});
document.getElementById('btn-scan')?.addEventListener('click', doScan);
document.getElementById('btn-warp-next')?.addEventListener('click', warpToNextSystem);
document.getElementById('btn-shield')?.addEventListener('click', () => { bridgeAudio.shield(); scene.toggleShield(); });
document.getElementById('btn-phaser')?.addEventListener('click', () => { fireActiveWeapon(); });
document.getElementById('btn-repair')?.addEventListener('click', () => { scene.repairPlanets(); });
document.querySelectorAll('[data-weapon]').forEach((btn) => {
  btn.addEventListener('click', () => {
    scene.setWeaponMode(btn.dataset.weapon);
  });
});

function toggleShuttle() {
  const message = scene.toggleLandingShuttle();
  if (scanToastEl) {
    scanToastEl.textContent = message;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 4200);
  }
}

document.getElementById('btn-landing-shuttle')?.addEventListener('click', toggleShuttle);
document.querySelectorAll('[data-imp]').forEach((btn) => {
  btn.addEventListener('click', () => scene.setImpulse(Number(btn.dataset.imp)));
});

document.querySelectorAll('[data-turn]').forEach((btn) => {
  const dir = btn.dataset.turn;
  const release = () => { input[dir] = false; btn.classList.remove('is-pressed'); };
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { btn.setPointerCapture?.(e.pointerId); } catch {}
    input[dir] = true;
    btn.classList.add('is-pressed');
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    btn.addEventListener(ev, release);
  }
});

document.querySelectorAll('[data-scale]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.scale;
    if (mode) scene.setCameraMode(mode);
  });
});

document.querySelectorAll('[data-timescale]').forEach((btn) => {
  btn.addEventListener('click', () => {
    scene.setTimeScale(Number(btn.dataset.timescale));
  });
});

colonyBtn?.addEventListener('click', () => {
  colonyPanelOpen = !colonyPanelOpen;
  syncColonyPanel(scene.getStatus());
});
ringEntryBtn?.addEventListener('click', () => {
  const on = scene.toggleRingEntryView();
  if (scanToastEl) {
    document.getElementById('scan-kind').textContent = '镜头特效选项';
    document.getElementById('scan-title').textContent = on ? '入环震撼视角 · 已开启' : '入环震撼视角 · 已关闭';
    document.getElementById('scan-dist').textContent = '快捷键 [J]';
    document.getElementById('scan-desc').textContent = on
      ? '靠近 28,000 × 700 km 旋转母港时将自动切入超广角仰拍电影机位（右键拖拽可随时临时接管）。'
      : '已切回标准自由巡航机位，靠近母港时不再自动切换震撼广角。';
    if (choicesEl) choicesEl.hidden = true;
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
    scanHideTimer = setTimeout(() => { scanToastEl.hidden = true; }, 4200);
  }
});
ringDiveBtn?.addEventListener('click', (e) => {
  const st = scene.getStatus();
  if (st.activeDiveActive) {
    scene.stopWonderDive();
    return;
  }
  if (st.systemId === 'imperial-core') {
    if (e.shiftKey) {
      scene.cycleRingDiveMode();
    } else if (st.lockedWonderId && st.lockedWonderId !== 'imp-station') {
      scene.startBodyShowcase(st.lockedWonderId);
    } else {
      scene.startRingDive('high-to-low');
    }
  } else if (st.lockedWonderId) {
    scene.startBodyShowcase(st.lockedWonderId);
  } else {
    scene.startWonderDive();
  }
});

deepSpaceBtn?.addEventListener('click', () => {
  if (scene.telescopeTarget) {
    scene.exitTelescope();
    if (scanToastEl) scanToastEl.hidden = true;
  } else {
    scene.toggleDeepSpace();
  }
});

let flightPointer = null;
let lastX = 0;
let lastY = 0;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (flightPointer || (e.button !== 0 && e.button !== 2)) return;
  flightPointer = { id: e.pointerId, steer: e.pointerType === 'mouse' && e.button === 0 };
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== flightPointer?.id) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  if (dx === 0 && dy === 0) return;
  if (!flightPointer.steer || !scene.steerShip(dx, dy)) scene.handleOrbitDrag(dx, dy);
});
function releaseFlightPointer(e) {
  if (e.pointerId === flightPointer?.id) flightPointer = null;
}
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(eventName, releaseFlightPointer);
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  scene.handleWheel(e.deltaY);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (flightKeys[e.code]) {
    e.preventDefault();
    input[flightKeys[e.code]] = true;
    return;
  }
  if (e.repeat) return;
  if (e.code === 'KeyL') toggleShuttle();
  if (e.code === 'KeyH') {
    const message = scene.togglePortDock();
    if (message && scanToastEl) { scanToastEl.textContent = message; scanToastEl.hidden = false; }
  }
  if (e.code === 'KeyE') doScan();
  if (e.code === 'KeyN') {
    const tel = scene.getFlightTelemetry();
    if (tel?.autopilotActive) scene.stopApproach();
    else {
      const aim = scene.getAimTarget();
      scene.approachWonder(aim?.item?.spec?.id ?? null);
    }
  }
  if (e.code === 'KeyV') {
    const tel = scene.getOrbitalTelemetry();
    if (tel?.slingshotReady) scene.triggerGravitySlingshot();
    else warpToNextSystem();
  }
  if (e.code === 'KeyQ') { bridgeAudio.shield(); scene.toggleShield(); }
  if (e.code === 'KeyF') {
    if (scene.orbitalController?.state !== 'FREE') scene.disengageOrbit();
    else fireActiveWeapon();
  }
  if (e.code === 'KeyX') {
    const tel = scene.getOrbitalTelemetry();
    if (tel?.metricSurfReady || tel?.state === 'TRANSFER_CRUISE') scene.triggerMetricSurf();
    else scene.toggleWeaponMode();
  }
  if (e.code === 'KeyB') { scene.setCameraMode(scene.cameraMode === 'bridge' ? 'cruise' : 'bridge'); }
  if (e.code === 'KeyC') scene.cycleCameraMode();
  if (e.code === 'KeyU') setHudHidden(!hudHidden);
  if (e.code === 'KeyT') scene.cycleTimeScale();
  if (e.code === 'KeyO') {
    if (e.shiftKey) scene.toggleDeepSpace();
    else scene.enterOrbit();
  }
  if (e.code === 'KeyG') {
    if (!e.shiftKey && scene.orbitalController?.state !== 'FREE') {
      scene.startEscapeBurn();
    } else {
      colonyPanelOpen = !colonyPanelOpen;
      syncColonyPanel(scene.getStatus());
    }
  }
  if (e.code === 'KeyJ') {
    scene.toggleRingEntryView();
  }
  if (e.code === 'KeyP') {
    const st = scene.getStatus();
    if (st.activeDiveActive) {
      scene.stopWonderDive();
    } else if (st.systemId === 'imperial-core') {
      if (e.shiftKey) {
        scene.cycleRingDiveMode();
      } else if (st.lockedWonderId && st.lockedWonderId !== 'imp-station') {
        scene.startBodyShowcase(st.lockedWonderId);
      } else {
        scene.startRingDive('high-to-low');
      }
    } else if (st.lockedWonderId) {
      scene.startBodyShowcase(st.lockedWonderId);
    } else {
      scene.startWonderDive();
    }
  }
  if (e.code === 'Digit1') scene.setCameraMode('cruise');
  if (e.code === 'Digit2') scene.setCameraMode('system');
  if (e.code === 'Digit3') scene.setCameraMode('galaxy');
  if (e.code === 'Escape') {
    if (scene.ringDive?.active || scene.wonderDive?.active) {
      scene.stopWonderDive();
    } else if (scene.telescopeTarget) {
      scene.exitTelescope();
      if (scanToastEl) scanToastEl.hidden = true;
    } else if (scene.cameraMode === 'scenic' || scene.cameraMode === 'galaxy' || scene.cameraMode === 'system') {
      scene.setCameraMode('cruise');
    }
  }
  if (e.code === 'KeyM') {
    if (e.shiftKey) drawerEl.hidden = !drawerEl.hidden;
    else scene.cycleSpacetimeGridMode();
  }
});
window.addEventListener('keyup', (e) => {
  if (flightKeys[e.code]) input[flightKeys[e.code]] = false;
});
window.addEventListener('blur', () => {
  flightPointer = null;
  scene.clearSteeringRates();
  for (const key of Object.keys(input)) input[key] = false;
  document.querySelectorAll('[data-turn].is-pressed').forEach((btn) => btn.classList.remove('is-pressed'));
});

// 开启「深空观测 [O]」后浮现的迷你河外深空天体快捷凝视目录
let deepPanelEl = null;
function openDeepTelescope(id) {
  const ds = scene.focusDeepSpace(id);
  if (ds && scanToastEl) {
    bridgeAudio.scan();
    document.getElementById('scan-kind').textContent = `深空望远镜 · ${ds.kind}`;
    document.getElementById('scan-title').textContent = ds.name;
    document.getElementById('scan-dist').textContent = ds.distance;
    document.getElementById('scan-desc').textContent = ds.desc;
    if (choicesEl) {
      choicesEl.hidden = false;
      choicesEl.innerHTML = '';
      const exitBtn = document.createElement('button');
      exitBtn.className = 'btn-ghost';
      exitBtn.textContent = '退出望远镜凝视 [Esc]';
      exitBtn.addEventListener('click', () => {
        scene.exitTelescope();
        scanToastEl.hidden = true;
      });
      choicesEl.appendChild(exitBtn);
    }
    scanToastEl.hidden = false;
    clearTimeout(scanHideTimer);
  }
}

function syncDeepPanel(st) {
  if (!st.showDeepSpace || st.cameraMode === 'scenic' || typeof scene === 'undefined' || !scene?.deepSpaceObjects) {
    if (deepPanelEl) deepPanelEl.hidden = true;
    return;
  }
  if (!deepPanelEl) {
    deepPanelEl = document.createElement('aside');
    deepPanelEl.className = 'deep-panel';
    deepPanelEl.innerHTML = `<div class="deep-panel-head"><span>可观测深空宇宙</span><small>点击望远镜凝视</small></div><div class="deep-panel-list"></div>`;
    const listWrap = deepPanelEl.querySelector('.deep-panel-list');
    for (const ds of scene.deepSpaceObjects) {
      const b = document.createElement('button');
      b.dataset.deepId = ds.id;
      b.innerHTML = `<strong>${ds.name}</strong><small>${ds.kind} · ${ds.distance}</small>`;
      b.addEventListener('click', () => openDeepTelescope(ds.id));
      listWrap.appendChild(b);
    }
    document.body.appendChild(deepPanelEl);
  }
  deepPanelEl.hidden = false;
  deepPanelEl.querySelectorAll('[data-deep-id]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.deepId === st.telescopeTargetId);
  });
}

// 零抖动 3D 悬浮交互标牌渲染（带屏幕空间防重叠自动避让 + SVG 细引线指向天体锚点）
const markerPool = new Map();
let markerSvg = null;
function ensureMarkerSvg() {
  if (!markersEl) return null;
  if (!markerSvg) {
    markerSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    markerSvg.setAttribute('class', 'space-marker-lines');
    markersEl.prepend(markerSvg);
  }
  return markerSvg;
}

function layoutNonOverlappingMarkers(list) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const items = list.map((m) => {
    const bw = Math.min(185, Math.max(76, m.name.length * 13 + 32));
    const bh = 28;
    return {
      ...m,
      ax: m.ax ?? m.x,
      ay: m.ay ?? m.y,
      x: m.x,
      y: (m.y ?? 0) - 20,
      bw,
      bh,
      priority: m.priority ?? 1,
    };
  });
  // 高优先级标牌尽量贴近自身天体，低优先级卫星/小行星自动错位避让
  items.sort((a, b) => b.priority - a.priority || a.ay - b.ay);
  const padX = 10;
  const padY = 8;
  for (let iter = 0; iter < 10; iter += 1) {
    let moved = false;
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDx = (a.bw + b.bw) * 0.5 + padX;
        const minDy = (a.bh + b.bh) * 0.5 + padY;
        const ox = minDx - Math.abs(dx);
        const oy = minDy - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          moved = true;
          const wa = a.priority > b.priority ? 0.22 : (a.priority < b.priority ? 0.78 : 0.5);
          const wb = 1 - wa;
          if (oy <= ox * 0.75) {
            const dir = dy === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dy);
            a.y -= dir * oy * wa;
            b.y += dir * oy * wb;
          } else {
            const dir = dx === 0 ? (j % 2 === 0 ? 1 : -1) : Math.sign(dx);
            a.x -= dir * ox * wa * 0.65;
            b.x += dir * ox * wb * 0.65;
            const vDir = dy === 0 ? -1 : Math.sign(dy);
            a.y -= vDir * Math.min(14, oy * 0.4) * wa;
            b.y += vDir * Math.min(14, oy * 0.4) * wb;
          }
        }
      }
    }
    for (const it of items) {
      it.x = Math.max(it.bw * 0.5 + 14, Math.min(W - it.bw * 0.5 - 14, it.x));
      it.y = Math.max(66, Math.min(H - 68, it.y));
    }
    if (!moved) break;
  }
  return items;
}

function syncOverlayMarkers() {
  if (!markersEl) return;
  const svg = ensureMarkerSvg();
  const rawList = scene.getOverlayMarkers();
  const list = layoutNonOverlappingMarkers(rawList);
  const activeKeys = new Set();
  const svgParts = [];
  for (const m of list) {
    const key = `${m.type}:${m.id}`;
    activeKeys.add(key);
    let el = markerPool.get(key);
    if (!el) {
      el = document.createElement('button');
      el.className = 'space-marker';
      el.innerHTML = `<span class="dot"></span><span class="lbl"></span><small></small>`;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const t = el.dataset.mType;
        const id = el.dataset.mId;
        if (t === 'galaxy') {
          if (id === scene.currentSystemId) {
            scene.setCameraMode('system');
          } else {
            bridgeAudio.warp();
            scene.startWarp(id);
          }
        } else if (t === 'system') {
          scene.focusWonder(id);
        } else if (t === 'ship-beacon') {
          scene.setCameraMode('cruise');
          syncScaleTabs();
        } else if (t === 'deep') {
          const ds = scene.focusDeepSpace(id);
          if (ds && scanToastEl) {
            bridgeAudio.scan();
            document.getElementById('scan-kind').textContent = `深空望远镜 · ${ds.kind}`;
            document.getElementById('scan-title').textContent = ds.name;
            document.getElementById('scan-dist').textContent = ds.distance;
            document.getElementById('scan-desc').textContent = ds.desc;
            if (choicesEl) {
              choicesEl.hidden = false;
              choicesEl.innerHTML = '';
              const exitBtn = document.createElement('button');
              exitBtn.className = 'btn-ghost';
              exitBtn.textContent = '退出望远镜凝视 [Esc]';
              exitBtn.addEventListener('click', () => {
                scene.exitTelescope();
                scanToastEl.hidden = true;
              });
              choicesEl.appendChild(exitBtn);
            }
            scanToastEl.hidden = false;
            clearTimeout(scanHideTimer);
          }
        }
      });
      markersEl.appendChild(el);
      markerPool.set(key, el);
    }
    el.dataset.mType = m.type;
    el.dataset.mId = m.id;
    el.classList.toggle('is-current', Boolean(m.current));
    el.classList.toggle('is-deep', Boolean(m.isDeep));
    el.classList.toggle('is-beacon', Boolean(m.isBeacon));
    el.classList.toggle('beacon-ship', m.beaconKind === 'ship');
    el.querySelector('.lbl').textContent = m.name;
    el.querySelector('small').textContent = m.sub;
    el.style.left = `${m.x.toFixed(1)}px`;
    el.style.top = `${m.y.toFixed(1)}px`;
    el.hidden = false;

    const dist = Math.hypot(m.x - m.ax, m.y - m.ay);
    if (dist > 14) {
      const stroke = m.current ? 'rgba(251,191,36,0.52)' : 'rgba(56,189,248,0.42)';
      const dotFill = m.current ? '#fbbf24' : '#38bdf8';
      const ly = m.y + (m.ay > m.y ? 12 : -12);
      svgParts.push(
        `<line x1="${m.ax.toFixed(1)}" y1="${m.ay.toFixed(1)}" x2="${m.x.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="${stroke}" stroke-width="1" stroke-dasharray="2 2"/>` +
        `<circle cx="${m.ax.toFixed(1)}" cy="${m.ay.toFixed(1)}" r="2.6" fill="${dotFill}" opacity="0.82"/>`,
      );
    }
  }
  if (svg) svg.innerHTML = svgParts.join('');
  for (const [key, el] of markerPool.entries()) {
    if (!activeKeys.has(key)) el.hidden = true;
  }
}

function loop() {
  scene.update(input);
  syncOverlayMarkers();
  syncOrbitalHud();
  if (bridgeReticleEl && !bridgeReticleEl.hidden && reticleTargetEl) {
    const aim = scene.getAimTarget();
    const tel = scene.getFlightTelemetry();
    bridgeReticleEl.classList.toggle('is-locked', Boolean(aim || tel?.autopilotActive));
    if (tel?.autopilotActive) {
      reticleTargetEl.textContent = `自动巡航 · ${tel.autopilotTargetName} (${Math.round((tel.autopilotDistance || 0) * 10)} km)`;
    } else {
      reticleTargetEl.textContent = aim ? `锁定 · ${aim.name} (${Math.round(aim.dist * 10)} km)` : '自由空域 · 左键操舵 / 右键环顾';
    }
    if (reticleFlightEl && tel) {
      const regimeLabel = tel.cruiseRegime === 'precision' ? '微操' : (tel.cruiseRegime === 'orbital' ? '轨道' : '亚光速');
      const altKm = scene.ringDive?.active
        ? Math.max(0, Math.round((1390 - (scene.ringDive.r ?? 1390)) * 10))
        : Math.round((tel.nearestClearance ?? 0) * 10);
      reticleFlightEl.textContent = `${scene.flightSpeed.toFixed(1)} u/s · ${tel.adaptiveScale.toFixed(1)}× ${regimeLabel} · 净空 ${altKm} km`;
    }
  }
  requestAnimationFrame(loop);
}
loop();

window.__ATLAS_EXPLORE__ = {
  getStatus: () => scene.getStatus(),
  scan: () => doScan(),
  warpTo: (id) => scene.startWarp(id),
  cycleCamera: () => scene.cycleCameraMode(),
  setCameraMode: (mode) => scene.setCameraMode(mode),
  setWeaponMode: (mode) => scene.setWeaponMode(mode),
  fireWeapon: () => fireActiveWeapon(),
  repairPlanets: () => scene.repairPlanets(),
  getAimTarget: () => scene.getAimTarget(),
  focusColonyDistrict: (id, opts) => scene.focusColonyDistrict(id, opts),
  getColonyDistricts: () => scene.colonyDistricts.map((d) => ({ id: d.id, name: d.name, kind: d.kind })),
  setImpulse: (lv) => scene.setImpulse(lv),
  setTimeScale: (sc) => scene.setTimeScale(sc),
  toggleDeepSpace: (f) => scene.toggleDeepSpace(f),
  focusDeepSpace: (id) => scene.focusDeepSpace(id),
  exitTelescope: () => scene.exitTelescope(),
  setQuality: (mode) => scene.setQualityMode(mode),
  getParallaxProbe: () => {
    const proj = (v) => {
      const p = v.clone().project(scene.camera);
      return { x: Number(((p.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)), y: Number(((-p.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)) };
    };
    const ship = proj(scene.shipPos);
    const stItem = scene.wonderMeshes.find((w) => w.spec.isStation);
    const plItem = scene.wonderMeshes.find((w) => w.spec.planetType === 'ecumenopolis');
    const station = stItem ? proj(stItem.mesh.position) : null;
    const planetLimb = plItem ? proj(plItem.mesh.position.clone().add(new THREE.Vector3(-(plItem.spec.radius || 0), 0, 0))) : null;
    return { ship, station, planetLimb };
  },
  getTrafficProbe: () => scene.getTrafficProbe?.() ?? null,
  focusWonder: (id) => scene.focusWonder?.(id) ?? false,
  setColonyShot: (shot, opts) => scene.setColonyShot?.(shot, opts) ?? false,
  setCameraOrbit: (yawOffset = 0, pitch = 0.16, dist = 16.5, focus = false) => {
    scene.camYawOffset = yawOffset;
    scene.camPitch = pitch;
    scene.camDist = dist;
    scene.setFocusMode(focus);
  },
  flyCloseTo: (wonderIndex = 0) => {
    const w = scene.wonderMeshes[wonderIndex];
    if (!w) return false;
    scene.undockState.active = false;
    scene.sysIntro.active = false;
    if (scene.cameraMode !== 'cruise') scene.setCameraMode('cruise');
    const p = w.mesh.position;
    const r = w.spec.radius || 12;
    const standOff = w.spec.isStation ? 48 : (w.spec.isElysanthem ? 142 : r + 48);
    const dirToShip = new THREE.Vector3(0 - p.x, 0 - p.y, 22 - p.z).normalize();
    scene.shipPos.set(p.x + dirToShip.x * standOff, p.y + (w.spec.isStation ? 10 : r * 0.42), p.z + dirToShip.z * standOff);
    scene.shipYaw = Math.atan2(scene.shipPos.x - p.x, scene.shipPos.z - p.z);
    scene.camYawOffset = 0;
    scene.camPitch = 0.16;
    scene.camDist = 16.5;
    scene.setFocusMode(true);
    scene.setImpulse(0);
    return true;
  },
  toggleRingEntryView: (f) => scene.toggleRingEntryView(f),
  startRingDive: (m) => scene.startRingDive(m),
  stopRingDive: () => scene.stopRingDive(),
  seekRingDive: (m, u) => scene.seekRingDive(m, u),
  cycleRingDiveMode: () => scene.cycleRingDiveMode(),
  startWonderDive: (m) => scene.startWonderDive(m),
  startBodyShowcase: (id) => scene.startBodyShowcase(id),
  getExplorationCatalog: () => scene.getExplorationCatalog(),
  stopWonderDive: () => scene.stopWonderDive(),
  seekWonderDive: (sysId, mode, u) => scene.seekWonderDive(sysId, mode, u),
  triggerResonanceBeacon: (id) => scene.triggerResonanceBeacon(id),
  getArchiveSummary: () => scene.archiveStore?.getSummary() ?? null,
  getStargateAlignment: () => scene.stargateAlignment ?? null,
  enterOrbit: (bodyId, opts) => scene.enterOrbit(bodyId, opts),
  launchFromPlanet: (bodyId) => scene.launchFromPlanet(bodyId),
  startEscapeBurn: (targetId) => scene.startEscapeBurn(targetId),
  triggerGravitySlingshot: () => scene.triggerGravitySlingshot(),
  triggerMetricSurf: () => scene.triggerMetricSurf(),
  disengageOrbit: () => scene.disengageOrbit(),
  setSpacetimeGridMode: (mode) => scene.setSpacetimeGridMode(mode),
  getOrbitalTelemetry: () => scene.getOrbitalTelemetry(),
  startRingHighToLowDive: () => scene.startRingHighToLowDive(),
  stopRingHighToLowDive: () => scene.stopRingHighToLowDive(),
  seekRingHighToLowDive: (u) => scene.seekRingHighToLowDive(u),
  zoomScenic: (deltaY) => { scene.handleWheel(deltaY); return Number((scene.scenicDist || 4.6).toFixed(2)); },
  dragScenic: (dx, dy) => { scene.handleOrbitDrag(dx, dy); return { yaw: Number(scene.scenicYaw.toFixed(3)), pitch: Number(scene.scenicPitch.toFixed(3)) }; },
  enterRingCinematicEntry: () => scene.enterRingCinematicEntry(),
  warpToHomeportInterior: () => scene.warpToHomeportInterior(),
  getRingEntryProbe: () => {
    const p = scene.quasicrystalCoreParts || {};
    return {
      ringCount: scene.starshipRibbons ? scene.starshipRibbons.length : 0,
      ringRotY: scene.starshipRingPivot ? Number(scene.starshipRingPivot.rotation.y.toFixed(4)) : null,
      coreOuterY: p.outer ? Number(p.outer.rotation.y.toFixed(4)) : null,
      coreMidY: p.mid ? Number(p.mid.rotation.y.toFixed(4)) : null,
      coreInnerX: p.inner ? Number(p.inner.rotation.x.toFixed(4)) : null,
      coreRaysZ: p.rays ? Number(p.rays.rotation.z.toFixed(4)) : null,
      fov: Number(scene.camera.fov.toFixed(1)),
      ringEntryAssist: scene.ringEntryAssist,
      ringEntryBlend: Number((scene.ringEntryBlend || 0).toFixed(2)),
      ringEntryInAir: Boolean(scene.ringEntryInAir),
    };
  },
  approachWonder: (id) => scene.approachWonder(id),
  stopApproach: () => scene.stopApproach(),
  getFlightTelemetry: () => scene.getFlightTelemetry(),
  getBridgeMetrics: () => scene.getBridgeMetrics(),
  getCelestialAssetReport: () => scene.celestialAssetReport,
  toggleLandingShuttle: () => scene.toggleLandingShuttle(),
  loadSystemImmediate: (id) => { scene.loadSystem(id); return scene.getStatus(); },
  stepFlightForTest: (frames = 60, fakeInput = {}) => {
    for (let i = 0; i < frames; i += 1) {
      scene.advanceFlight(1 / 60, fakeInput, {
        yaw: (fakeInput.yawLeft ? 1 : 0) - (fakeInput.yawRight ? 1 : 0),
        pitch: (fakeInput.pitchUp ? 1 : 0) - (fakeInput.pitchDown ? 1 : 0),
        roll: (fakeInput.rollRight ? 1 : 0) - (fakeInput.rollLeft ? 1 : 0),
        forward: (fakeInput.forward ? 1 : 0) - (fakeInput.back ? 1 : 0),
        right: (fakeInput.right ? 1 : 0) - (fakeInput.left ? 1 : 0),
        up: (fakeInput.up ? 1 : 0) - (fakeInput.down ? 1 : 0),
        braking: Boolean(fakeInput.brake),
      });
      scene.flightSpeed = scene.flightVelocity.length();
      scene.shipGroup.position.copy(scene.shipPos);
      scene.shipGroup.rotation.set(scene.shipPitch, scene.shipYaw, scene.shipRoll, 'YXZ');
    }
    return {
      speed: Number(scene.flightSpeed.toFixed(2)),
      telemetry: scene.getFlightTelemetry(),
      attitude: {
        yaw: Number(scene.shipYaw.toFixed(3)),
        pitch: Number(scene.shipPitch.toFixed(3)),
        roll: Number(scene.shipRoll.toFixed(3)),
      },
    };
  },
  placeShipInRingAir: () => {
    if (!scene.homeportRingRoot) return false;
    scene.homeportRingRoot.updateMatrixWorld(true);
    const wPos = new THREE.Vector3(1352, -10, -68).applyMatrix4(scene.homeportRingRoot.matrixWorld);
    scene.shipPos.copy(wPos);
    scene.shipGroup.position.copy(wPos);
    scene.ringEntryAssist = true;
    scene.ringEntryManualHold = 0;
    scene.ringEntryBlend = 1.0;
    scene.ringEntryCrossFlash = 0.72;
    scene.setImpulse(1);
    return true;
  },
};
