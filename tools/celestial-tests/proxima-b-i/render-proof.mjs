import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CEN_MOON_GLSL } from '../../../src/celestial-observers/proxima-b-i/model.mjs';

if (process.argv.length !== 3) {
  console.error('usage: node tools/celestial-tests/proxima-b-i/render-proof.mjs <output-directory>');
  process.exit(2);
}
const load = file => readFileSync(new URL(file,import.meta.url),'utf8');
const out = resolve(process.argv[2]);
const fragment = load('./preview-frag.glsl').replace('%SHADER%',CEN_MOON_GLSL);
const views = JSON.parse(load('./component-views.json'));
const proof = spawnSync('python3',[fileURLToPath(new URL('./render-egl.py',import.meta.url))],{
  input:JSON.stringify({fragment,views,width:800,height:520}),encoding:'utf8',maxBuffer:20*1024*1024
});
if (proof.error || proof.status !== 0) throw new Error(proof.stderr || String(proof.error || proof.signal));
const hashes = new Set();
const rows = proof.stdout.trim().split('\n').map(line=>JSON.parse(line));
if (rows.length !== views.length) throw new Error('Did not render every listed view');
const entries=rows.map(({slug,b64,...record},i)=>{
  if (slug !== views[i].slug || !/^[0-9a-z-]+$/.test(slug)) throw new Error('Unexpected image name');
  const contents = Buffer.from(b64,'base64');
  const sha256 = createHash('sha256').update(contents).digest('hex');
  if (sha256 !== record.sha256 || contents.length !== record.bytes || hashes.has(sha256)) {
    throw new Error('Corrupt or duplicate render: '+slug);
  }
  hashes.add(sha256);
  return { name:slug+'.png', contents, record };
});
mkdirSync(out,{recursive:true});
for (const {name,contents,record} of entries) {
  writeFileSync(resolve(out,name),contents);
  console.log(record.sha256+'  '+name);
}
