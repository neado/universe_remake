const LABEL_HEIGHT = 28;
const GAP_X = 8;
const GAP_Y = 7;
const MAX_LABEL_WIDTH = 224;
const CANDIDATE_OFFSETS = [
  [0, 0], [0, -34], [0, 34], [-42, -20], [42, -20], [-42, 20], [42, 20],
  [0, -66], [0, 66], [-82, -20], [82, -20], [-82, 20], [82, 20],
  [-42, -54], [42, -54], [-42, 54], [42, 54], [0, -98], [0, 98],
  [-82, -54], [82, -54], [-82, 54], [82, 54], [0, -142], [0, 142], [-142, -20], [142, -20],
];

function textWidth(text) {
  let width = 0;
  for (const char of String(text ?? '')) {
    width += /[\u2E80-\uA4CF\uAC00-\uD7AF\uF900-\uFAFF\uFE10-\uFE6F\uFF00-\uFFEF]/u.test(char) ? 14 : 7.4;
  }
  return width;
}

function markerWidth(marker, viewportWidth) {
  const natural = Math.ceil(textWidth(marker.name) + 38);
  return Math.min(Math.max(64, viewportWidth - 24), MAX_LABEL_WIDTH, Math.max(76, natural));
}

function overlaps(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + GAP_X
    && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + GAP_Y;
}

function hitsCircle(rect, marker) {
  const radius = Math.max(0, Number(marker.keepClearRadius) || 0);
  if (!radius || !Number.isFinite(marker.ax) || !Number.isFinite(marker.ay)) return false;
  const dx = Math.max(Math.abs(marker.ax - rect.x) - rect.w / 2, 0);
  const dy = Math.max(Math.abs(marker.ay - rect.y) - rect.h / 2, 0);
  return dx * dx + dy * dy < radius * radius;
}

/**
 * Place system panorama markers in viewport pixel coordinates.
 * Input marker objects are never mutated; output retains every input field.
 */
export function layoutSystemMarkers(list, width, height) {
  const vw = Math.max(1, Number(width) || 1);
  const vh = Math.max(1, Number(height) || 1);
  const mobile = vw < 600;
  const top = mobile ? 76 : 62;
  const bottom = vh - (mobile ? 114 : 72);
  const ordered = list.map((marker, index) => {
    const ax = Number.isFinite(marker.ax) ? marker.ax : (Number(marker.x) || 0);
    const ay = Number.isFinite(marker.ay) ? marker.ay : (Number(marker.y) || 0);
    const w = markerWidth(marker, vw);
    return {
      marker, index, ax, ay, w, h: LABEL_HEIGHT,
      priority: Number(marker.priority) || 0,
      id: String(marker.id ?? ''),
      preferredX: marker.x ?? ax,
      preferredY: (marker.y ?? ay) - 20,
    };
  });
  ordered.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id) || a.index - b.index);

  const protectedBodies = list.filter(m => m.keepClearRadius > 0);
  const placed = [];
  for (const item of ordered) {
    const candidate = { x: 0, y: 0, w: item.w, h: LABEL_HEIGHT };
    let bestX, bestY;
    let bestCost = Infinity;
    for (let i = 0; i < CANDIDATE_OFFSETS.length; i += 1) {
      let x = item.preferredX + CANDIDATE_OFFSETS[i][0];
      let y = item.preferredY + CANDIDATE_OFFSETS[i][1];
      x = Math.max(item.w / 2 + 12, Math.min(vw - item.w / 2 - 12, x));
      y = Math.max(top + LABEL_HEIGHT / 2, Math.min(bottom - LABEL_HEIGHT / 2, y));
      candidate.x = x;
      candidate.y = y;
      const dx = x - item.preferredX;
      const dy = y - item.preferredY;
      let cost = dx * dx + dy * dy * 1.15 + i * 0.01;
      if (Math.hypot(x - item.ax, y - item.ay) > (mobile ? 148 : 190)) cost += 18000;
      for (const body of protectedBodies) if (hitsCircle(candidate, body)) cost += 60000;
      for (const prior of placed) if (overlaps(candidate, prior)) cost += 100000;
      if (cost < bestCost) { bestCost = cost; bestX = x; bestY = y; }
      if (cost < 100) break;
    }
    const result = { ...item.marker, ax: item.ax, ay: item.ay, x: bestX, y: bestY };
    placed.push({ x: bestX, y: bestY, w: item.w, h: item.h, index: item.index, result });
  }
  const byIndex = new Array(list.length);
  for (const entry of placed) byIndex[entry.index] = entry.result;
  return byIndex;
}
