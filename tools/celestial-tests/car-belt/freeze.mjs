// Freeze the exact component used in the standalone browser probe. No remote I/O.
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const dir = fileURLToPath(new URL('../../../src/celestial-observers/car-belt/', import.meta.url));
const bundle = await build({
  stdin: { resolveDir: dir, contents: `
    import { mountCarBelt } from './index.js';
    const host = document.querySelector('main');
    const button = document.querySelector('button');
    function open() {
      const viewer = mountCarBelt(host, {
        onExit: () => {
          button.hidden = false;
          button.focus();
        }
      });
      button.hidden = true;
    }
    button.onclick = open;
    open();
  ` },
  format: 'iife', write: false, minify: true, target: 'es2020', bundle: true,
});
const html = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>船底座主小行星带 · 组件渲染</title>
<style>body{background:#050d16;margin:0}main{width:100vw;height:100dvh}body>button{position:fixed;inset:44% 20%;background:#183b42;color:white;border:1px solid #9bffff;font-size:20px;border-radius:6px}</style>
<body><button>重新观测 · 船底座主小行星带</button><main></main>
<script>${bundle.outputFiles[0].text}</script></body></html>
`;
const output = resolve(process.argv[2]);
writeFileSync(output,html);
console.log('instrument.html', createHash('sha256').update(html).digest('hex'));
