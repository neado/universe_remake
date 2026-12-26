/**
 * 宇宙观光纪念档案、印章图鉴、星际明信片快门与自动巡礼调度器（Sightseeing Manager）
 *
 * 纯 ES Module，零外部依赖，完整兼容 file:// 离线运行（localStorage 失败自动降级内存兜底）。
 */

import { HOMEPORT_COLONY_ID, sanitizeSightseeingStamps, SIGHTSEEING_STAMPS_KEY } from '../save-bridge.js';

export const STAMP_CATALOG = [
  // ── 帝国母港环轨奇观印章（6 枚，与 RING_LANDMARKS 对齐）──
  {
    id: 'mass-driver',
    category: 'ring',
    title: '电磁质量投射器',
    subtitle: '白玉电磁加速导轨与香槟金脉冲光环',
    region: '帝国生态母港 · 0° 环段',
    icon: '⚡',
    accentColor: '#f3d492',
  },
  {
    id: 'weather-tower',
    category: 'ring',
    title: '科里奥利大气集水塔',
    subtitle: '三联白玉冷凝塔与冰蓝人工降雨光幕',
    region: '帝国生态母港 · 60° 环段',
    icon: '🌀',
    accentColor: '#7dd3fc',
  },
  {
    id: 'solar-mirrors',
    category: 'ring',
    title: '轨道采光折射镜阵',
    subtitle: '高悬七面六边形白玉金边反射镜阵',
    region: '帝国生态母港 · 120° 环段',
    icon: '☀️',
    accentColor: '#fde68a',
  },
  {
    id: 'floating-islands',
    category: 'ring',
    title: '反重力磁约束浮空岛群',
    subtitle: '三座倒锥白玉基座托起翡翠生态绿洲',
    region: '帝国生态母港 · 180° 环段',
    icon: '🏝️',
    accentColor: '#6ee7b7',
  },
  {
    id: 'space-elevator',
    category: 'ring',
    title: '环心零重力太空电梯',
    subtitle: '260 单位碳纳米管缆索与激光传能光柱',
    region: '帝国生态母港 · 240° 环段',
    icon: '🗼',
    accentColor: '#93c5fd',
  },
  {
    id: 'aurora-curtain',
    category: 'ring',
    title: '人造磁层极光发生器',
    subtitle: '双联对称白玉磁极塔与翡翠冰蓝极光帷幕',
    region: '帝国生态母港 · 300° 环段',
    icon: '🌌',
    accentColor: '#5eead4',
  },

  // ── 全星系地标印章（11 枚，覆盖全部 11 大星系）──
  {
    id: 'imperial-core',
    category: 'system',
    title: '帝国生态母港星域',
    subtitle: '28,000 × 2,800 km 活体生态巨环与蓝白主星',
    region: '核心星区 · 0.0 LY',
    icon: '🏛️',
    accentColor: '#f3d492',
  },
  {
    id: 'carina-pillars',
    category: 'system',
    title: '船底座 · 虚构蓝巨星域',
    subtitle: '蓝白亚巨星、尘柱主题与带环气态巨星',
    region: '船底座悬臂 · 118.4 LY（设定）',
    icon: '🪐',
    accentColor: '#fbbf24',
  },
  {
    id: 'gargantua-bh',
    category: 'system',
    title: '卡冈图雅克尔黑洞',
    subtitle: '引力透镜光环与相对论多普勒吸积盘',
    region: '深空引力奇点 · 14,200 LY',
    icon: '🕳️',
    accentColor: '#fb923c',
  },
  {
    id: 'dyson-horizon',
    category: 'system',
    title: '戴森视界双弧阵列',
    subtitle: '四组错层采能弧与恒星极向羽流',
    region: '天鹅座外缘 · 3,840 LY',
    icon: '💠',
    accentColor: '#67e8f9',
  },
  {
    id: 'cygnus-binary',
    category: 'system',
    title: '天鹅座密近红蓝双星',
    subtitle: '炽烈洛希瓣物质吸积桥与双星引力舞',
    region: '天鹅座星团 · 2,160 LY',
    icon: '✨',
    accentColor: '#f472b6',
  },
  {
    id: 'ancient-gate',
    category: 'system',
    title: '猎户座远古双生圣门',
    subtitle: '24 分节白玉圣环与亚空间虫洞事件门面',
    region: '猎户座前哨 · 1,344 LY',
    icon: '⛩️',
    accentColor: '#a78bfa',
  },
  {
    id: 'arrakis-dune',
    category: 'system',
    title: '阿拉基斯沙丘星域',
    subtitle: '赤铁大峡谷星环与瑞利绯红黄昏晨昏线',
    region: '老人星象限 · 310 LY',
    icon: '🏜️',
    accentColor: '#f59e0b',
  },
  {
    id: 'vela-pulsar',
    category: 'system',
    title: '船帆座中子脉冲星',
    subtitle: '相对论双极喷流与周期约 89 毫秒的脉冲信号',
    region: '船帆座超新星遗迹 · 936 LY',
    icon: '💫',
    accentColor: '#38bdf8',
  },
  {
    id: 'betelgeuse-supergiant',
    category: 'system',
    title: '参宿四红超巨星域',
    subtitle: '沸腾巨型对流日冕与赤焰热木星尘埃壳层',
    region: '猎户座右肩 · 548.0 LY',
    icon: '🔴',
    accentColor: '#f97316',
  },
  {
    id: 'trappist-seven',
    category: 'system',
    title: 'TRAPPIST-1 共振七星系',
    subtitle: '超冷红矮星与七颗精密共振类地行星链',
    region: '宝瓶座近邻 · 40.66 LY',
    icon: '🌍',
    accentColor: '#fb7185',
  },
  {
    id: 'kepler-oceanica',
    category: 'system',
    title: '开普勒-22b 海洋世界',
    subtitle: '宜居带全球深海超级地球与赫利俄斯带环巨星',
    region: '天鹅座宜居带 · 635.0 LY',
    icon: '🌊',
    accentColor: '#0ea5e9',
  },
];

