// Strictly registered Atlas orbits. Neither catalog aliases nor
// deep-approach or generated bodies are dispatch keys.
const entries = new Map([
  ['dyson-ice-outpost', ['dyson-horizon',null]],
  ['vegad-i', ['vega','vega-d']], ['vegad-ii', ['vega','vega-d']],
  ['carc-i', ['carina','carina-c']], ['card-i', ['carina','carina-d']],
  ['card-ii', ['carina','carina-d']], ['card-iii', ['carina','carina-d']],
  ['sir3-iii', ['sirius','sirius-3']], ['sir4-i', ['sirius','sirius-4']],
  ['vegab-i', ['vega','vega-b']], ['vegac-i', ['vega','vega-c']],
  ['vegac-ii', ['vega','vega-c']], ['vega-d', ['vega',null]],
  ['velad-i', ['vela-pulsar','vela-d']], ['cygd-i', ['cygnus-binary','cygnus-d']],
  ['cygd-ii', ['cygnus-binary','cygnus-d']], ['ghalo-ii', ['gargantua','gargantua-halo']],
  ['dgarden-i', ['dyson-horizon','dyson-garden']], ['dyson-relay-inner', ['dyson-horizon',null]],
  ['t1e-i', ['trappist-1','trappist-1e']], ['t1g-i', ['trappist-1','trappist-1g']],
  ['sirius-2', ['sirius',null]], ['sirius-3', ['sirius',null]],
  ['sir3-i', ['sirius','sirius-3']], ['sir3-ii', ['sirius','sirius-3']],
]);

export function atlas6Identity(system, raw) {
  const row = entries.get(raw?.id);
  if (!row || system?.id !== row[0] || system.isCatalogPreset !== true || system.procedural) return null;
  const [systemId, parentId] = row, id = raw.id, route = 'atlas-orbit:' + id;
  const moon = parentId !== null;
  if (moon ? raw.isMoon !== true : raw.isMoon != null && raw.isMoon !== false) return null;
  if ((raw.parentId ?? null) !== parentId || !Array.isArray(system.planets)) return null;
  const host = system.planets.find(p => p.id === (parentId ?? id));
  if (!host || host.procedural || host.isStar || host.isMoon) return null;
  const spec = moon && Array.isArray(host.moons) ? host.moons.find(m => m.id === id) : host;
  for (const obj of [raw, raw.body ?? raw, spec]) {
    if (obj?.id !== id || obj.procedural || obj.isStar ||
        (obj.isMoon != null && obj.isMoon !== moon) ||
        (obj.parentId != null && obj.parentId !== parentId) ||
        (obj.systemId != null && obj.systemId !== systemId) ||
        (obj.route != null && obj.route !== route)) return null;
  }
  return {id, systemId, route, parentId, host};
}
export function atlas6MoonHost(system, raw) {
  if (raw?.isMoon !== true) return null;
  return atlas6Identity(system, raw)?.host ?? null;
}

export function atlas6Orbit(state, primary) {
  if (!primary?.isMesh || state.view !== 'orbit' || state.procedural) return null;
  const m=atlas6Identity(state.systemSpec,state.orbitBody);
  if (!m || primary.name !== 'grand-orbit-primary:'+m.id ||
      state.selectedSystemId !== m.systemId ||
      state.selectedSystemPlanet !== (m.parentId ?? m.id) ||
      (state.selectedMoon ?? null) !== (m.parentId ? m.id : null)) return null;
  return m;
}
