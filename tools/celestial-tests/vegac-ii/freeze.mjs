// Run from the repository root with esbuild 0.24.2 available to Node.
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const esbuild = createRequire(import.meta.url)('esbuild');
assert.equal(esbuild.version, '0.24.2');
const dir = 'tools/celestial-tests/vegac-ii';
const filename = 'docs/celestial/vegac-ii/evidence/instrument.html';
const html = await readFile(dir + '/preview.html','utf8');
const moduleTag = /<script type="module">([\s\S]+?)<\/script>/;
const result = await esbuild.build({
  stdin:{contents:html.match(moduleTag)[1],sourcefile:'preview.js',resolveDir:resolve(dir)},
  target:'es2020', bundle:true, write:false, format:'iife', platform:'browser',
  legalComments:'none', charset:'utf8',
});
const output = html.replace(moduleTag, () => '<script>\n' + result.outputFiles[0].text + '</script>');
if (process.argv.includes('--check')) assert.equal(await readFile(filename,'utf8'),output);
else await writeFile(filename,output);
console.log(createHash('sha256').update(output).digest('hex'),filename);
