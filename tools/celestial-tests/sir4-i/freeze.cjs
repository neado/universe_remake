// Build offline component preview from this target's real browser harness.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const file = path.resolve(process.argv[2]);
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const tag = /<script type="module">([\s\S]*?)<\/script>/;
const source = html.match(tag)[1];
const { outputFiles } = esbuild.buildSync({
  stdin: { contents:source, resolveDir:__dirname, sourcefile:'sir4-i-harness.js' },
  absWorkingDir:path.resolve(__dirname, '../../..'),
  write:false, bundle:true, platform:'browser', target:'es2022', format:'iife',
  minify:true, legalComments:'none', charset:'utf8',
});
const code = outputFiles[0].text;
assert.ok(!/<\/script/i.test(code));
const frozen = html.replace(tag, () => '<script>'+code+'</script>');
fs.mkdirSync(path.dirname(file),{recursive:true});
fs.writeFileSync(file, frozen);
console.log('esbuild', esbuild.version, 'SHA-256', createHash('sha256').update(frozen).digest('hex'));
