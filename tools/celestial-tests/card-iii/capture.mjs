// Run from repository root. Supply an empty private ARGOS_OUT and the frozen dist directory + source SHA.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {hash,browserRun} from './browser.mjs';
import {play} from './player.mjs';

const [, , dist, sourceCommit]=process.argv;
assert.ok(process.env.ARGOS_OUT && dist && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sourceCommit));
const dir=resolve(process.env.ARGOS_OUT);
await mkdir(dir,{recursive:true});
assert.equal((await readdir(dir)).length,0,'Use a fresh ARGOS_OUT. Never overwrite original evidence.');
const products={};
for(const file of ['atlas-drift.html','explore/atlas-explore.html']) {
  const bytes=await readFile(join(dist,file));
  await mkdir(dirname(join(dir,file)),{recursive:true});
  await writeFile(join(dir,file),bytes);
  products[file]={file,sha256:hash(bytes)};
}
const build=hash(Object.values(products).map(p=>p.file+' '+p.sha256+'\n').join(''));
console.log(sourceCommit,build,products);
await browserRun({dir,kind:'instrument',async run(params){
  Object.assign(params.report,{sourceCommit,products,build});
  await play(params);
}});
