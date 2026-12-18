// Uninterrupted real native flyby; CDP captures the composited viewport,
// timestamps retained. This optional clip is not any mandatory PNG original.
import {createRequire} from 'node:module';import {mkdir,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url), args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage','--lang=zh-CN','--font-render-hinting=none'];
const folder=resolve(process.argv[3]),root=resolve(process.argv[2]);await mkdir(folder,{recursive:true});
const browser=await require('playwright').chromium.launch({executablePath:process.env.ARR_ICE_CHROMIUM,headless:true,args});
try {
 const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1}),cdp=await p.context().newCDPSession(p);
 const url=pathToFileURL(root+'/dist/explore/atlas-explore.html');url.searchParams.set('system','arrakis-dune');
 await p.goto(url.href);await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000});
 await p.keyboard.press('g');await p.locator('button.colony-item[data-body-id="arr-ice"] strong').click();
 const launch=p.locator('[data-native-flight-action="launch"]');
 await launch.waitFor();
 await p.waitForFunction(()=>{const e=document.querySelector('[data-native-flight]'),s=JSON.parse(e.dataset.rendererState||'null');return e.dataset.route==='deep-approach:arr-ice'&&s?.mode===0&&s.drawnMode===0&&s.draws>0;});
 await p.screenshot({path:folder+'/default-entry.png',animations:'disabled'});
 await p.keyboard.press('g');
 const rows=[],writes=[];
 cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
  const i=rows.length;rows.push({i,t:metadata.timestamp});writes.push(writeFile(folder+'/img'+i+'.jpg',Buffer.from(data,'base64')));void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:77,maxWidth:800,maxHeight:500,everyNthFrame:1});
 const trace=await p.evaluate(async()=>{const hud=document.querySelector('[data-native-flight]'),out=[];
  while(Number(hud.dataset.phase)<.92&&out.length<1200){await new Promise(r=>requestAnimationFrame(r));out.push([performance.now(),hud.dataset.phase,...window.__ATLAS_EXPLORE__.getFlightVector().position]);if(!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive)break;}return out;});
 await cdp.send('Page.stopScreencast');await Promise.all(writes);assert(rows.length>=15);assert(Number(trace.at(-1)[1])>.89);
 const f=rows.flatMap((row,i)=>["file 'img"+i+".jpg'",'duration '+(i+1<rows.length?Math.max(.001,rows[i+1].t-row.t):.1)]);
 await writeFile(folder+'/frames.txt',f.join('\n')+'\n');await writeFile(folder+'/sequence.json',JSON.stringify({format:'CDP composited viewport; timestamp seconds, monotone game phase, actual ship world position',rows,trace},null,1));
 const enc=spawnSync('ffmpeg',['-loglevel','error','-y','-f','concat','-safe','0','-i','frames.txt','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-c:v','libx264','-threads','1','-bf','0','-fps_mode','vfr','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','flight.mp4'],{cwd:folder,stdio:'inherit'});assert.equal(enc.status,0);
 console.log(JSON.stringify({frames:rows.length,elapsed:rows.at(-1).t-rows[0].t,from:trace[0][1],to:trace.at(-1)[1]}));
} finally {await browser.close();}
