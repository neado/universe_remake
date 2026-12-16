const parents = Object.freeze({'proxima-b-i':'proxima-b','proxima-c-i':'proxima-c','proxima-c-ii':'proxima-c','acen-i':'alpha-cen-ab','acen-ii':'alpha-cen-ab','acen-iii':'alpha-cen-ab'});
export function coordinatorMoon(system, raw, { parentId=raw?.parentId, moon=raw?.isMoon===true }={}) {
  const id=raw?.id ?? raw?.body?.id, parent=parents[id], body=raw?.body??raw;
  if (!parent || system?.id!=='alpha-centauri' || !moon || parentId!==parent ||
      (raw.parentId!=null&&raw.parentId!==parent) || (body?.parentId!=null&&body.parentId!==parent) ||
      (raw.systemId!=null&&raw.systemId!==system.id) || (body?.systemId!=null&&body.systemId!==system.id) ||
      body?.id!==id || raw?.procedural || body?.procedural || raw?.isStar || body?.isStar) return null;
  if (raw.route!=null && raw.route!=='atlas-orbit:'+id) return null;
  const host=system.planets?.find(p=>p.id===parent && p.moons?.some(m=>m.id===id));
  return host ? {id,parent,host,route:'atlas-orbit:'+id} : null;
}
