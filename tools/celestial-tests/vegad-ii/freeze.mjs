import { build } from 'esbuild';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { evidence } from './browser.mjs';

const {outputFiles:[bundle]} = await build({
  stdin:{
    contents:`
      import { mountVegaD2 } from './src/celestial-observers/vegad-ii/station.js';
      const enter = document.querySelector('#enter'), host = document.querySelector('#station');
      enter.onclick = () => {
        enter.hidden = true;
        host.hidden = false;
        mountVegaD2(host,{onExit() { host.hidden = true; enter.hidden = false; enter.focus(); }});
      };`,
    resolveDir:process.cwd(),
  },
  bundle:true, minify:true, legalComments:'inline', format:'iife', target:'es2020', write:false,
});
const license = await readFile('node_modules/three/LICENSE','utf8');
const html = `<!doctype html><!--
${license}
--><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ATLAS DRIFT · Vega-D2 · 独立观测组件</title>
<style>
html,body,#station{margin:0;width:100%;height:100%;background:#080e16}
#enter{font:17px sans-serif;position:absolute;inset:0;margin:auto;width:max-content;height:max-content;
padding:18px 25px;border:0;background:#edc286;color:#080e16;cursor:pointer;border-radius:5px}
[hidden]{display:none!important}
</style></head><body><button id="enter">进入观测　/　Vega-D2</button><div id="station" hidden></div>
<script>${bundle.text}</script></body></html>\n`;
await mkdir(evidence,{recursive:true});
await writeFile(evidence+'/observer.html',html);
console.log(createHash('sha256').update(html).digest('hex'),'observer.html');
