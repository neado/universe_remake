/**
 * 宇宙坐标交互星图与超空间折跃通道确认弹窗（WarpCoordinateModal）
 * 已移除休眠的 3D 隧道覆盖导演类，默认跃迁与星图确认后统一走增强版原有 startWarp()。
 */

export const WARP_PHASES = Object.freeze({
  IDLE: 'idle',
  CHARGE: 'charge',
  TRANSIT: 'transit',
  EMERGE: 'emerge',
});

export const WARP_PHASE_LABELS = Object.freeze({
  idle: '待机',
  charge: '蓄能折跃',
  transit: '超光速巡航',
  emerge: '脱出入轨',
});

function createSeededRng(seedStart = 202607) {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function smoothstep01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}


/* ============================================================================
 * 宇宙坐标星图与超空间通道建立确认序列（WarpCoordinateModal）
 * 暗曜石磨砂玻璃 + 香槟金细描边 + Canvas 2D 伪 3D 银河旋臂可交互星图
 * ============================================================================ */

const MODAL_STYLE_ID = 'atlas-warp-coord-modal-style-v1';

// 为内置 11 大星系预设富有美感且分布在银河旋臂上的银道坐标与星图归一化位置
const PRESET_GALACTIC_COORDS = {
  'imperial-core': { l: 0.0, b: 0.0, d: 0.0, gx: 0.0, gy: 0.0, gz: 0.0 },
  'trappist-seven': { l: 48.2, b: -6.4, d: 40.7, gx: 0.20, gy: -0.11, gz: -0.04 },
  'cygnus-binary': { l: 71.3, b: 3.1, d: 42.6, gx: 0.30, gy: 0.17, gz: 0.03 },
  'dyson-horizon': { l: 112.5, b: 4.8, d: 64.2, gx: -0.22, gy: 0.31, gz: 0.05 },
  'carina-pillars': { l: 287.6, b: -0.6, d: 118.4, gx: -0.44, gy: -0.24, gz: -0.02 },
  'ancient-gate': { l: 209.0, b: -19.4, d: 256.0, gx: 0.42, gy: -0.34, gz: -0.10 },
  'arrakis-dune': { l: 261.2, b: -25.3, d: 310.0, gx: -0.14, gy: -0.46, gz: -0.12 },
  'betelgeuse-supergiant': { l: 199.8, b: -8.9, d: 548.0, gx: 0.56, gy: 0.06, gz: -0.05 },
  'kepler-oceanica': { l: 74.6, b: 13.5, d: 635.0, gx: 0.44, gy: 0.42, gz: 0.09 },
  'gargantua-bh': { l: 332.4, b: 2.2, d: 842.0, gx: -0.64, gy: 0.14, gz: 0.02 },
  'vela-pulsar': { l: 263.6, b: -2.8, d: 936.0, gx: -0.58, gy: -0.44, gz: -0.03 },
};

function hashStr(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function hexToCss(c, fallback = '#7dd3fc') {
  if (typeof c === 'string' && c.trim()) return c;
  if (typeof c === 'number' && Number.isFinite(c)) {
    return `#${(c >>> 0).toString(16).padStart(6, '0')}`;
  }
  return fallback;
}

function parseDistanceLy(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const m = val.match(/([0-9]+(?:\.[0-9]+)?)/);
    if (m) return parseFloat(m[1]);
  }
  return 0;
}

/**
 * 将任意星系对象归一化为包含银道坐标 (l, b, d) 与银河星图平面坐标 (gx, gy, gz) 的节点
 */
