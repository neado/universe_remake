import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const esbuild = createRequire(import.meta.url)('esbuild');
const out = process.env.LYRA_OUTPUT;
if (!out) throw Error('Set LYRA_OUTPUT to a dedicated scratch directory');
const here = fileURLToPath(new URL('.', import.meta.url));
const bundle = await esbuild.build({
  stdin: { contents: `
    import { mountLyraI } from '../../../src/celestial-observers/vegab-i/index.mjs';
    const open = document.querySelector('button');
    const panel = document.querySelector('main');
    open.addEventListener('click', () => {
      panel.hidden = false;
      mountLyraI(panel, { onExit(event) {
        panel.hidden = true;
        open.dataset.last = JSON.stringify(event);
        open.dataset.exits = String(Number(open.dataset.exits || 0) + 1);
        open.focus();
      } });
      panel.firstElementChild.shadowRoot.querySelector('.close').focus();
    });
  `, resolveDir: here },
  minify: true, bundle: true, write: false, format: 'iife', charset: 'utf8', target: 'es2020',
});
const html = `<!doctype html><html lang="zh-CN"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,"><title>Lyra I · 观测组件独立构建</title>
<style>body{margin:0;display:grid;height:100dvh;place-items:center;color:#ffd498;background:#08121d}button{font:16px sans-serif;color:inherit;background:#142435;padding:16px 24px;border-radius:8px;border:1px solid #ffd49855;cursor:pointer}main{position:fixed;inset:0}</style>
<button type="button">进入 Lyra I · 独立观测组件</button><main hidden></main>
<script>${bundle.outputFiles[0].text}</script></html>\n`;
await mkdir(resolve(out,'build'), { recursive:true });
await writeFile(resolve(out,'build/index.html'), html);