const STAMP_MAP = new Map(STAMP_CATALOG.map((s) => [s.id, s]));

// 兼容 RING_LANDMARKS 原始 ID 自动映射到环轨印章 ID
const STAMP_ID_ALIAS = {
  'coriolis-condenser': 'weather-tower',
  'solar-mirror-array': 'solar-mirrors',
  'antigrav-archipelago': 'floating-islands',
  'space-elevator-tether': 'space-elevator',
  'magnetosphere-aurora': 'aurora-curtain',
};

function resolveStampId(rawId) {
  if (!rawId) return null;
  const id = STAMP_ID_ALIAS[rawId] || rawId;
  return STAMP_MAP.has(id) ? id : null;
}

function formatTimestamp(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function safeReadStorage(key, ledger) {
  let raw;
  try {
    raw = (ledger ? ledger.storage : globalThis.localStorage)?.getItem(key);
  } catch {
    return null;
  }
  if (raw == null) return null;
  // Pass malformed JSON to the sanitizer as an invalid value. An absent or
  // inaccessible key is distinct and must not trigger a repair write.
  try { return JSON.parse(raw); } catch { return raw; }
}

function safeWriteStorage(key, value, ledger) {
  try {
    const storage = ledger ? ledger.storage : globalThis.localStorage;
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export class SightseeingArchive {
  constructor({ storageKey = SIGHTSEEING_STAMPS_KEY, maxPhotos = 24, ledger = null } = {}) {
    this.ledger = ledger;
    this.persistent = false;
    this.storageKey = storageKey;
    this.maxPhotos = Math.max(1, Number(maxPhotos) || 24);
    this._unlocked = new Map();
    this.photos = [];
    this._photoSeq = 0;

    this._loadStamps();
  }

  _loadStamps() {
    const saved = safeReadStorage(this.storageKey, this.ledger);
    const { stamps, repaired } = sanitizeSightseeingStamps(saved);
    for (const [rawId, entry] of Object.entries(stamps)) {
      const id = resolveStampId(rawId);
      if (!id || !entry) continue;
      this._unlocked.set(id, {
        unlockedAt: entry.unlockedAt,
        meta: entry.meta || null,
      });
    }
    this.persistent = Boolean(saved && !repaired);
    if (!this.ledger) return;
    const known = new Set((this.ledger.state.colonies[HOMEPORT_COLONY_ID]?.postcards ?? []).map(resolveStampId));
    // Older landmark aliases may point to a stamp already credited under its canonical ID.
    const extra = [...this._unlocked.keys()].filter(id => !known.has(id));
    if (extra.length) this.ledger.recordColonyProgress(HOMEPORT_COLONY_ID,
      { postcards: extra, reputationDelta: 10 * extra.length });
    let restored = false;
    for (const id of known) {
      if (!id || this._unlocked.has(id)) continue;
      this._unlocked.set(id, { unlockedAt: 0, meta: null });
      restored = true;
    }
    if (restored || (repaired && this.ledger.persistent) || extra.length) this._persistStamps();
    this.persistent ||= this.ledger.persistent;
  }

  _persistStamps() {
    const payload = {};
    for (const [id, entry] of this._unlocked.entries()) {
      payload[id] = entry;
    }
    this.persistent = safeWriteStorage(this.storageKey, payload, this.ledger) || Boolean(this.ledger?.persistent);
  }

  unlockStamp(rawId, meta = null) {
    const id = resolveStampId(rawId);
    const totalCount = STAMP_CATALOG.length;
    if (!id) {
      return {
        stamp: null,
        newlyUnlocked: false,
        unlockedCount: this._unlocked.size,
        totalCount,
      };
    }

    const base = STAMP_MAP.get(id);
    let newlyUnlocked = false;
    let record = this._unlocked.get(id);
    if (!record) {
      newlyUnlocked = true;
      record = {
        unlockedAt: Date.now(),
        meta: meta || null,
      };
      this._unlocked.set(id, record);
      this.ledger?.recordColonyProgress(HOMEPORT_COLONY_ID, { postcards: [id], reputationDelta: 10 });
      this._persistStamps();
    }

    return {
      stamp: {
        ...base,
        unlocked: true,
        unlockedAt: record.unlockedAt,
        meta: record.meta,
      },
      newlyUnlocked,
      unlockedCount: this._unlocked.size,
      totalCount,
    };
  }

  getStamps() {
    return STAMP_CATALOG.map((base) => {
      const rec = this._unlocked.get(base.id);
      return {
        ...base,
        unlocked: Boolean(rec),
        unlockedAt: rec ? rec.unlockedAt : null,
        meta: rec ? rec.meta : null,
      };
    });
  }

  getStats() {
    return {
      unlockedCount: this._unlocked.size,
      totalCount: STAMP_CATALOG.length,
    };
  }

  capturePostcard(
    sourceCanvas,
    { title = '', subtitle = '', systemName = '', coordText = '', stampId = null } = {}
  ) {
    if (!sourceCanvas || typeof document === 'undefined') {
      return { photo: null, stampResult: stampId ? this.unlockStamp(stampId) : null };
    }

    const srcW = sourceCanvas.width || sourceCanvas.clientWidth || 1280;
    const srcH = sourceCanvas.height || sourceCanvas.clientHeight || 720;
    const scale = srcW > 1280 ? 1280 / srcW : 1;
    const w = Math.max(320, Math.round(srcW * scale));
    const h = Math.max(180, Math.round(srcH * scale));

    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');

    // 1. 绘制源画面当前帧
    ctx.drawImage(sourceCanvas, 0, 0, w, h);

    // 2. 极简电影暗角（径向暗角）
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.46,
      Math.min(w, h) * 0.34,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.58
    );
    vignette.addColorStop(0, 'rgba(4, 8, 18, 0)');
    vignette.addColorStop(0.75, 'rgba(4, 8, 18, 0.16)');
    vignette.addColorStop(1, 'rgba(4, 8, 18, 0.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    // 3. 底部半透明曜石玻璃信息条
    const pad = Math.round(Math.max(16, w * 0.02));
    const barH = Math.round(Math.max(76, h * 0.145));
    const barY = h - barH;
    const barGrad = ctx.createLinearGradient(0, barY, 0, h);
    barGrad.addColorStop(0, 'rgba(8, 14, 26, 0.72)');
    barGrad.addColorStop(1, 'rgba(5, 10, 20, 0.90)');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, barY, w, barH);

    // 信息条顶部香槟金细分隔线
    ctx.strokeStyle = 'rgba(243, 212, 146, 0.48)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, barY + 0.5);
    ctx.lineTo(w - pad, barY + 0.5);
    ctx.stroke();

    // 4. 香槟金细边框 + 四角 L 形星图角标
    const frameInset = Math.round(Math.max(10, w * 0.012));
    ctx.strokeStyle = 'rgba(243, 212, 146, 0.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      frameInset + 0.5,
      frameInset + 0.5,
      w - frameInset * 2 - 1,
      h - frameInset * 2 - 1
    );

    const cornerLen = Math.round(Math.max(14, w * 0.018));
    ctx.strokeStyle = 'rgba(243, 212, 146, 0.88)';
    ctx.lineWidth = 2;
    const corners = [
      [frameInset, frameInset, 1, 1],
      [w - frameInset, frameInset, -1, 1],
      [frameInset, h - frameInset, 1, -1],
      [w - frameInset, h - frameInset, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * cornerLen, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * cornerLen);
      ctx.stroke();
    }

    // 5. 左侧：星系/景点名与副标题
    const now = Date.now();
    const displayTitle = title || systemName || 'ATLAS DRIFT 深空奇观';
    const displaySub = [subtitle, systemName && title && systemName !== title ? systemName : '', coordText]
      .filter(Boolean)
      .join('  ·  ');

    const titleSize = Math.round(Math.max(18, Math.min(28, w * 0.022)));
    const subSize = Math.round(Math.max(12, Math.min(16, w * 0.0125)));
    const textX = pad + 10;
    const textBaseY = barY + Math.round(barH * 0.44);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 ${titleSize}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.fillText(displayTitle, textX, textBaseY, w * 0.58);

    if (displaySub) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.font = `400 ${subSize}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.fillText(displaySub, textX, barY + Math.round(barH * 0.74), w * 0.62);
    }

    // 6. 右侧：「ATLAS DRIFT // 宇宙观光纪念」印章徽记与时间戳
    const rightX = w - pad - 10;
    const badgeR = Math.round(Math.max(16, Math.min(22, barH * 0.25)));
    const badgeCx = rightX - badgeR;
    const badgeCy = barY + Math.round(barH * 0.5);

    // 香槟金双环星徽
    ctx.save();
    ctx.strokeStyle = 'rgba(243, 212, 146, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 232, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, badgeR * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // 中心星芒
    ctx.fillStyle = '#f3d492';
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const metaRightX = badgeCx - badgeR - 12;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f3d492';
    ctx.font = `600 ${Math.max(11, Math.round(subSize * 0.92))}px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
    const metaWidth = Math.max(0,metaRightX - textX - w * 0.62 - 8);
    if (metaWidth >= 82) ctx.fillText(metaWidth < 180 ? 'ATLAS DRIFT' : 'ATLAS DRIFT // 宇宙观光纪念',
      metaRightX, barY + Math.round(barH * 0.40),metaWidth);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    ctx.font = `400 ${Math.max(10, Math.round(subSize * 0.85))}px Consolas, "Courier New", monospace`;
    if (metaWidth >= 82) ctx.fillText(formatTimestamp(now), metaRightX, barY + Math.round(barH * 0.72),metaWidth);

    // 导出 DataURL（优先 JPEG 减小内存占用，失败回退 PNG）
    let dataUrl = '';
    try {
      dataUrl = offscreen.toDataURL('image/jpeg', 0.92);
    } catch {
      dataUrl = offscreen.toDataURL('image/png');
    }

    if (!dataUrl.startsWith('data:image/')) return {photo:null,stampResult:null};
    this._photoSeq += 1;
    const photo = {
      id: `postcard-${now}-${this._photoSeq}`,
      dataUrl,
      width: w,
      height: h,
      title: displayTitle,
      subtitle,
      systemName,
      coordText,
      stampId: resolveStampId(stampId),
      createdAt: now,
    };

    this.photos.unshift(photo);
    if (this.photos.length > this.maxPhotos) {
      this.photos.length = this.maxPhotos;
    }

    const stampResult = stampId
      ? this.unlockStamp(stampId, { title: displayTitle, systemName, photoId: photo.id })
      : null;

    return { photo, stampResult };
  }

  getPhotos() {
    return this.photos.slice();
  }

  restorePhotos(saved) {
    // A photo taken during the asynchronous read stays at the front.
    const ids = new Set(this.photos.map(p => p.id));
    this.photos = this.photos.concat(saved.filter(p => !ids.has(p.id))).slice(0,this.maxPhotos);
  }

  deletePhoto(photoId) {
    const idx = this.photos.findIndex((p) => p.id === photoId);
    if (idx === -1) return false;
    this.photos.splice(idx, 1);
    return true;
  }

  downloadPhoto(photoId) {
    const photo = this.photos.find((p) => p.id === photoId);
    if (!photo || !photo.dataUrl || typeof document === 'undefined') return false;
    const ext = photo.dataUrl.startsWith('data:image/png') ? 'png' : 'jpg';
    const safeTitle = (photo.title || 'postcard')
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .slice(0, 32);
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = `atlas-drift-${safeTitle}-${photo.createdAt}.${ext}`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  }
}

/**
 * 计算自动巡礼目标排序权重：恒星 (0) → 奇观/巨构 (1) → 行星 (2) → 卫星/空间站/彗星 (3)
 */
function getTourTargetPriority(target) {
  if (!target) return 99;
  if (target.isStarAnchor || target.isBlackHole || target.id === 'bh-core' || target.isPulsar) {
    return 0;
  }
  if (target.isDysonAnchor || target.isGate || target.isElysanthem || target.isHomeportRing) {
    return 1;
  }
  if (target.planetType && target.planetType !== 'moon') {
    return 2;
  }
  return 3;
}

export class AutoTourScheduler {
  constructor({ getTargets, onVisitTarget, onStatusChange, durationSec = 12 } = {}) {
    this._getTargets = typeof getTargets === 'function' ? getTargets : () => [];
    this._onVisitTarget = typeof onVisitTarget === 'function' ? onVisitTarget : null;
    this._onStatusChange = typeof onStatusChange === 'function' ? onStatusChange : null;
    this.durationSec = Math.max(2, Number(durationSec) || 12);

    this.active = false;
    this.paused = false;
    this.index = 0;
    this.targets = [];
    this.remainingSec = this.durationSec;
  }

  _emitStatus() {
    if (this._onStatusChange) {
      this._onStatusChange(this.getState());
    }
  }

  _visitCurrent() {
    if (!this.targets.length) return null;
    const target = this.targets[this.index] || null;
    this.remainingSec = this.durationSec;
    if (target && this._onVisitTarget) {
      this._onVisitTarget(target, this.index, this.targets.length);
    }
    this._emitStatus();
    return target;
  }

  start() {
    const raw = this._getTargets() || [];
    const filtered = [];
    for (let i = 0; i < raw.length; i += 1) {
      const t = raw[i];
      if (!t || t.isAsteroidBelt) continue;
      filtered.push({ target: t, order: i, prio: getTourTargetPriority(t) });
    }
    filtered.sort((a, b) => (a.prio !== b.prio ? a.prio - b.prio : a.order - b.order));
    this.targets = filtered.map((item) => item.target);

    if (this.targets.length === 0) {
      this.active = false;
      this.paused = false;
      this.index = 0;
      this.remainingSec = this.durationSec;
      this._emitStatus();
      return this.getState();
    }

    this.active = true;
    this.paused = false;
    this.index = 0;
    this._visitCurrent();
    return this.getState();
  }

  stop() {
    this.active = false;
    this.paused = false;
    this.remainingSec = this.durationSec;
    this._emitStatus();
    return this.getState();
  }

  togglePause() {
    if (!this.active) return false;
    this.paused = !this.paused;
    this._emitStatus();
    return this.paused;
  }

  next() {
    if (!this.active || !this.targets.length) return null;
    this.index = (this.index + 1) % this.targets.length;
    return this._visitCurrent();
  }

  prev() {
    if (!this.active || !this.targets.length) return null;
    this.index = (this.index - 1 + this.targets.length) % this.targets.length;
    return this._visitCurrent();
  }

  tick(dt) {
    if (!this.active || this.paused || !this.targets.length) return;
    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.25);
    this.remainingSec -= safeDt;
    if (this.remainingSec <= 0) {
      this.next();
    }
  }

  getState() {
    const total = this.targets.length;
    const currentTarget = this.active && total > 0 ? this.targets[this.index] || null : null;
    return {
      active: this.active,
      paused: this.paused,
      index: this.index,
      total,
      currentTarget,
      remainingSec: Math.max(0, Math.round(this.remainingSec * 10) / 10),
      durationSec: this.durationSec,
    };
  }
}
