import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const scope = 'fixed-natural-v1';
const key = v => `${v.route}:${v.id}`;
const sha = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const text = s => typeof s === 'string' && s.trim().length > 0;
const clip = s => typeof s === 'string' && s.length <= 4096;
const grades = new Set(['planned', 'candidate', 'blocked']);
const proofFields = ['entry', 'visual', 'observation', 'return'];
const sourceLink = value => typeof value === 'string' && /^https:\/\/[^\s]+$/.test(value);
const studies = new Set(['observed', 'observed-plus-model', 'fiction-with-analogue']);
const keysOf = x => Object.keys(x ?? {});

export function tallyAcceptance(catalog, evidence) {
  if (!Array.isArray(catalog?.authored) || evidence?.scope !== scope || !evidence.targets ||
      typeof evidence.targets !== 'object' || Array.isArray(evidence.targets)) throw new Error('Invalid acceptance input');
  if (evidence.build != null && !sha(evidence.build)) throw new Error('Build must be a SHA-256 digest');
  const natural = catalog.authored.filter(r => r.category === 'natural');
  const byId = new Set(natural.map(x => x.id));
  if (byId.size !== natural.length) throw new Error('Duplicate fixed natural target');
  for (const id of keysOf(evidence.targets)) if (!byId.has(id)) throw new Error('Unknown or non-natural target: ' + id);
  const rows = natural.map(({id, views, reviewMode, artEvidence, atlasSystem, deepSector}) => {
    if (!Array.isArray(views) || !views.length || new Set(views.map(key)).size !== views.length ||
        views.some(v => !text(v.route) || !text(v.id))) throw new Error('Invalid route IDs for ' + id);
    const rec = evidence.targets[id] ?? {};
    if (rec.progress != null && !grades.has(rec.progress)) throw new Error('Unknown progress for ' + id);
    if (rec.note != null && !clip(rec.note)) throw new Error('Oversize or invalid note for ' + id);
    const routes = views.map(key);
    for (const r of keysOf(rec.routes)) if (!routes.includes(r)) throw new Error('Unknown route evidence for ' + id + ': ' + r);
    const science = rec.science;
    const provenance = !!(science && studies.has(science.basis) && sourceLink(science.source) &&
      text(science.label) && science.checkedInEntry === true);
    const acceptedRoutes = routes.filter(route => {
      const proof = rec.routes?.[route];
      return sha(evidence.build) && proof?.build === evidence.build && proof?.origin === 'production-browser' &&
        proofFields.every(name => proof.checks?.[name] === 'pass') && text(proof.artifact) &&
        text(proof.observed) && text(proof.browser);
    });
    const frames = Array.isArray(rec.sheet?.frames) ? rec.sheet.frames : [];
    const screenshots = text(rec.sheet?.artifact) && frames.length >= 8 && frames.length <= 16 &&
      new Set(frames.map(f => f.sha256)).size === frames.length &&
      new Set(frames.map(f => f.caption)).size === frames.length &&
      frames.every(f => sha(f.sha256) && text(f.caption) && ['game-capture','component-capture'].includes(f.origin));
    const accepted = provenance && acceptedRoutes.length === routes.length && screenshots;
    return {id, routes, acceptedRoutes, provenance, screenshots: screenshots ? frames.length : 0, status: accepted ? 'accepted' : (rec.progress ?? 'unreviewed'),
      reviewMode, artEvidence, system: atlasSystem ?? deepSector ?? 'telescope', note: rec.note ?? ''};
  });
  const counts = rows.reduce((out,r)=>(out[r.status]=(out[r.status]??0)+1,out),
    {accepted:0,candidate:0,planned:0,blocked:0,unreviewed:0});
  return {scope, build: evidence.build ?? null, total: rows.length, counts, pending: rows.length-counts.accepted, rows};
}

function main() {
  const args=process.argv.slice(2);
  const value=(name)=>args.find(a=>a.startsWith(name+'='))?.slice(name.length+1);
  const evidencePath=value('--evidence');
  if (!evidencePath) throw new Error('Pass --evidence=PATH, optionally --audit=PATH, --out=PATH and --csv=PATH');
  const auditPath=value('--audit');
  const child=auditPath?null:spawnSync(process.execPath,[fileURLToPath(new URL('./audit-celestial-catalog.mjs',import.meta.url)),'--rows'],
    {encoding:'utf8',maxBuffer:16*1024*1024});
  if (child && child.status!==0) throw new Error(child.stderr || 'Could not audit source catalog');
  const result=tallyAcceptance(JSON.parse(auditPath?readFileSync(auditPath,'utf8'):child.stdout),JSON.parse(readFileSync(evidencePath,'utf8')));
  const csvPath=value('--csv');
  if(csvPath){
    const csv=s=>'"'+String(s).replaceAll('"','""')+'"';
    const lines=[['id','status','system','route_count','accepted_routes','routes','science_verified','screenshot_panels','review_mode','static_evidence','note'],
      ...result.rows.map(r=>[r.id,r.status,r.system,r.routes.length,r.acceptedRoutes.length,r.routes.join(' | '),r.provenance,
      r.screenshots,r.reviewMode,r.artEvidence,r.note])].map(arr=>arr.map(csv).join(','));
    writeFileSync(csvPath,'\uFEFF'+lines.join('\r\n')+'\r\n');
  }
  const out=value('--out');
  if(out)writeFileSync(out,JSON.stringify(result,null,2)+'\n');
  const {rows,...summary}=result;
  console.log(JSON.stringify(summary,null,2));
}
if (process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) main();
