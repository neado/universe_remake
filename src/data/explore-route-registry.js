import { getStarSystemPreset } from './star-systems-catalog.js';
import { STAR_SYSTEMS } from '../explore/explore-systems-catalog.js';

// Only the same system in both catalogs may share a flight route. The Solar
// System and the fictional home port are separate, even on the old galaxy map.
const alternateIds = new Map([
  ['trappist-1', 'trappist-seven'], ['carina', 'carina-pillars'], ['gargantua', 'gargantua-bh'],
]);
const sharedIds = new Set(STAR_SYSTEMS.map(s => s.id));
const atlasIds = new Map([...alternateIds].map(([atlas,flight]) => [flight,atlas]));
atlasIds.set('betelgeuse', 'betelgeuse-supergiant');
export function atlasSystemId(id) {
  const sector=id?.startsWith('flight-') && sharedIds.has(id.slice(7)) ? id.slice(7) : id;
  return atlasIds.get(sector) ?? sector;
}

export function resolveExploreRoute(id) {
  const preset = getStarSystemPreset(atlasSystemId(id));
  if (!preset) return null;
  return {
    key: 'system:' + preset.id,
    exploreId: alternateIds.get(preset.id) ?? (sharedIds.has(preset.id) ? preset.id : null),
  };
}

// Outside the arm, navigate via the containing galaxy. Never place a remote
// system in the measured 26 ly solar neighbourhood just to make it selectable.
export function locateFlightSystem(id, scale, landmarks) {
  const flight = resolveExploreRoute(id)?.exploreId;
  if (!flight) return null;
  const armId = flight === 'betelgeuse-supergiant' ? 'betelgeuse' : flight;
  return scale === 10 && landmarks.some(item => item.id === armId)
    ? {scale:10, systemId:armId} : {scale:5, systemId:flight};
}

// A selected moon or planet always keeps its exact atlas identity. In
// particular, the two catalogs do not contain the same set of TRAPPIST worlds.
export function exploreHref({ systemId, bodyId, moonId, flightId }) {
  const base = './explore/atlas-explore.html';
  const route = resolveExploreRoute(systemId);
  const destination = route && (moonId ? 'moon:' + systemId + ':' + moonId
    : bodyId ? 'body:' + systemId + ':' + bodyId : !route.exploreId ? route.key : null);
  if (destination) return base + '?atlasTarget=' + encodeURIComponent(destination);
  const id = route?.exploreId ?? flightId;
  return id ? base + '?system=' + encodeURIComponent(id) : base;
}
