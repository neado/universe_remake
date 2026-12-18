// On an isolated rebuilt worktree, materialize the exact matching two ignored
// output files inside the proof directory; never accepts a mismatched build.
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {dirname,resolve} from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const root=resolve(process.argv[2]??'.'),ev=resolve(root,'docs/celestial/bin-comet/evidence/nucleus-r2');
const manifest=JSON.parse(await readFile(resolve(ev,'native-proof.json'),'utf8'));
for(const n of ['atlas-drift.html','explore/atlas-explore.html']){
 const file=manifest.products[n];assert.equal(file.file,'products/'+n);
 const b=await readFile(resolve(root,'dist',n));assert.equal(createHash('sha256').update(b).digest('hex'),file.sha256);
 await mkdir(dirname(resolve(ev,file.file)),{recursive:true});await writeFile(resolve(ev,file.file),b);
}
