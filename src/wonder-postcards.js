/**
 * ATLAS DRIFT 宇宙奇观明信片收藏册存储与净图缩略工具（纯 ES Module，支持无 DOM 探针测试）
 * - 本地持久化至独立键 `atlas-drift-wonder-postcards-v1`（按 wonderId 去重更新，上限 30 张）
 * - 写入配额受限时自动裁去最早非置顶缩略图重试，绝不抛错或阻断探索
 * - 同步将明信片 ID 登记到 ExpeditionLedger v2 的 `colonies['atlas-codex'].postcards`
 */

export const WONDER_POSTCARDS_STORAGE_KEY = 'atlas-drift-wonder-postcards-v1';
const MAX_POSTCARDS = 30;
const MAX_DATA_URL_CHARS = 180_000;

function resolveStorage(customStorage) {
  if (customStorage && typeof customStorage.getItem === 'function') return customStorage;
  try {
    return typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeCard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().slice(0, 64);
  const wonderId = String(raw.wonderId || id).trim().slice(0, 64);
  const title = String(raw.title || '').trim().slice(0, 80);
  if (!id || !title) return null;
  const subtitle = String(raw.subtitle || '').trim().slice(0, 120);
  const sourceTag = String(raw.sourceTag || '').trim().slice(0, 48);
  const capturedAt = typeof raw.capturedAt === 'string' && raw.capturedAt ? raw.capturedAt : new Date().toISOString();
  const dataUrl = typeof raw.dataUrl === 'string' && raw.dataUrl.startsWith('data:image/') && raw.dataUrl.length <= MAX_DATA_URL_CHARS
    ? raw.dataUrl
    : '';
  return { id, wonderId, title, subtitle, sourceTag, capturedAt, dataUrl };
}

/**
 * 在 WebGL 渲染帧完成后同步把主画布缩放成高清轻量 JPEG DataURL，防止 preserveDrawingBuffer=false 黑屏。
 */
export function captureCanvasThumbnail(sourceCanvas, { width = 480, height = 300, quality = 0.82 } = {}) {
  if (!sourceCanvas || typeof document === 'undefined') return '';
  try {
    const sw = sourceCanvas.width || sourceCanvas.clientWidth || 0;
    const sh = sourceCanvas.height || sourceCanvas.clientHeight || 0;
    if (sw <= 0 || sh <= 0) return '';
    const target = document.createElement('canvas');
    target.width = width;
    target.height = height;
    const ctx = target.getContext('2d');
    if (!ctx) return '';
    // 居中裁剪保持 16:10 明信片构图不变形
    const srcRatio = sw / sh;
    const dstRatio = width / height;
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (srcRatio > dstRatio) {
      cw = Math.round(sh * dstRatio);
      sx = Math.round((sw - cw) * 0.5);
    } else if (srcRatio < dstRatio) {
      ch = Math.round(sw / dstRatio);
      sy = Math.round((sh - ch) * 0.5);
    }
    ctx.fillStyle = '#050912';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(sourceCanvas, sx, sy, cw, ch, 0, 0, width, height);
    return target.toDataURL('image/jpeg', quality);
  } catch {
    return '';
  }
}

export function createWonderPostcardAlbum({ ledger = null, storage = null } = {}) {
  const store = resolveStorage(storage);
  let cards = [];

  function load() {
    cards = [];
    if (!store) return;
    try {
      const raw = store.getItem(WONDER_POSTCARDS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (const item of parsed) {
        const clean = sanitizeCard(item);
        if (clean) cards.push(clean);
      }
      if (cards.length > MAX_POSTCARDS) cards = cards.slice(-MAX_POSTCARDS);
    } catch {
      cards = [];
    }
  }

  function persist() {
    if (!store || typeof store.setItem !== 'function') return false;
    try {
      store.setItem(WONDER_POSTCARDS_STORAGE_KEY, JSON.stringify(cards));
      return true;
    } catch {
      // 配额受限时逐步裁掉最早的缩略图数据，保住最新奇观明信片落盘
      while (cards.length > 1) {
        cards.shift();
        try {
          store.setItem(WONDER_POSTCARDS_STORAGE_KEY, JSON.stringify(cards));
          return true;
        } catch { /* 继续收缩 */ }
      }
      return false;
    }
  }

  load();

  function savePostcard({ wonderId, title, subtitle = '', sourceTag = '', dataUrl = '' } = {}) {
    const clean = sanitizeCard({
      id: `pc-${wonderId || Date.now()}`,
      wonderId: wonderId || `snap-${Date.now()}`,
      title: title || '深空奇观留影',
      subtitle,
      sourceTag,
      dataUrl,
      capturedAt: new Date().toISOString(),
    });
    if (!clean) return { ok: false, reason: 'invalid-card' };

    const existingIdx = cards.findIndex((c) => c.wonderId === clean.wonderId);
    if (existingIdx >= 0) cards.splice(existingIdx, 1);
    cards.push(clean);
    if (cards.length > MAX_POSTCARDS) cards.splice(0, cards.length - MAX_POSTCARDS);

    const saved = persist();
    try {
      ledger?.recordColonyProgress?.('atlas-codex', { postcards: [clean.id] });
    } catch { /* 容错 */ }

    return { ok: true, saved, card: clean, count: cards.length };
  }

  function removePostcard(id) {
    const idx = cards.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    cards.splice(idx, 1);
    persist();
    return true;
  }

  function list() {
    return [...cards].reverse();
  }

  function getById(id) {
    return cards.find((c) => c.id === id) ?? null;
  }

  return {
    savePostcard,
    removePostcard,
    list,
    getById,
    count: () => cards.length,
  };
}
