import { skyFamily } from './sky-pass.js';

// Keep the same callsign and audible interval on both sides of a jump.
// This is a fictional receiver, not a measurement of a real radio source.
export function signature(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0),16777619) >>> 0;
  const cycles = 3 + seed % 6;
  const separation = .14 + ((seed >>> 4) % 256) * .001;
  const peak = x => Math.exp(-x*x*130);
  let path = '';
  for (let i = 0; i <= 192; i++) {
    const x = i/192;
    const envelope = peak(x-.32) + .68*peak(x-.32-separation);
    const carrier = Math.sin(x*cycles*16) + .23*Math.sin(x*(160+((seed >>> 12) % 83)));
    const y = 16 + carrier*(.65+11*envelope);
    path += (i ? 'L' : 'M') + i + ' ' + y.toFixed(1);
  }
  return {path, tone:180+cycles*36+((seed >>> 12) % 23), interval:1+separation};
}

// A short listening list. The next uncharted source becomes audible after
// identification. Prefer different phenomena and different systems.
export function distantEchoes(systems, here, progress) {
  const priority = ['lens','pulse','pair','dyson','polar','comet','ring','ocean','star'];
  const pool = [];
  for (const system of systems) {
    if (system.id === here) continue;
    for (const spec of system.wonders) {
      const kind = skyFamily(spec);
      if (!kind || progress(spec.id)) continue;
      const rank = priority.indexOf(kind);
      pool.push({systemId:system.id, spec, kind, rank:rank < 0 ? priority.length : rank});
    }
  }
  pool.sort((a,b) => a.rank - b.rank);
  const result = [];
  while (pool.length && result.length < 3) {
    const unique = item => !result.some(r => r.systemId === item.systemId);
    const index = pool.findIndex(item => unique(item) && !result.some(r => r.kind === item.kind));
    const fallback = index < 0 ? pool.findIndex(unique) : index;
    result.push(pool.splice(Math.max(0,fallback),1)[0]);
  }
  return result;
}

export function playEcho(audio, signature, resolved = false) {
  const {tone,interval} = signature;
  audio.tone(tone,.72,'sine',.044,tone*1.015);
  audio.tone(tone*interval,.85,'sine',.028,null,.19);
  if (resolved) audio.tone(tone*1.5,1.55,'sine',.032,null,.4);
}
