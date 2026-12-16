import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { digest } from './host.mjs';
const build = createRequire(import.meta.url)('esbuild');
assert.equal(build.version, '0.24.2');
const dir = 'tools/celestial-tests/car-toxic';
const target = 'docs/celestial/car-toxic/evidence/instrument.html';
const html = await readFile(dir + '/preview.html', 'utf8');
const module = /<script type="module">([\s\S]+?)<\/script>/;
const js = build.buildSync({
  stdin:{contents:html.match(module)[1], sourcefile:'preview.js', resolveDir:resolve(dir)},
  target:'es2022', bundle:true, write:false, format:'iife', platform:'browser', charset:'utf8',
}).outputFiles[0].text;
const frozen = html.replace(module, () => '<script>\n' + js + '</script>');
if (process.argv.includes('--check')) assert.equal(await readFile(target, 'utf8'), frozen);
else await writeFile(target, frozen);
console.log(digest(frozen), target);
