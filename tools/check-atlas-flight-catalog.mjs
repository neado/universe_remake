import assert from 'node:assert/strict';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { navigationEntries, navigationTarget } from '../src/explore/star-navigation.js';
import { FLIGHT_SYSTEMS, destinationSystemId } from '../src/data/atlas-systems.js';
import { atlasSystemId, exploreHref, locateFlightSystem, resolveExploreRoute } from '../src/data/explore-route-registry.js';
import { STAR_SYSTEMS_CATALOG, getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { FLIGHT_PRESETS } from '../src/data/flight-presets.js';
import { ORION_ARM_LANDMARKS as arm } from '../src/scene/orion-arm.js';
import { MILKY_WAY_EXPLORE_SYSTEMS as pins, evalSystemPos } from '../src/scene/milky-way-extras.js';
import { members, sectorSystem } from '../src/explore/session-catalog.js';
import { createDestinations } from '../src/atlas-destinations.js';

const entries = navigationEntries();
const at = (id,scale) => locateFlightSystem(id,scale,arm);
const chart = createDestinations();
const unique = (items,key) => assert.equal(new Set(items.map(s=>s[key])).size,items.length);
unique(pins,'id');
unique(arm,'id');
unique(entries,'key');
for (const live of FLIGHT_SYSTEMS) {
  const old = navigationTarget(entries, 'system:'+live.id);
  assert.equal(old?.systemId,live.id);
  for (const {body,parent} of members(live)) {
    const key = (parent?'moon:':'body:') + live.id + ':' + body.id;
    const target = navigationTarget(entries,key);
    assert.equal(target?.systemId,destinationSystemId(live),key);
    assert.equal(target?.moonId ?? target?.bodyId,body.id,key);
  }
}
assert.equal(navigationTarget(entries,'system:flight-unknown'),null);
unique(STAR_SYSTEMS_CATALOG,'id');
assert.equal(resolveExploreRoute('sol').exploreId,null);
assert.equal(pins.find(p=>p.id==='sol').exploreId,undefined);
assert.equal(at('betelgeuse-supergiant',10).systemId,'betelgeuse');
assert.equal(at('gargantua',10).scale,5);
assert.equal(at('imperial-core',6).scale,5);
assert.equal(at('arrakis-dune',4).scale,5);
assert.equal(resolveExploreRoute('betelgeuse').exploreId,'betelgeuse-supergiant');
for (const sector of STAR_SYSTEMS) {
  const flight = sector.id, id = atlasSystemId(flight);
  const preset = getStarSystemPreset(id);
  assert(preset?.isCatalogPreset && !preset.isSol,flight);
  assert.equal(sectorSystem(sector,id),preset,flight);
  assert.equal(resolveExploreRoute(id)?.exploreId,flight);
  assert.equal(at(id,5).systemId,flight);
  assert.equal(pins.filter(p=>p.exploreId===flight).length,1);
  assert(evalSystemPos(pins.find(p=>p.id===flight)).length()>0);
  const [row,...duplicates] = entries.filter(e=>e.flightId===flight);
  assert.equal(duplicates.length,0);
  assert.equal(row.key,'system:'+id);
  assert.equal(row.scale,7);
  assert.equal(exploreHref({systemId:id}),'./explore/atlas-explore.html?system='+flight);
  assert(chart.some(d=>d.key==='milky-way:'+flight));
  if (FLIGHT_PRESETS.includes(preset)) {
    for (const {body} of members(preset)) {
      assert(body.description && body.classification,body.id);
    }
    assert.deepEqual(members(preset).map(m=>m.body.id).sort(),
      sector.wonders.filter(w=>w.planetType).map(w=>w.id).sort());
    for (const [i,p] of preset.planets.entries()) {
      assert(p.orbit>0 && (!i || p.orbit>preset.planets[i-1].orbit));
      assert(p.radius>0 && p.period>0 && p.orbitElements.eccentricity<1);
      assert(entries.some(e=>e.key==='body:'+id+':'+p.id));
    }
  }
}
assert.equal(decodeURIComponent(exploreHref({systemId:'sol',bodyId:'earth',moonId:'moon'})),
  './explore/atlas-explore.html?atlasTarget=moon:sol:moon');
assert.equal(decodeURIComponent(exploreHref({systemId:'trappist-1',bodyId:'trappist-1e'})),
  './explore/atlas-explore.html?atlasTarget=body:trappist-1:trappist-1e');
console.log(JSON.stringify({atlas:STAR_SYSTEMS_CATALOG.length,flights:STAR_SYSTEMS.length,
  arm:STAR_SYSTEMS.filter(s=>at(s.id,10).scale===10).length,added:FLIGHT_PRESETS.length}));
