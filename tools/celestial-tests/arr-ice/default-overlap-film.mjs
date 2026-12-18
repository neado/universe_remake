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
 await p.keyboard.press('g'); // star catalogue, before the flight
 const row=p.locator('button.colony-item[data-body-id="arr-ice"] strong');await row.waitFor();
 const rows=[],writes=[];
 cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
  const i=rows.length;rows.push({i,t:metadata.timestamp});writes.push(writeFile(folder+'/img'+i+'.jpg',Buffer.from(data,'base64')));void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:77,maxWidth:800,maxHeight:500,everyNthFrame:1});
 await row.click(); // last input until automatic exit
 await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId==='arr-ice');
 // Complementary full-viewport PNGs from the uninterrupted default pass.
 // Renderer draws are used only as read-only sampling marks, not to steer the flight.
 const ordinary=(async()=>{const info=[];
  for(const n of [39,66,88]){await p.waitForFunction(n=>{const e=document.querySelector('[data-native-flight]'),v=JSON.parse(e.dataset.rendererState||'null');
    return window.__ATLAS_EXPLORE__.getStatus().activeDiveActive && v?.draws>=n;},n,{timeout:225000,polling:240});
   const rec=await p.evaluate(()=>{const e=document.querySelector('[data-native-flight]');return {readout:JSON.parse(e.dataset.rendererState),active:window.__ATLAS_EXPLORE__.getStatus().activeDiveActive,position:window.__ATLAS_EXPLORE__.getFlightVector().position,route:e.dataset.route,compareVisible:!e.querySelector('[data-native-flight-action="compare"]').hidden};});
   assert(rec.active&&!rec.compareVisible&&rec.readout.mode===0);const file='default-draw-'+n+'.png';await p.screenshot({path:folder+'/'+file,animations:'disabled'});info.push({file,...rec});
  }await writeFile(folder+'/ordinary.json',JSON.stringify(info,null,2));})();
 const trace=await p.evaluate(async()=>{const hud=document.querySelector('[data-native-flight]'),out=[],api=window.__ATLAS_EXPLORE__,start=performance.now();
  while(performance.now()-start<360000){await new Promise(r=>requestAnimationFrame(r));const s=api.getStatus(),m=JSON.parse(hud.dataset.rendererState||'null');
   const open=!hud.querySelector('[data-native-flight-action="compare"]').hidden;
   out.push({t:performance.now(),active:s.activeDiveActive,id:s.wonderDiveBodyId,route:hud.dataset.route,open,mode:m?.mode,draws:m?.draws,position:api.getFlightVector().position,preset:s.qualityMode});
   if(!s.activeDiveActive)break;
  }return out;});
 await ordinary;await cdp.send('Page.stopScreencast');await Promise.all(writes);
 assert(rows.length>=15 && trace.length>35 && trace.at(-1).active===false);
 assert(!trace.some(v=>v.active && v.open));assert(trace.some(v=>v.mode===0 && v.draws>25));
 const f=rows.flatMap((row,i)=>["file 'img"+i+".jpg'",'duration '+(i+1<rows.length?Math.max(.001,rows[i+1].t-row.t):.1)]);
 await writeFile(folder+'/frames.txt',f.join('\n')+'\n');await writeFile(folder+'/sequence.json',JSON.stringify({format:'CDP composited viewport; timestamp seconds; default from selection through automatic exit; public API read-only status and ship position, no input after selecting arr-ice',rows,trace},null,1));
 const enc=spawnSync('ffmpeg',['-loglevel','error','-y','-f','concat','-safe','0','-i','frames.txt','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-c:v','libx264','-threads','1','-bf','0','-fps_mode','vfr','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart','flight.mp4'],{cwd:folder,stdio:'inherit'});assert.equal(enc.status,0);
 console.log(JSON.stringify({frames:rows.length,elapsed:rows.at(-1).t-rows[0].t,samples:trace.length,autoExit:!trace.at(-1).active,neverOpened:!trace.some(x=>x.active&&x.open)}));
} finally {await browser.close();}
