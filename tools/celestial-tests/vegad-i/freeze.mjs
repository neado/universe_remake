import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
const { build } = createRequire(import.meta.url)('esbuild');
const output = resolve(process.argv[2] ?? 'docs/celestial/vegad-i/evidence');
await mkdir(output,{recursive:true});
const source = `
import { mountObserver } from './src/celestial-observers/vegad-i/index.js';
const open = document.querySelector('button'), container = document.querySelector('main');
function enter(){
  open.hidden = true;
  const observer = mountObserver(container,{
    onExit:()=>{open.hidden=false;open.focus();},
    onSample:sample=>container.setAttribute('data-sample', JSON.stringify(sample))
  });
  observer.ready.catch(err=>console.error(err.message));
}
open.onclick=enter;
`;
const result = await build({ stdin:{ contents:source,resolveDir:process.cwd() },bundle:true,
  minify:true,format:'iife',write:false,target:'es2020',legalComments:'none' });
const doc=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Vega-D1 · 独立组件渲染</title>
<style>html,body,main{margin:0;height:100%;background:#090e18}body>button{position:absolute;z-index:2;inset:0;margin:auto;width:max-content;height:max-content;padding:18px 30px;border:0;border-radius:6px;color:#121a28;background:#ffd59a;cursor:pointer;font-size:18px}</style>
<button type="button">进入观测 · Vega-D1</button><main></main>
<script>${result.outputFiles[0].text}</script></html>`;
await writeFile(join(output,'vegad-i.html'),doc);
