import { companionLabel } from './data/companion-label.js';
import { NEARBY_STARS_26LY } from './data/observational-catalog.js';
import { ATLAS_SYSTEMS, destinationSystemId } from './data/atlas-systems.js';
import { ORION_ARM_LANDMARKS } from './scene/orion-arm.js';
import { MILKY_WAY_EXPLORE_SYSTEMS } from './scene/milky-way-extras.js';

const SCALE_NAMES = [
  ['宇宙网', '可观测宇宙', '宇宙'],
  ['巨引源', 'Great Attractor'],
  ['拉尼亚凯亚', '拉尼亚凯亚超星系团', 'Laniakea'],
  ['本超星系团', '室女座超星系团', 'Local Supercluster'],
  ['本星系群', 'Local Group'],
  ['银河系', 'Milky Way'],
  ['太阳邻域', '本地恒星', 'Solar Neighborhood'],
  ['恒星系', '系外行星系统', 'Star System'],
  ['太阳系', 'Solar System', 'Sol'],
  ['行星地表', '行星表面', 'Planet Surface'],
  ['猎户臂', '猎户座旋臂', 'Orion Arm'],
];

const BODY_ZH = Object.freeze({
  mercury: '水星', venus: '金星', earth: '地球', moon: '月球', mars: '火星',
  phobos: '火卫一', deimos: '火卫二', jupiter: '木星', io: '木卫一', europa: '木卫二',
  ganymede: '木卫三', callisto: '木卫四', saturn: '土星', mimas: '土卫一', enceladus: '土卫二',
  tethys: '土卫三', dione: '土卫四', rhea: '土卫五', titan: '土卫六', hyperion: '土卫七',
  iapetus: '土卫八', uranus: '天王星', miranda: '天卫五', ariel: '天卫一', umbriel: '天卫二',
  titania: '天卫三', oberon: '天卫四', neptune: '海王星', proteus: '海卫八', triton: '海卫一', nereid: '海卫二',
});

function unique(values) {
  return [...new Set(values.flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => value !== undefined && value !== null && String(value).trim())
    .map(value => String(value).trim()))];
}

function item(key, name, subtitle, scale, fields = {}, aliases = [], detail) {
  return {
    key: String(key), name: String(name ?? key), subtitle: String(subtitle ?? ''), scale,
    ...fields,
    ...(unique(aliases).length ? { aliases: unique(aliases) } : {}),
    ...(detail ? { detail } : {}),
  };
}

// Older discoveries store the old planet subtitle. Correct the view only.
export function destinationSubtitle(entry) {
  const label = entry.scale === 7 && !entry.moonId && companionLabel(entry.systemId, entry.bodyId);
  return label && typeof entry.subtitle === 'string'
    ? entry.subtitle.replace(/ · 行星$/, ' · ' + label.kind) : entry.subtitle;
}

function systemEntries(system) {
  const systemId = destinationSystemId(system);
  const scale = system.isSol ? 8 : 7;
  const baseAliases = unique([system.shortName, system.name, system.star?.name, system.badge, system.region]);
  const entries = [item(
    `system:${systemId}`, system.shortName ?? system.name, system.region ?? system.summary ?? '恒星系', scale,
    { systemId }, baseAliases, system.summary,
  )];
  for (const body of system.planets ?? []) {
    const label = companionLabel(systemId, body.id);
    const bodyAliases = unique([BODY_ZH[body.id], body.name, body.id, label?.aliases ?? [body.kind, body.material]]);
    entries.push(item(
      `body:${systemId}:${body.id}`, BODY_ZH[body.id] ? BODY_ZH[body.id] + ' ' + body.name : body.name,
      system.isSol ? '太阳系 · ' + ({ terrestrial: '类地行星', 'gas-giant': '气态巨行星', 'ice-giant': '冰巨行星' }[body.kind] ?? '行星') : `${system.shortName ?? system.name} · ${label?.kind ?? '行星'}`, scale,
      { systemId, bodyId: body.id }, bodyAliases,
      [body.atmosphere, Number.isFinite(body.temperatureC) ? `${body.temperatureC} °C` : null].filter(Boolean).join(' · '),
    ));
    for (const moon of body.moons ?? []) {
      entries.push(item(
        `moon:${systemId}:${moon.id}`, BODY_ZH[moon.id] ? BODY_ZH[moon.id] + ' ' + moon.name : moon.name, `${body.name} 的卫星 · ${system.shortName ?? system.name}`, scale,
        { systemId, bodyId: body.id, moonId: moon.id }, [BODY_ZH[moon.id], moon.id, body.name, body.id],
      ));
    }
  }
  return entries;
}

