import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { target, stops, measure } from '../../../src/celestial-observers/card-ii/index.js';
const sha=data=>createHash('sha256').update(data).digest('hex');
const folder=new URL('../../../docs/celestial/card-ii/evidence/',import.meta.url);
const read=name=>readFileSync(new URL(name,folder));
const meta=name=>JSON.parse(read(name));
const comp=meta('component.json'), native=meta('native.json');
assert.equal(comp.kind,'component-only');assert.equal(native.kind,'native-baseline');
assert.equal(comp.frames.length,8);assert.equal(native.frames.length,3);
assert.equal(sha(read(comp.file)),comp.productSha256);
const nativeList=Object.keys(native.product).sort();
assert.equal(nativeList.length,21);
const serialise=map=>nativeList.map(p=>map[p]+'  '+p+'\n').join('');
assert.equal(sha(serialise(native.product)),native.nativeManifestSha256);
if(process.env.NATIVE_DIST){
  const root=process.env.NATIVE_DIST;
  for(const file of nativeList)assert.equal(sha(readFileSync(join(root,file))),native.product[file],file);
}
for (const report of [comp,native]){
  assert.equal(report.route,target.route);assert.equal(report.integrated,false);
  assert.deepEqual(report.errors,[]);
  assert(report.fonts.some(f=>f.familyName.includes('CJK') && f.glyphCount>0));
  assert(report.fonts.some(f=>!f.familyName.includes('CJK') && f.glyphCount>0));
}
const frames=comp.frames.concat(native.frames);
const pngs=readdirSync(folder).filter(f=>f.endsWith('.png')).sort();
assert.deepEqual(pngs,frames.map(f=>f.file).sort());
assert.equal(new Set(frames.map(f=>f.sha256)).size,frames.length);
for (const f of frames) {
  const buf=read(f.file);
  assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(buf.readUInt32BE(16),f.width);assert.equal(buf.readUInt32BE(20),f.height);
  assert.equal(sha(buf),f.sha256,f.file);
  if(f.index){
    const s=stops[f.index-1],m=measure(s);
    assert.equal(f.title,s.title);
    assert(Math.abs(m.T-f.transmittance)<1e-12);
    assert(Math.abs(m.flux-f.directFlux)<1e-12);
  }else assert.equal(f.moon,target.id);
}
assert.equal(native.selected.site,native.secondExit.site);
assert.match(native.reentry.mode,/flight-mode/);
const indexed=read('README.md').toString();
for(const f of frames)assert(indexed.includes('('+f.file+')') && indexed.includes(f.sha256), f.file);
for(const [name,hash] of Object.entries(meta('source.json').files)){
  assert.equal(sha(readFileSync(new URL('../../../'+name,import.meta.url))),hash,name);
}
const sums=read('SHA256SUMS').toString().trimEnd().split('\n');
const files=readdirSync(folder).filter(f=>f!=='SHA256SUMS').sort();
assert.equal(files.length,sums.length);
for(const name of files)assert(sums.includes(sha(read(name))+'  '+name),name);
console.log('PASS: 8 component frames + 3 native baseline frames, separate capture logs, source and build identities, index and digests.');
