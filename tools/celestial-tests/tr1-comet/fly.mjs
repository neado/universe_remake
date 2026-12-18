// Record the real browser compositor (NOT a slide show or a montage).
// Frame timestamps come from Chrome. No cuts, camera writes, or post colour.
// Requires system ffmpeg with H.264. The two positional arguments are the
// frozen Explore product and a private, empty output directory.
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const {chromium}=createRequire(process.env.ATLAS_BROWSER_PACKAGE || import.meta.url)('playwright'),product=resolve(process.argv[2]),out=resolve(process.argv[3]),frames=join(out,'compositor');await mkdir(frames,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 const page=await b.newPage({viewport:{width:1060,height:696},deviceScaleFactor:1,locale:'zh-CN'});page.setDefaultTimeout(120000);
 await page.goto(pathToFileURL(product).href+'?system=trappist-seven',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='trappist-seven');
 await page.keyboard.press('g');await page.locator('.colony-filter-pill').filter({hasText:'全部'}).click();
 const hud=page.locator('[data-native-flight]');const get=()=>hud.evaluate(h=>({route:h.dataset.route,open:!h.hidden&&!h.querySelector('[data-native-flight-action=compare]').hidden,reading:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,active:window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive,ship:window.__ATLAS_EXPLORE__.getFlightVector().position}));
 const baseline=await get();assert(!baseline.active);
 const session=await page.context().newCDPSession(page),list=[],writes=[],telemetry=[];
 session.on('Page.screencastFrame',ev=>{const name='p'+String(list.length).padStart(5,'0')+'.jpg';
   list.push({name,t:ev.metadata.timestamp});writes.push(writeFile(join(frames,name),Buffer.from(ev.data,'base64')));session.send('Page.screencastFrameAck',{sessionId:ev.sessionId}).catch(()=>{});});
 await session.send('Page.startScreencast',{format:'jpeg',quality:89,maxWidth:1060,maxHeight:696,everyNthFrame:1});
 await page.locator('.colony-item[data-body-id="tr1-comet"] strong').click();
 await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.route==='deep-approach:tr1-comet'); // no second G, no later input
 const start=Date.now();let latest=baseline;
 while(Date.now()-start<360000){await page.waitForTimeout(550);latest=await get();telemetry.push({ms:Date.now()-start,...latest});
 if(!latest.active)break;assert.equal(latest.route,'deep-approach:tr1-comet');assert(!latest.open&&latest.reading?.geometryMounted&&latest.reading.mode===0);}
 await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route&&!document.querySelector('[data-native-flight]').dataset.rendererState); const naturalExit=await get(); assert(!naturalExit.reading&&!naturalExit.route&&!naturalExit.open); await session.send('Page.stopScreencast');await Promise.all(writes);assert(!latest.active);assert(telemetry.filter(t=>t.active).length>12);assert(!telemetry.some(t=>t.open));assert(list.length>30);const xyz=telemetry.filter(t=>t.active).map(t=>t.ship);const travel=xyz.slice(1).reduce((s,p,i)=>s+Math.hypot(...p.map((x,j)=>x-xyz[i][j])),0);assert(travel>3,travel);
 const manifest=[];for(let i=0;i<list.length;i++){manifest.push("file '"+list[i].name+"'");if(i+1<list.length)manifest.push('duration '+Math.max(.001,list[i+1].t-list[i].t).toFixed(6));}
 await writeFile(join(frames,'frames.txt'),manifest.join('\n')+'\n');
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','1','-i',join(frames,'frames.txt'),'-fps_mode','vfr','-vf','setsar=1','-c:v','libx264','-threads','2','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',join(out,'flythrough.mp4')],{stdio:'inherit'});
 const sha=p=>readFile(p).then(x=>createHash('sha256').update(x).digest('hex'));
 await writeFile(join(out,'capture.json'),JSON.stringify({route:"deep-approach:tr1-comet",source:'CDP Page.screencastFrame (Chrome compositor), original presentation timestamps, uninterrupted, audio absent',action:'Cold selection from real guide. One click on comet name; no second G, scrub, pause or further input until the route ends naturally.',travelUnits:travel,dimensions:[1060,696],productSha:await sha(product),videoSha:await sha(join(out,'flythrough.mp4')),firstFrameTimestamp:list[0].t,lastFrameTimestamp:list.at(-1).t,frameCount:list.length,baseline,naturalExit,telemetry},null,2));
 console.log('RECORDED',list.length,'compositor frames',latest.phase);
}finally{await b.close();}
