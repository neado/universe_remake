// Bundle the exact isolated entry used by capture.mjs; no shared build step.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const template = await readFile(new URL('./index.html', import.meta.url),'utf8');
const script = /<script type="module">([\s\S]*?)<\/script>/;
const result = await build({
  stdin: {contents:template.match(script)[1],resolveDir:fileURLToPath(new URL('.',import.meta.url))},
  write:false, format:'esm', target:'es2020', minify:true, legalComments:'none', bundle:true
});
const bytes=Buffer.from(template.replace(script,()=>'<script type="module">'+result.outputFiles[0].text+'</script>'));
const folder = new URL('../../../docs/celestial/sir3-iii/evidence/',import.meta.url);
const url = new URL('canis-iii.html',folder);
if (process.argv.includes('--write')) {
  await mkdir(folder,{recursive:true});
  await writeFile(url,bytes);
} else {
  assert.deepEqual(bytes, await readFile(url), 'Frozen observer differs from source');
}
console.log('Canis III frozen SHA-256: '+createHash('sha256').update(bytes).digest('hex'));
