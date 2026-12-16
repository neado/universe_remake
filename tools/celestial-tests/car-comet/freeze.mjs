import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
const {buildSync}=createRequire(import.meta.url)('esbuild');
const source=fileURLToPath(new URL('../../../src/celestial-observers/car-comet/',import.meta.url));
const result=buildSync({bundle:true,write:false,format:'iife',charset:'utf8',stdin:{
  resolveDir:source,
  contents:`import {mountCarComet} from './index.js';
    const host=document.querySelector('body'), start=document.querySelector('button');
    start.onclick=()=>{start.hidden=true;mountCarComet(host,{onExit(){ start.hidden=false;start.focus(); }});};
    start.click();`
}});
writeFileSync(process.argv[2],`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>船底座长尾冰彗星 | 组件渲染</title>
<body style="margin:0;background:#030713"><button>进入观测</button><script>${result.outputFiles[0].text}</script></body></html>\n`);
