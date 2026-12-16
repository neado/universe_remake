// Build a self-contained demo; neither the main game nor its shared entry is changed.
const { buildSync } = require('esbuild');
const { writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createHash } = require('node:crypto');
const root = resolve(__dirname, '../../..');
const html = process.argv[2];
if (!html) throw Error('Expected output HTML path');
const bundle = buildSync({
  stdin: {
    resolveDir: root,
    contents: `
      import { mountVegaM1 } from './src/celestial-observers/vegac-i/index.mjs';
      const launch = document.querySelector('#launch');
      function enter() {
        launch.hidden = true;
        mountVegaM1(document.querySelector('#mount'), {
          onExit: () => { launch.hidden = false; launch.focus(); }
        });
      }
      launch.addEventListener('click', enter);
      enter();
    `
  },
  bundle: true, write: false, format: 'iife', target: 'es2022',
  minify: true, charset: 'utf8', legalComments: 'none',
}).outputFiles[0].text;
const artifact = `<!doctype html>
<html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vega-M1 · 观测组件 / Component</title>
<style>body{background:#030915;margin:0}#mount{height:100dvh}#launch{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:16px;background:#a9efe8;border:0;border-radius:6px}</style>
<body><button id="launch">重新进入 Vega-M1</button><div id="mount"></div>
<script>${bundle}</script></body></html>
`;
writeFileSync(html, artifact);
console.log(createHash('sha256').update(artifact).digest('hex'));