function normalizeGalacticNode(raw, index = 0) {
  if (!raw) return null;
  const id = raw.id || `sys-${index}`;
  const preset = PRESET_GALACTIC_COORDS[id];
  const h = hashStr(id);
  const parsedD = parseDistanceLy(raw.distanceLy ?? raw.d);

  let l = typeof raw.l === 'number' ? raw.l : (preset ? preset.l : ((h % 3600) / 10));
  let b = typeof raw.b === 'number' ? raw.b : (preset ? preset.b : ((((h >>> 8) % 440) - 220) / 10));
  let d = parsedD > 0 ? parsedD : (preset ? preset.d : Math.round(45 + ((h >>> 12) % 920)));

  let gx;
  let gy;
  let gz;
  if (preset) {
    gx = preset.gx;
    gy = preset.gy;
    gz = preset.gz;
  } else {
    const rad = Math.min(0.76, 0.16 + Math.log10(Math.max(10, d + 10)) * 0.21);
    const theta = (l * Math.PI) / 180;
    gx = Math.cos(theta) * rad;
    gy = Math.sin(theta) * rad;
    gz = Math.sin((b * Math.PI) / 180) * 0.18;
  }

  return {
    id,
    name: raw.name || id,
    spectral: raw.spectral || raw.kind || '深空恒星系',
    summary: raw.summary || '',
    l: Math.round(l * 10) / 10,
    b: Math.round(b * 10) / 10,
    d: Math.round(d * 10) / 10,
    gx,
    gy,
    gz,
    starColorCss: hexToCss(raw.starColor, '#fff1d6'),
    accentColorCss: hexToCss(raw.coronaColor ?? raw.accentColor, '#7dd3fc'),
    raw,
  };
}

function formatGalacticCoord(node) {
  if (!node) return '--';
  const bSign = node.b >= 0 ? '+' : '';
  return `l ${node.l.toFixed(1)}°  ·  b ${bSign}${node.b.toFixed(1)}°  ·  d ${node.d.toFixed(1)} LY`;
}

function computeDistanceBetween(a, b) {
  if (!a || !b) return 0;
  if (a.id === b.id) return 0;
  // 以银道球坐标近似 3D 光年距（加星图比例兜底防止重叠星系距离为 0）
  const la = (a.l * Math.PI) / 180;
  const ba = (a.b * Math.PI) / 180;
  const lb = (b.l * Math.PI) / 180;
  const bb = (b.b * Math.PI) / 180;
  const ax = a.d * Math.cos(ba) * Math.cos(la);
  const ay = a.d * Math.cos(ba) * Math.sin(la);
  const az = a.d * Math.sin(ba);
  const bx = b.d * Math.cos(bb) * Math.cos(lb);
  const by = b.d * Math.cos(bb) * Math.sin(lb);
  const bz = b.d * Math.sin(bb);
  const dist3d = Math.hypot(bx - ax, by - ay, bz - az);
  return Math.max(12.4, Math.round(dist3d * 10) / 10);
}

function injectModalStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(MODAL_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = MODAL_STYLE_ID;
  style.textContent = `
    .awcm-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9600;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at 50% 45%, rgba(7, 13, 26, 0.78), rgba(2, 5, 12, 0.92));
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      opacity: 0;
      pointer-events: none;
      transition: opacity 240ms ease;
      font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      color: #f1f5f9;
      padding: 20px;
      box-sizing: border-box;
    }
    .awcm-backdrop.is-open {
      opacity: 1;
      pointer-events: auto;
    }
    .awcm-panel {
      width: min(980px, 95vw);
      max-height: 92vh;
      display: flex;
      flex-direction: column;
      background: linear-gradient(160deg, rgba(10, 16, 30, 0.92), rgba(5, 9, 19, 0.96));
      border: 1px solid rgba(243, 212, 146, 0.34);
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(243, 212, 146, 0.22);
      border-radius: 14px;
      overflow: hidden;
      transform: translateY(8px) scale(0.985);
      transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .awcm-backdrop.is-open .awcm-panel {
      transform: translateY(0) scale(1);
    }
    .awcm-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 20px;
      border-bottom: 1px solid rgba(243, 212, 146, 0.18);
      background: linear-gradient(90deg, rgba(243, 212, 146, 0.07), rgba(56, 189, 248, 0.04));
    }
    .awcm-title-wrap {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .awcm-kicker {
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #f3d492;
      opacity: 0.88;
    }
    .awcm-title {
      font-size: 16px;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: #f8fafc;
    }
    .awcm-close {
      background: rgba(15, 23, 42, 0.65);
      border: 1px solid rgba(243, 212, 146, 0.28);
      color: #e2e8f0;
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 12px;
      cursor: pointer;
      transition: all 160ms ease;
    }
    .awcm-close:hover {
      border-color: rgba(243, 212, 146, 0.75);
      color: #f3d492;
      background: rgba(30, 41, 59, 0.85);
    }
    .awcm-body {
      display: grid;
      grid-template-columns: 1.55fr 1fr;
      gap: 0;
      min-height: 410px;
    }
    @media (max-width: 780px) {
      .awcm-body {
        grid-template-columns: 1fr;
      }
    }
    .awcm-canvas-wrap {
      position: relative;
      min-height: 390px;
      background: radial-gradient(ellipse at 50% 50%, rgba(15, 29, 58, 0.42), rgba(3, 6, 14, 0.95));
      border-right: 1px solid rgba(243, 212, 146, 0.16);
      overflow: hidden;
    }
    .awcm-canvas {
      display: block;
      width: 100%;
      height: 100%;
      cursor: crosshair;
    }
    .awcm-canvas-hint {
      position: absolute;
      left: 14px;
      bottom: 12px;
      font-size: 11px;
      color: rgba(226, 232, 240, 0.72);
      background: rgba(6, 11, 22, 0.72);
      border: 1px solid rgba(243, 212, 146, 0.22);
      padding: 5px 10px;
      border-radius: 999px;
      pointer-events: none;
    }
    .awcm-side {
      display: flex;
      flex-direction: column;
      padding: 16px 18px;
      gap: 12px;
      justify-content: space-between;
      background: rgba(6, 10, 20, 0.55);
    }
    .awcm-card {
      padding: 11px 13px;
      border-radius: 10px;
      background: rgba(12, 19, 34, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.18);
    }
    .awcm-card.is-target {
      border-color: rgba(243, 212, 146, 0.36);
      background: linear-gradient(135deg, rgba(243, 212, 146, 0.08), rgba(14, 24, 44, 0.8));
    }
    .awcm-label {
      font-size: 10px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgba(148, 163, 184, 0.9);
      margin-bottom: 4px;
    }
    .awcm-node-name {
      font-size: 14px;
      font-weight: 600;
      color: #f8fafc;
      margin-bottom: 3px;
    }
    .awcm-coord {
      font-family: Consolas, "Courier New", monospace;
      font-size: 11.5px;
      color: #7dd3fc;
    }
    .awcm-metrics {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .awcm-metric-box {
      padding: 9px 11px;
      border-radius: 9px;
      background: rgba(10, 17, 31, 0.78);
      border: 1px solid rgba(125, 211, 252, 0.18);
    }
    .awcm-metric-val {
      font-family: Consolas, "Courier New", monospace;
      font-size: 15px;
      font-weight: 600;
      color: #f3d492;
      margin-top: 2px;
    }
    .awcm-progress-wrap {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .awcm-progress-head {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: rgba(226, 232, 240, 0.85);
    }
    .awcm-progress-track {
      height: 5px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.18);
      overflow: hidden;
    }
    .awcm-progress-fill {
      height: 100%;
      width: 0%;
      border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, #f3d492);
      box-shadow: 0 0 12px rgba(243, 212, 146, 0.55);
      transition: width 60ms linear;
    }
    .awcm-actions {
      display: flex;
      gap: 10px;
      margin-top: 4px;
    }
    .awcm-btn {
      flex: 1;
      padding: 10px 14px;
      border-radius: 9px;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.05em;
      cursor: pointer;
      transition: all 180ms ease;
    }
    .awcm-btn-cancel {
      flex: 0.55;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.3);
      color: #cbd5e1;
    }
    .awcm-btn-cancel:hover {
      border-color: rgba(226, 232, 240, 0.6);
      color: #f8fafc;
    }
    .awcm-btn-confirm {
      background: linear-gradient(135deg, rgba(243, 212, 146, 0.22), rgba(56, 189, 248, 0.2));
      border: 1px solid rgba(243, 212, 146, 0.38);
      color: rgba(248, 250, 252, 0.52);
      cursor: not-allowed;
    }
    .awcm-btn-confirm.is-ready {
      background: linear-gradient(135deg, #f3d492, #d4a351);
      border-color: #fde68a;
      color: #0b1120;
      cursor: pointer;
      box-shadow: 0 0 24px rgba(243, 212, 146, 0.45);
    }
    .awcm-btn-confirm.is-ready:hover {
      filter: brightness(1.08);
      transform: translateY(-1px);
    }
  `;
  document.head.appendChild(style);
}