/** Build navigable destinations from the same catalogs used by the atlas. */
export function createDestinations(galaxy = []) {
  const entries = SCALE_NAMES.map((aliases, scale) => item(
    `scale:${scale}`, aliases[0], `宇宙层级 · ${String(scale).padStart(2, '0')}`, scale, {}, aliases.slice(1),
  ));

  // The 6,200 generated records are selectable on the Milky Way map.
  for (const star of galaxy ?? []) {
    if (!star?.id) continue;
    entries.push(item(`star:${star.id}`, star.name ?? star.id, star.region ?? star.starType ?? '银河系程序恒星', 5,
      { systemId: star.id }, [star.id, star.name, star.spectralClass, star.starType, star.region, star.arm],
      star.spectralClass ? `${star.spectralClass} · ${star.starType ?? '恒星'}` : star.starType));
  }

  for (const star of NEARBY_STARS_26LY) {
    const name = star.id === 'sol' ? 'Sol' : `${star.nameZh} (${star.nameEn})`;
    entries.push(item(`nearby:${star.id}`, name, star.distanceLy != null ? `${star.distanceLy} 光年 · 太阳邻域` : '太阳邻域恒星', 6,
      { systemId: star.id }, [star.id, star.nameZh, star.nameEn, '太阳邻域']));
  }

  for (const wonder of MILKY_WAY_EXPLORE_SYSTEMS) {
    entries.push(item(`milky-way:${wonder.id}`, wonder.shortName ?? wonder.name, `${wonder.arm ?? '银河系'} · 银河系探索星域`, 5,
      { systemId: wonder.id }, [wonder.id, wonder.name, wonder.shortName, wonder.kind, wonder.arm, wonder.desc], wonder.desc));
  }

  for (const landmark of ORION_ARM_LANDMARKS) {
    entries.push(item(`landmark:${landmark.id}`, landmark.label, landmark.sub, 10,
      { systemId: landmark.id, landmarkId: landmark.id }, [landmark.id, landmark.label, landmark.sub, landmark.kind]));
  }

  for (const system of ATLAS_SYSTEMS) entries.push(...systemEntries(system));

  // Surface entry is a separate scale destination; the body target remains Earth by default.
  entries.push(item('surface:earth', '地球地表', '地球 · 行星地表', 9,
    { systemId: 'sol', bodyId: 'earth' }, ['Earth surface', '地表', '地球表面']));
  return entries;
}

function normalize(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase().replace(/[\s\p{P}\p{S}_-]+/gu, ' ').trim();
}

function customNamesFor(names, entry) {
  const keys = [entry.key, entry.systemId, entry.bodyId, entry.moonId, entry.landmarkId].filter(Boolean);
  const result = [];
  for (const key of keys) {
    const value = names instanceof Map ? names.get(key) : names?.[key];
    if (value != null) result.push(...(Array.isArray(value) ? value : [value]));
  }
  return unique(result);
}

const normalizedFields = new WeakMap();
function fieldsFor(entry) {
  if (!normalizedFields.has(entry)) {
    const values = [entry.name, entry.subtitle, ...(entry.aliases ?? []), entry.key, entry.systemId, entry.bodyId, entry.moonId, entry.landmarkId];
    normalizedFields.set(entry, [...new Set(values.filter(Boolean).map(normalize))]);
  }
  return normalizedFields.get(entry);
}

function scoreField(query, field, exactScore, prefixScore, containsScore) {
  if (!field) return 0;
  if (field === query) return exactScore;
  if (field.startsWith(query)) return prefixScore;
  if (field.includes(query)) return containsScore;
  return 0;
}

/** Search by display names, aliases, IDs, and optional user-defined names. */
export function searchDestinations(entries, query, names = {}, limit = 18) {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery || !Array.isArray(entries)) return [];
  const queryWords = normalizedQuery.split(' ').filter(Boolean);
  const ranked = [];
  const renamed = names instanceof Map ? names.size : Object.keys(names ?? {}).length;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const base = fieldsFor(entry);
    const fields = renamed ? base.concat(customNamesFor(names, entry).map(normalize)) : base;
    let score = 0;
    for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex += 1) {
      const value = fields[fieldIndex];
      const nameField = fieldIndex === 0;
      score = Math.max(score, scoreField(normalizedQuery, value,
        nameField ? 1200 : 1000, nameField ? 900 : 760, nameField ? 680 : 540));
      if (queryWords.length > 1 && queryWords.every(word => value.includes(word))) {
        score = Math.max(score, nameField ? 640 : 500);
      }
    }
    if (score) ranked.push({ entry, score, index });
  }
  const requested = Number.isFinite(Number(limit)) ? Math.max(0, Math.floor(Number(limit))) : 18;
  return ranked.sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, requested).map(({ entry }) => entry);
}
