import { build } from 'esbuild';
import { mkdir, readFile, writeFile, rm, rename } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname);
const out = resolve(root, 'dist');
const jsPath = resolve(out, 'standalone-app.js');
const cssPath = resolve(out, 'standalone-app.css');
const htmlPath = resolve(out, 'atlas-drift.html');
await mkdir(out, { recursive: true });

await build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true,
  splitting: false,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outfile: jsPath,
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true
});

let html = await readFile(resolve(root, 'index.html'), 'utf8');
const js = await readFile(jsPath, 'utf8');
const css = await readFile(cssPath, 'utf8');
html = html.replace(/\s*<link rel="stylesheet" href="\.\/app\.css">/, () => `\n  <style>\n${css}\n  </style>`);
html = html.replace(/\s*<script type="module" src="\.\/app\.js"><\/script>/, () => `\n  <script type="module">\n${js}\n  </script>`);
const tmpHtmlPath = resolve(out, 'atlas-drift.html.tmp');
await writeFile(tmpHtmlPath, html, 'utf8');
await rename(tmpHtmlPath, htmlPath);
await rm(jsPath, { force: true });
await rm(cssPath, { force: true });
const bytes = Buffer.byteLength(html);
process.stdout.write(JSON.stringify({ status: 'PASS', standalone: htmlPath, bytes, externalAssets: 0 }, null, 2) + '\n');
