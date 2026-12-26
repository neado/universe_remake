import { STAR_SYSTEMS_CATALOG, getStarSystemPreset } from './star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';
import { sectorSystem } from '../explore/session-catalog.js';
import { FLIGHT_PRESETS } from './flight-presets.js';

// This structure is attached to the native station, outside sector.wonders.
// It must remain distinct from the much smaller three-loop crystal temple.
export const HOMEPORT = {
  id:'homeport-ring', name:'生态母港巨环', systemId:'flight-imperial-core',
  desc:'直径 28,000 公里 · 从环外驾驶星舰，或沿天穹俯冲到内壁海岸。',
};
// A sector can share a star or a name with an authored atlas system, but its
// orbits and companions belong to a different scene. Preserve saved atlas IDs.
function chartSector(sector) {
  const chart = sectorSystem(sector);
  const byId = new Map(sector.wonders.map(w => [w.id,w]));
  for (const planet of chart.planets) {
    for (const body of [planet,...planet.moons]) {
      const spec = byId.get(body.id);
      body.description ??= spec.desc;
      body.environment = spec.kind;
    }
  }
  const shortName = sector.id==='dyson-horizon' ? '戴森采集集群' : chart.shortName;
  return {
    ...chart, id:'flight-'+sector.id, isCatalogPreset:true,
    shortName, name:shortName+' · 深空探索', planetCount:chart.planets.length,
    region:chart.star.starType+' · '+sector.wonders.length+' 处天体与奇观', summary:sector.summary,
  };
}
export const FLIGHT_SYSTEMS = STAR_SYSTEMS.map(chartSector);
const byChartId = new Map(FLIGHT_SYSTEMS.map(s => [s.id,s]));
// Five catalog presets now describe the very same bodies as the live
// sectors. Keep one warp target and shot for each. A legacy flight-* key
// still resolves to its original sector, including the six whose authored
// counterparts have different planets and observation models.
const shared = new Set(FLIGHT_PRESETS.map(p=>p.id));
export const ATLAS_SYSTEMS = [...STAR_SYSTEMS_CATALOG.filter(s=>!shared.has(s.id)),...FLIGHT_SYSTEMS];
export const getAtlasSystem = id => byChartId.get(shared.has(id) ? 'flight-'+id : id) ?? getStarSystemPreset(id);
export const destinationSystemId = system => shared.has(system.flightSector?.id) ? system.flightSector.id : system.id;
export function flightUrl(system,bodyId) {
  const sector=system.flightSector;
  if (!sector) return null;
  const target=system.id===HOMEPORT.systemId && bodyId===HOMEPORT.id
    ? HOMEPORT : sector.wonders.find(w=>w.id===bodyId);
  const params=new URLSearchParams({system:sector.id});
  if (target) {
    if (target.planetType || target.isComet || target.isStarAnchor || target.isPulsar || target.isDysonAnchor)
      params.set('roam',target.id);
    else params.set('approach',target.id);
  }
  return './explore/atlas-explore.html?'+params;
}