export class WarpCoordinateModal {
  constructor() {
    this._mounted = false;
    this._open = false;
    this._mode = 'confirm'; // 'confirm' | 'starmap'
    this._rafId = 0;
    this._lastTs = 0;
    this._elapsed = 0;

    this._nodes = [];
    this._fromNode = null;
    this._toNode = null;
    this._hoverNode = null;
    this._channelProgress = 0; // 0..1 通道建立动画进度
    this._channelDuration = 1.25;
    this._channelLocked = false;
    this._autoConfirm = false;
    this._autoConfirmDelay = 0.45;
    this._autoConfirmTimer = 0;

    this._onSelect = null;
    this._onConfirm = null;
    this._onCancel = null;

    // 预生成银河背景星尘粒子（确定性伪随机，0 每帧分配）
    const rng = createSeededRng(884219);
    this._galaxyDust = [];
    for (let i = 0; i < 240; i += 1) {
      const arm = i % 4;
      const r = Math.pow(rng(), 0.72) * 0.86;
      const twist = r * 4.6 + (arm * Math.PI) / 2;
      const spread = (rng() - 0.5) * (0.24 + r * 0.36);
      const ang = twist + spread;
      this._galaxyDust.push({
        gx: Math.cos(ang) * r,
        gy: Math.sin(ang) * r,
        size: 0.7 + rng() * 1.6,
        alpha: 0.14 + rng() * 0.45,
        warm: rng() < 0.38,
      });
    }

    this._screenCoords = []; // 与 _nodes 一一对应的屏幕投影缓存 { x, y }
    this._boundKeyDown = (e) => this._handleKeyDown(e);
    this._boundResize = () => this._resizeCanvas();
  }

