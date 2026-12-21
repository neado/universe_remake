import { skyFamily, skyLabel, skyStops } from './sky-pass.js';

const key = 'atlas.explore.bookmarks.v1';
const terms = text => text.normalize('NFKC').toLowerCase().trim().split(/\s+/);
export function matchesCourse(query, text) {
  const index = terms(text).join(' ');
  return terms(query).every(w => index.includes(w));
}

// Every record points at an existing three-point flight. Anonymous signals
// stay in their own list and are never indexed under the echo's callsign.
export function routeBook(systems, progress) {
  const catalog = new Map();
  for (const system of systems) {
    for (const spec of system.wonders) {
      if (!skyFamily(spec)) continue;
      const label = skyLabel(spec);
      const sector = system.name.split('·')[0].trim();
      const stops = skyStops(spec);
      const text = [spec.name, spec.kind, label, ...stops, system.name, spec.id, system.id].join(' ');
      catalog.set(spec.id, { spec, system, sector, label, stops, index: terms(text).join(' ') });
    }
  }
  const pins = new Set();
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(ids)) for (const id of ids) if (catalog.has(id)) pins.add(id);
  } catch { /* Session-only bookmarks when storage is unavailable. */ }

  function toggle(id) {
    if (!catalog.has(id)) return false;
    if (pins.has(id)) pins.delete(id);
    else pins.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...pins]));
      return true;
    } catch { return false; }
  }

  function read(here, query = '') {
    const words = terms(query);
    const rows = [];
    let found = 0, complete = 0;
    for (const [id, { spec, system, sector, label, index }] of catalog) {
      const mask = progress(id);
      const pinned = pins.has(id);
      if (mask) found++;
      if (mask === 7) complete++;
      if (query ? !words.every(w => index.includes(w)) : !mask && !pinned) continue;
      const local = system.id === here;
      rows.push({
        id, mask, pinned, route: true, systemId: local ? null : system.id,
        name: spec.name, color: spec.color, note: (sector === spec.name ? spec.kind : sector) + ' · ' + label,
        range: local ? '系内' : '系外',
        detail: spec.desc || '自由驾驶靠近，也可以选择穿行航线。',
        action: local ? '穿行天象' : '跨星系穿行',
      });
    }
    const rank = r => r.pinned ? 0 : r.mask && r.mask !== 7 ? 1 : 2;
    rows.sort((a, b) => rank(a) - rank(b) || Number(!!a.systemId) - Number(!!b.systemId));
    return { rows, found, complete, total: catalog.size, saved: pins.size };
  }
  return { read, toggle, has: id => pins.has(id), get: id => catalog.get(id) };
}
