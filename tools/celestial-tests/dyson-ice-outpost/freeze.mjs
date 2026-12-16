import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const dir=process.env.FROZEN;
assert(dir,'Set FROZEN to a new directory');
const { outputFiles }=await build({
  stdin:{ contents:`
    import { mountIceOutpost } from './index.js';
    const launch=document.querySelector('#launch'), stage=document.querySelector('main');
    let active;
    launch.onclick=()=>{
      stage.hidden=false;
      active=mountIceOutpost(stage,{onExit:()=>{
        launch.dataset.exits=Number(launch.dataset.exits)+1;
        stage.hidden=true;
      }});
    };
    document.querySelector('#dispose').onclick=()=>{
      active?.dispose();
      active?.dispose();
      stage.hidden=true;
    };
  `,resolveDir:fileURLToPath(new URL('../../../src/celestial-observers/dyson-ice-outpost/',import.meta.url)) },
  write:false, bundle:true, minify:true, charset:'utf8', format:'iife', platform:'browser', target:'es2022',
});
await mkdir(dir,{recursive:true});
const html=`<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>寒冰中继星 · 独立组件</title>
<style>body{margin:0;background:#091729;color:#fff}main{position:fixed;inset:0}</style>
<button id="launch" data-exits="0">进入独立观测组件</button><button id="dispose">宿主移除</button>
<main hidden></main>
<script>${outputFiles[0].text}</script></html>\n`;
await writeFile(resolve(dir,'index.html'),html);