  _ensureMounted() {
    if (this._mounted || typeof document === 'undefined') return;
    injectModalStyles();

    const backdrop = document.createElement('div');
    backdrop.className = 'awcm-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `
      <div class="awcm-panel">
        <div class="awcm-header">
          <div class="awcm-title-wrap">
            <span class="awcm-kicker">ELYSANTHEM // GALACTIC HYPERLANE TELEMETRY</span>
            <span class="awcm-title" data-role="title">宇宙坐标星图 · 超空间通道确认</span>
          </div>
          <button type="button" class="awcm-close" data-role="close">关闭 (ESC)</button>
        </div>
        <div class="awcm-body">
          <div class="awcm-canvas-wrap">
            <canvas class="awcm-canvas" data-role="canvas"></canvas>
            <div class="awcm-canvas-hint" data-role="hint">点击银河旋臂上任意星系节点以建立超空间跃迁通道</div>
          </div>
          <div class="awcm-side">
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div class="awcm-card">
                <div class="awcm-label">当前宇宙坐标 · ORIGIN</div>
                <div class="awcm-node-name" data-role="from-name">--</div>
                <div class="awcm-coord" data-role="from-coord">--</div>
              </div>
              <div class="awcm-card is-target">
                <div class="awcm-label">目标宇宙坐标 · DESTINATION</div>
                <div class="awcm-node-name" data-role="to-name">请在左侧星图点选目标星系</div>
                <div class="awcm-coord" data-role="to-coord">--</div>
              </div>
              <div class="awcm-metrics">
                <div class="awcm-metric-box">
                  <div class="awcm-label">航程距离 · ΔD</div>
                  <div class="awcm-metric-val" data-role="dist-val">0.0 LY</div>
                </div>
                <div class="awcm-metric-box">
                  <div class="awcm-label">时空曲率 · κ</div>
                  <div class="awcm-metric-val" data-role="curv-val">0.00 Ω</div>
                </div>
              </div>
              <div class="awcm-progress-wrap">
                <div class="awcm-progress-head">
                  <span data-role="status-text">等待目标坐标锁定…</span>
                  <span data-role="status-pct">0%</span>
                </div>
                <div class="awcm-progress-track">
                  <div class="awcm-progress-fill" data-role="progress-fill"></div>
                </div>
              </div>
            </div>
            <div class="awcm-actions">
              <button type="button" class="awcm-btn awcm-btn-cancel" data-role="cancel">取消</button>
              <button type="button" class="awcm-btn awcm-btn-confirm" data-role="confirm" disabled>确认 · 开始跃迁</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    this._el = backdrop;
    this._titleEl = backdrop.querySelector('[data-role="title"]');
    this._hintEl = backdrop.querySelector('[data-role="hint"]');
    this._canvas = backdrop.querySelector('[data-role="canvas"]');
    this._ctx = this._canvas.getContext('2d');
    this._fromNameEl = backdrop.querySelector('[data-role="from-name"]');
    this._fromCoordEl = backdrop.querySelector('[data-role="from-coord"]');
    this._toNameEl = backdrop.querySelector('[data-role="to-name"]');
    this._toCoordEl = backdrop.querySelector('[data-role="to-coord"]');
    this._distValEl = backdrop.querySelector('[data-role="dist-val"]');
    this._curvValEl = backdrop.querySelector('[data-role="curv-val"]');
    this._statusTextEl = backdrop.querySelector('[data-role="status-text"]');
    this._statusPctEl = backdrop.querySelector('[data-role="status-pct"]');
    this._progressFillEl = backdrop.querySelector('[data-role="progress-fill"]');
    this._confirmBtn = backdrop.querySelector('[data-role="confirm"]');
    this._cancelBtn = backdrop.querySelector('[data-role="cancel"]');
    this._closeBtn = backdrop.querySelector('[data-role="close"]');

    this._cancelBtn.addEventListener('click', () => this._triggerCancel());
    this._closeBtn.addEventListener('click', () => this._triggerCancel());
    this._confirmBtn.addEventListener('click', () => this._triggerConfirm());
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this._triggerCancel();
    });

    this._canvas.addEventListener('pointermove', (e) => this._handlePointerMove(e));
    this._canvas.addEventListener('pointerleave', () => { this._hoverNode = null; });
    this._canvas.addEventListener('click', (e) => this._handleCanvasClick(e));

    this._mounted = true;
  }

  /**
   * 打开双点宇宙坐标与超空间通道建立确认序列
   */
  openConfirm({
    from,
    to,
    systems = null,
    autoConfirm = false,
    autoConfirmDelayMs = 450,
    onConfirm = null,
    onCancel = null,
  } = {}) {
    this._ensureMounted();
    if (!this._mounted) {
      if (typeof onConfirm === 'function') onConfirm(to || null);
      return;
    }

    this._mode = 'confirm';
    this._autoConfirm = Boolean(autoConfirm);
    this._autoConfirmDelay = Math.max(0.05, Number(autoConfirmDelayMs) / 1000);
    this._autoConfirmTimer = 0;
    this._onSelect = null;
    this._onConfirm = typeof onConfirm === 'function' ? onConfirm : null;
    this._onCancel = typeof onCancel === 'function' ? onCancel : null;

    const list = Array.isArray(systems) && systems.length
      ? systems.map((s, i) => normalizeGalacticNode(s, i)).filter(Boolean)
      : [normalizeGalacticNode(from, 0), normalizeGalacticNode(to, 1)].filter(Boolean);

    const fromN = (from && list.find((n) => n.id === from.id)) || normalizeGalacticNode(from, 0);
    const toN = (to && list.find((n) => n.id === to.id)) || normalizeGalacticNode(to, 1);
    if (fromN && !list.includes(fromN)) list.unshift(fromN);
    if (toN && !list.includes(toN)) list.push(toN);

    this._nodes = list;
    this._fromNode = fromN;
    this._toNode = toN;
    this._hoverNode = null;
    this._startChannelAnimation();

    this._titleEl.textContent = '宇宙坐标锁定 · 超空间通道建立确认';
    this._hintEl.textContent = '双点测地线虫洞通道同步中，锁定后点击确认启动跃迁';
    this._openModalLoop();
  }

  /**
   * 打开可交互可视化银河星图（点击任意目标星系节点即建立通道并确认跃迁）
   */
  openStarMap({
    systems = [],
    currentId = null,
    initialTargetId = null,
    onSelect = null,
    onConfirm = null,
    onCancel = null,
  } = {}) {
    this._ensureMounted();
    if (!this._mounted) return;

    this._mode = 'starmap';
    this._autoConfirm = false;
    this._autoConfirmTimer = 0;
    this._onSelect = typeof onSelect === 'function' ? onSelect : null;
    this._onConfirm = typeof onConfirm === 'function' ? onConfirm : null;
    this._onCancel = typeof onCancel === 'function' ? onCancel : null;

    const list = Array.isArray(systems)
      ? systems.map((s, i) => normalizeGalacticNode(s, i)).filter(Boolean)
      : [];
    this._nodes = list;
    this._fromNode = list.find((n) => n.id === currentId) || list[0] || null;
    this._toNode = initialTargetId
      ? (list.find((n) => n.id === initialTargetId && n !== this._fromNode) || null)
      : null;
    this._hoverNode = null;

    if (this._toNode) {
      this._startChannelAnimation();
    } else {
      this._channelProgress = 0;
      this._channelLocked = false;
      this._updateTelemetryDOM();
    }

    this._titleEl.textContent = '银河旋臂星图 · 交互式超空间跃迁导航';
    this._hintEl.textContent = '点击银河旋臂上任意星系节点以建立超空间跃迁通道';
    this._openModalLoop();
  }

  _startChannelAnimation() {
    this._channelProgress = 0;
    this._channelLocked = false;
    this._autoConfirmTimer = 0;
    this._updateTelemetryDOM();
  }

  _openModalLoop() {
    this._open = true;
    this._elapsed = 0;
    this._lastTs = performance.now();
    this._el.classList.add('is-open');
    this._resizeCanvas();
    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('resize', this._boundResize);

    cancelAnimationFrame(this._rafId);
    const tick = (now) => {
      if (!this._open) return;
      const dt = Math.min(0.06, Math.max(0.001, (now - this._lastTs) / 1000));
      this._lastTs = now;
      this._elapsed += dt;

      if (this._fromNode && this._toNode) {
        if (!this._channelLocked) {
          this._channelProgress = Math.min(1, this._channelProgress + dt / this._channelDuration);
          if (this._channelProgress >= 1) {
            this._channelLocked = true;
          }
          this._updateTelemetryDOM();
        } else if (this._autoConfirm) {
          this._autoConfirmTimer += dt;
          if (this._autoConfirmTimer >= this._autoConfirmDelay) {
            this._triggerConfirm();
            return;
          }
        }
      }

      this._renderGalaxyCanvas();
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  close() {
    if (!this._open) return;
    this._open = false;
    cancelAnimationFrame(this._rafId);
    if (this._el) this._el.classList.remove('is-open');
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._boundKeyDown);
      window.removeEventListener('resize', this._boundResize);
    }
  }

  isOpen() {
    return this._open;
  }

  destroy() {
    this.close();
    if (this._el && this._el.parentNode) {
      this._el.parentNode.removeChild(this._el);
    }
    this._el = null;
    this._mounted = false;
  }

  _triggerConfirm() {
    if (!this._open || !this._toNode || !this._channelLocked) return;
    const chosen = this._toNode.raw || this._toNode;
    const cb = this._onConfirm;
    this.close();
    if (cb) cb(chosen, this._toNode);
  }

  _triggerCancel() {
    if (!this._open) return;
    const cb = this._onCancel;
    this.close();
    if (cb) cb();
  }

  _handleKeyDown(e) {
    if (!this._open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this._triggerCancel();
    } else if (e.key === 'Enter' && this._channelLocked && this._toNode) {
      e.preventDefault();
      this._triggerConfirm();
    }
  }

  _resizeCanvas() {
    if (!this._canvas) return;
    const rect = this._canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(320, Math.round(rect.height));
    this._canvas.width = Math.round(w * dpr);
    this._canvas.height = Math.round(h * dpr);
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._viewW = w;
    this._viewH = h;
  }

  _projectPoint(gx, gy, gz = 0) {
    const w = this._viewW || 560;
    const h = this._viewH || 400;
    const scale = Math.min(w, h) * 0.44;
    // 伪 3D 银河盘面俯倾投影（优雅 28° 透视压扁）
    const sx = w * 0.5 + gx * scale * 1.08;
    const sy = h * 0.52 + gy * scale * 0.72 - gz * scale * 0.55;
    return { x: sx, y: sy };
  }

  _hitTestNode(clientX, clientY) {
    if (!this._canvas) return null;
    const rect = this._canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best = null;
    let bestD2 = 24 * 24;
    for (let i = 0; i < this._nodes.length; i += 1) {
      const sc = this._screenCoords[i];
      if (!sc) continue;
      const dx = mx - sc.x;
      const dy = my - sc.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = this._nodes[i];
      }
    }
    return best;
  }

  _handlePointerMove(e) {
    const hit = this._hitTestNode(e.clientX, e.clientY);
    this._hoverNode = hit;
    this._canvas.style.cursor = hit && hit !== this._fromNode ? 'pointer' : 'crosshair';
  }

  _handleCanvasClick(e) {
    const hit = this._hitTestNode(e.clientX, e.clientY);
    if (!hit || hit === this._fromNode) return;
    this._toNode = hit;
    this._startChannelAnimation();
    if (this._onSelect) {
      this._onSelect(hit.raw || hit, hit);
    }
  }

  _updateTelemetryDOM() {
    if (!this._mounted) return;
    this._fromNameEl.textContent = this._fromNode ? this._fromNode.name : '--';
    this._fromCoordEl.textContent = formatGalacticCoord(this._fromNode);

    if (this._toNode) {
      this._toNameEl.textContent = this._toNode.name;
      this._toCoordEl.textContent = formatGalacticCoord(this._toNode);
      const totalDist = computeDistanceBetween(this._fromNode, this._toNode);
      const p = smoothstep01(this._channelProgress);
      const curDist = totalDist * p;
      const curvature = (1.42 + Math.log10(Math.max(10, totalDist)) * 1.18) * p;
      this._distValEl.textContent = `${curDist.toFixed(1)} LY`;
      this._curvValEl.textContent = `${curvature.toFixed(2)} Ω`;

      const pct = Math.round(this._channelProgress * 100);
      this._statusPctEl.textContent = `${pct}%`;
      this._progressFillEl.style.width = `${pct}%`;

      if (this._channelLocked) {
        this._statusTextEl.textContent = '超空间虫洞通道已锁定 · 准许跃迁';
        this._confirmBtn.disabled = false;
        this._confirmBtn.classList.add('is-ready');
      } else {
        this._statusTextEl.textContent = '正在建立测地线超空间通道…';
        this._confirmBtn.disabled = true;
        this._confirmBtn.classList.remove('is-ready');
      }
    } else {
      this._toNameEl.textContent = '请在左侧星图点选目标星系';
      this._toCoordEl.textContent = '等待选择目标节点…';
      this._distValEl.textContent = '0.0 LY';
      this._curvValEl.textContent = '0.00 Ω';
      this._statusTextEl.textContent = '等待目标坐标锁定…';
      this._statusPctEl.textContent = '0%';
      this._progressFillEl.style.width = '0%';
      this._confirmBtn.disabled = true;
      this._confirmBtn.classList.remove('is-ready');
    }
  }

  _renderGalaxyCanvas() {
    const ctx = this._ctx;
    if (!ctx) return;
    const w = this._viewW || 560;
    const h = this._viewH || 400;
    const cx = w * 0.5;
    const cy = h * 0.52;
    const scale = Math.min(w, h) * 0.44;

    ctx.clearRect(0, 0, w, h);

    // 1. 银心暖金辉光与极坐标星图刻度环
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, scale * 0.92);
    coreGrad.addColorStop(0, 'rgba(243, 212, 146, 0.22)');
    coreGrad.addColorStop(0.32, 'rgba(56, 189, 248, 0.10)');
    coreGrad.addColorStop(0.72, 'rgba(15, 23, 42, 0.04)');
    coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = 'rgba(243, 212, 146, 0.11)';
    ctx.lineWidth = 1;
    for (let r = 1; r <= 4; r += 1) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, scale * r * 0.23 * 1.08, scale * r * 0.23 * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 十字银道经线
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
    ctx.beginPath();
    ctx.moveTo(cx - scale * 0.98, cy);
    ctx.lineTo(cx + scale * 0.98, cy);
    ctx.moveTo(cx, cy - scale * 0.68);
    ctx.lineTo(cx, cy + scale * 0.68);
    ctx.stroke();
    ctx.restore();

    // 2. 银河四旋臂微光星尘（缓慢优雅自转）
    const rot = this._elapsed * 0.025;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    for (let i = 0; i < this._galaxyDust.length; i += 1) {
      const p = this._galaxyDust[i];
      const rx = p.gx * cosR - p.gy * sinR;
      const ry = p.gx * sinR + p.gy * cosR;
      const sx = cx + rx * scale * 1.08;
      const sy = cy + ry * scale * 0.72;
      ctx.fillStyle = p.warm
        ? `rgba(243, 212, 146, ${p.alpha})`
        : `rgba(125, 211, 252, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 投影全部星系节点
    this._screenCoords.length = this._nodes.length;
    for (let i = 0; i < this._nodes.length; i += 1) {
      const n = this._nodes[i];
      this._screenCoords[i] = this._projectPoint(n.gx, n.gy, n.gz);
    }

    // 4. 绘制「当前坐标 → 目标坐标」动态建立的超空间测地线通道光弧
    if (this._fromNode && this._toNode) {
      const fi = this._nodes.indexOf(this._fromNode);
      const ti = this._nodes.indexOf(this._toNode);
      if (fi >= 0 && ti >= 0) {
        const p0 = this._screenCoords[fi];
        const p1 = this._screenCoords[ti];
        const mx = (p0.x + p1.x) * 0.5;
        const my = (p0.y + p1.y) * 0.5 - Math.min(72, Math.hypot(p1.x - p0.x, p1.y - p0.y) * 0.22);

        // 底层预测虚线
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = 'rgba(243, 212, 146, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(mx, my, p1.x, p1.y);
        ctx.stroke();
        ctx.restore();

        // 动态推进的炽亮通道光弧
        const prog = smoothstep01(this._channelProgress);
        const steps = 36;
        const maxStep = Math.max(1, Math.floor(steps * prog));
        const grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.55, '#bae6fd');
        grad.addColorStop(1, '#f3d492');

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = this._channelLocked ? 2.6 : 2.2;
        ctx.shadowColor = '#7dd3fc';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        for (let s = 0; s <= maxStep; s += 1) {
          const t = (s / steps);
          const it = 1 - t;
          const x = it * it * p0.x + 2 * it * t * mx + t * t * p1.x;
          const y = it * it * p0.y + 2 * it * t * my + t * t * p1.y;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // 沿通道飞驰的能量脉冲光点
        const pulseT = this._channelLocked ? ((this._elapsed * 0.85) % 1) : prog;
        const ipt = 1 - pulseT;
        const px = ipt * ipt * p0.x + 2 * ipt * pulseT * mx + pulseT * pulseT * p1.x;
        const py = ipt * ipt * p0.y + 2 * ipt * pulseT * my + pulseT * pulseT * p1.y;
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. 绘制所有星系节点与高亮标签
    const pulse = 0.5 + 0.5 * Math.sin(this._elapsed * 4.2);
    for (let i = 0; i < this._nodes.length; i += 1) {
      const n = this._nodes[i];
      const sc = this._screenCoords[i];
      const isFrom = n === this._fromNode;
      const isTo = n === this._toNode;
      const isHover = n === this._hoverNode;

      // 外光晕
      if (isFrom || isTo || isHover) {
        const ringR = (isFrom || isTo ? 12 : 9) + pulse * 3.5;
        ctx.strokeStyle = isTo
          ? 'rgba(243, 212, 146, 0.85)'
          : (isFrom ? 'rgba(56, 189, 248, 0.85)' : 'rgba(226, 232, 240, 0.55)');
        ctx.lineWidth = isTo || isFrom ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 节点恒星核心
      ctx.save();
      ctx.fillStyle = isTo ? '#f3d492' : (isFrom ? '#7dd3fc' : n.starColorCss);
      ctx.shadowColor = isTo ? '#f3d492' : n.accentColorCss;
      ctx.shadowBlur = isTo || isFrom ? 14 : 7;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, isTo || isFrom ? 4.8 : (isHover ? 4.2 : 3.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 星系简称标签
      const shortName = n.name.split('·')[0].trim();
      ctx.font = (isTo || isFrom || isHover)
        ? '600 11.5px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
        : '400 10.5px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isTo
        ? '#fde68a'
        : (isFrom ? '#7dd3fc' : (isHover ? '#f8fafc' : 'rgba(203, 213, 225, 0.78)'));
      ctx.fillText(shortName, sc.x, sc.y + (isTo || isFrom ? 22 : 17));
    }
  }
}

/** 向后兼容轻量代理：无 3D 常驻节点，仅透传交互星图确认弹窗 */
export class WarpCinemaDirector extends WarpCoordinateModal {
  attach() { return this; }
  isActive() { return false; }
  getState() { return { active: false, phase: WARP_PHASES.IDLE, modalOpen: Boolean(this.isOpen?.()) }; }
}
export default WarpCoordinateModal;
