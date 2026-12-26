import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';

// The existing atlas presets keep their own planets and observation models.
// These five sectors previously fell through to the random-system generator.
const branches = new Map([
  ['imperial-core', ['CORE', '帝国核心', '科幻设定 · 帝国母港']],
  ['ancient-gate', ['ORI', '远古星门', '科幻设定 · 猎户座']],
  ['arrakis-dune', ['DUNE', '阿拉基斯', '科幻设定 · 沙丘星域']],
  ['betelgeuse-supergiant', ['Bet', '参宿四', '真实恒星 · 行星为虚构']],
  ['kepler-oceanica', ['K-22', 'Kepler-22', '真实恒星 · 海洋与其他行星为设定']],
]);

// Readable atlas units, not measured radii or orbital elements. In particular,
// the inhabited world is outside the lava orbit even though the tour starts there.
// [orbit, radius, eccentricity, inclination, ascending node, periapsis]
const layout = {
  'imp-inner-lava':[23,1.16,.041,3,22,126], 'imp-ecum':[46,2.04,.018,1,117,84],
  'imp-desert':[72,1.52,.061,4,62,175], 'imp-gas':[121,4.85,.035,2,178,49],
  'imp-icegiant':[178,3.27,.054,6,44,263],
  'ori-desert':[36,1.93,.08,8,58,112], 'ori-ice':[68,1.64,.11,4,122,86],
  'ori-gas':[141,5.18,.048,6,145,34], 'ori-icegiant':[202,3.42,.058,11,64,248],
  'arr-lava':[22,1.1,.07,4,35,86], 'arr-desert':[48,2.14,.046,2,98,11],
  'arr-toxic':[70,1.67,.082,5,239,39], 'arr-gas':[109,4.25,.034,2,164,133],
  'arr-ice':[151,1.17,.16,9,59,237],
  'bet-hotjup':[40,5.12,.074,8,49,38], 'bet-carbon':[78,1.94,.12,15,24,284],
  'bet-icegiant':[158,3.71,.14,13,11,169],
  'kep-lava':[26,1.19,.037,2,16,27], 'kep-22b':[51,2.32,.021,1,64,81],
  'kep-desert':[68,1.53,.052,3,140,54], 'kep-gas':[119,4.67,.042,2,157,208],
  'kep-icegiant':[183,3.14,.072,6,188,154],
};
const rings = {
  'imp-gas':[1.30,2.30,0xd2b594], 'ori-gas':[1.23,1.95,0x9eb6d3],
  'arr-desert':[1.35,2.42,0xe1ad77], 'arr-gas':[1.42,2.12,0xcead8b],
  'kep-gas':[1.33,2.17,0xb4c9d0],
};

export function flightSystemPreset(sector) {
  const [badge,shortName,region] = branches.get(sector.id) ?? ['', sector.name.split(' · ')[0], '科幻星域'];
  // The flight map uses cinematic distances. Only IDs, grouping and appearance
  // are carried over. These compressed orbits are explicitly labelled in the UI.
  const bodies = sector.wonders.filter(w => w.planetType);
  const parents = bodies.filter(w => !w.parentId || !bodies.some(p => p.id === w.parentId));
  const planets = parents.map((p,i) => {
    const gas = p.planetType === 'gas', ice = p.planetType === 'iceGiant';
    const [orbit,radius,eccentricity,inclination,node,periapsis] = layout[p.id] ?? [21+19*i,gas||ice?4.2:1.65];
    const [ringInnerRatio,ringOuterRatio,ringColor] = rings[p.id] ?? [];
    return {
      id:p.id, name:p.name, color:p.color, orbit, period:(orbit/36)**1.5,
      classification:p.kind, description:p.id === 'imp-ecum'
        ? '沿晨昏线飞向暗面，城市灯火连成路网。双弧母港悬在都市星上空。' : p.desc,
      planetType:p.planetType, planetVariant:p.planetVariant, hasRing:Boolean(p.ring),
      expeditionSite:{type:p.planetType},
      material:ice || p.planetType === 'ice' ? 'ice' : p.planetType === 'ocean' ? 'ocean' : 'rocky',
      kind:gas ? 'gas-giant' : ice ? 'ice-giant' : 'terrestrial',
      radius, landable:!gas && !ice, ringInnerRatio, ringOuterRatio, ringColor,
      orbitElements:layout[p.id] ? { eccentricity, inclination, node, periapsis } : undefined,
      moons:bodies.filter(w => w.parentId === p.id).map((w,j) => ({
        id:w.id, name:w.name, radius:.33, phase:j*2.4, color:w.color,
        classification:w.kind, description:w.desc,
        planetType:w.planetType, planetVariant:w.planetVariant,
        expeditionSite:{type:w.planetType,parentColor:p.color,ring:Boolean(p.ring)},
      })),
    };
  });

  planets.sort((a,b)=>a.orbit-b.orbit);
  const [spectralClass, ...type] = sector.spectral.split(' · ')[0].split(' ');
  return {
    id:sector.id, name:sector.name, shortName, region, badge, isCatalogPreset:true,
    origin:region+' · 压缩轨道示意', summary:sector.summary, hazard:sector.isBlackHole ? 60 : 0,
    star:{name:shortName, color:sector.starColor, spectralClass, starType:type.join(' ') || spectralClass},
    planetCount:planets.length, planets, debrisDense:sector.id==='betelgeuse-supergiant',
    beltRange:sector.id==='betelgeuse-supergiant' ? [103,126] : [86,96], kuiperRange:[246,310],
  };
}

export const FLIGHT_PRESETS = STAR_SYSTEMS.filter(s => branches.has(s.id)).map(flightSystemPreset);
