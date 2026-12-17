import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const bytesSha = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const text = x => typeof x === 'string' && x.trim().length > 0;
const measured = x => Number.isFinite(x) || (text(x) && !/^(?:pass(?:ed)?|ok|true|false|通过|成功|完成)$/i.test(x.trim()));
const productNames = ['atlas-drift.html','explore/atlas-explore.html'];
const origin = Buffer.from([137,80,78,71,13,10,26,10]);

export function verifyNativeProof(file) {
  const manifest = resolve(file);
  const root = realpathSync(dirname(manifest));
  function artifact(entry, label) {
    assert(entry && text(entry.file) && !isAbsolute(entry.file) && !entry.file.includes('\\') && digest(entry.sha256), label+': invalid file or SHA-256');
    const p = realpathSync(resolve(root,entry.file));
    const rel = relative(root,p);
    assert(rel && !isAbsolute(rel) && rel !== '..' && !rel.startsWith('..'+sep) && statSync(p).isFile(), label+': outside the evidence directory');
    const bytes = readFileSync(p);
    assert(bytes.length > 0 && bytesSha(bytes)===entry.sha256, label+': mismatching SHA-256');
    return bytes;
  }
  const rec = JSON.parse(readFileSync(manifest,'utf8'));
  assert(rec.schema==='ATLAS-NATIVE-PROOF v1' && /^[a-z0-9][a-z0-9-]*$/.test(rec.id ?? '') &&
    /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(rec.sourceCommit ?? '') && digest(rec.build),'Invalid proof identity');
  assert.deepEqual(Object.keys(rec.products ?? {}).sort(),productNames,'Provide both exact game products');
  for (const product of productNames) artifact(rec.products[product],product);
  assert.equal(rec.build,bytesSha(productNames.map(p=>p+' '+rec.products[p].sha256+'\n').join('')),'Build does not match actual game products');
  const routes = Object.keys(rec.routes ?? {});
  assert(routes.length && !Array.isArray(rec.routes),'Provide real game route records');
  for (const key of routes) {
    const p=rec.routes[key];
    assert(/^(atlas-orbit|deep-approach|telescope):[a-z0-9][a-z0-9-]*$/.test(key),'Invalid route: '+key);
    const channel={'flight-scene':'main-renderer','native-instrument':'instrument-renderer'}[p?.kind];
    assert(channel && (p.kind!=='flight-scene'||!key.startsWith('telescope:')),key+': choose the claimed scope');
    assert(['entry','exit','reset','neighbor','focus'].every(k=>text(p[k])&&!/^(pass|passed|ok|通过|成功)$/i.test(p[k].trim())),key+': record real route actions, not pass labels');
    assert(p.change?.channel===channel && text(p.change.action) && measured(p.change.before) && measured(p.change.after) &&
      String(p.change.before).trim()!==String(p.change.after).trim(),key+': missing measured change on the promised renderer');
    artifact(p.report,key+' trial report');
  }
  const frames=rec.frames;
  assert(Array.isArray(frames) && frames.length>=8 && frames.length<=16,'Require 8–16 separate original game frames');
  const seen=new Set(), captions=new Set(), covered=new Set();
  for (const f of frames) {
    assert(f?.origin==='game-capture' && f.captureScope==='viewport' && f.build===rec.build &&
      Object.hasOwn(rec.routes,f.route) && text(f.caption), 'Only original full game viewports on the exact build and route count');
    const bytes=artifact(f,'raw frame');
    assert(bytes.length>=33 && bytes.subarray(0,8).equals(origin) && bytes.readUInt32BE(8)===13 &&
      bytes.subarray(12,16).toString()==='IHDR','Require a real original PNG');
    const v=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
    assert(v.every(n=>n>0));assert.deepEqual(f.viewport,v,'Frame does not match declared viewport');
    assert(!seen.has(f.sha256)&&!captions.has(f.caption.trim()),'Duplicate frame or caption');
    seen.add(f.sha256);captions.add(f.caption.trim());covered.add(f.route);
  }
  assert.deepEqual([...covered].sort(),routes.sort(),'Frame coverage is incomplete');
  artifact(rec.sheet,'contact sheet');
  assert(!seen.has(rec.sheet.sha256),'The contact sheet cannot be an original frame');
  return {id:rec.id,build:rec.build,frames:frames.length,routes,verified:'files-and-structure-only; independent live replay still required'};
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  assert(process.argv.length===3,'Usage: node tools/celestial-native-proof.mjs /path/to/native-proof.json');
  console.log(JSON.stringify(verifyNativeProof(process.argv[2]),null,2));
}
