// Usage: node replay.cjs /path/to/evidence /path/to/chromium
// Only genuine player inputs; all page.evaluate calls are read-only observations.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const out=path.resolve(process.argv[2]),exe=process.argv[3];const raw=path.join(out,'frames');fs.mkdirSync(raw,{recursive:true});
const file=path.join(out,'products/explore/atlas-explore.html'),route='deep-approach:arr-desert';
const resume=process.argv.includes('--resume-focus'), old=process.argv.includes('--old'),cold=process.argv.includes('--cold'),steps={},notes=[],issues=[];let page,browser;let cdp;
const server=http.createServer((req,res)=>{if(!req.url.startsWith('/explore/atlas-explore.html')){res.writeHead(404);return res.end();}res.setHeader('Content-Type','text/html; charset=utf-8');fs.createReadStream(file).pipe(res);});
const stopServer=()=>new Promise(r=>server.close(r));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
 browser=await chromium.launch({executablePath:exe,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--mute-audio']});
 page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'zh-CN'});page.setDefaultTimeout(60000);
 page.on('pageerror',err=>{issues.push(err.message);console.error('GAME ERROR:',err.message);});page.on('console',msg=>{if(msg.type()==='error'&&/shader|WebGLProgram|Native flight effect failed/i.test(msg.text())){issues.push(msg.text());console.error('RENDER ERROR:',msg.text());}});
 const status=()=>page.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,s=api.getStatus(),h=document.querySelector('[data-native-flight]'),f=document.activeElement;return {
 system:s.systemId,dive:s.wonderDiveActive,body:s.wonderDiveBodyId,camera:s.cameraMode,position:api.getFlightVector().position,velocity:api.getFlightVector().velocity,speed:s.speed,locked:s.lockedWonderId,warp:s.intraWarp,
 route:h?.dataset.route||'',hudVisible:!!h&&!h.hidden,held:h?.dataset.held,phase:Number(h?.dataset.phase),pose:h?.dataset.heldCamera?JSON.parse(h.dataset.heldCamera):null,
 readout:h?.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,focus:f?.dataset.nativeFlightAction||f?.id||f?.tagName};});
 const state=async k=>{steps[k]=await status();console.log(k,JSON.stringify(steps[k]));return steps[k];};
 const frame=async(name,caption)=>{await page.screenshot({path:path.join(raw,name+'.png'),timeout:90000});console.log('frame',name);notes.push({file:'frames/'+name+'.png',caption});};
 const ctl=k=>page.locator('[data-native-flight-action="'+k+'"]');
 const key=k=>page.keyboard.press(k);
 const waitRead=i=>page.waitForFunction(i=>{const d=document.querySelector('[data-native-flight]')?.dataset.rendererState;if(!d)return false;const r=JSON.parse(d);return r.id==='arr-desert'&&r.drawnMode===i&&r.draws>0&&r.visible;},i,{timeout:90000});
 const guide=async id=>{let el=page.locator('.colony-item[data-body-id="'+id+'"] strong');if(!await el.isVisible()){await key('g');await page.locator('.colony-filter-pill').first().waitFor({state:'visible'});await page.locator('.colony-filter-pill').filter({hasText:'行星/卫星'}).click();}await el.waitFor({state:'visible'});return el;};
 const phase=async n=>{const input=ctl('scrub');await input.focus();await key('End');await key('Home');
  for(let i=0;i<Math.floor(n/10);i++)await key('PageUp'); // Chromium increments range by 10%, normally 10 steps
  let value=Number(await input.inputValue());for(let k=0;k<110&&value!==n;k++,value=Number(await input.inputValue()))await key(value>n?'ArrowLeft':'ArrowRight');
  await page.waitForFunction(n=>{const h=document.querySelector('[data-native-flight]');return h.dataset.held==='true'&&Math.abs(Number(h.dataset.phase)-n/100)<.0002;},n);
  let last=null,streak=0;for(let i=0;i<140;i++){const s=await status(),v=JSON.stringify(s.pose);if(s.pose&&last===v){if(++streak>=3)return s;}else streak=0;last=v;await page.waitForTimeout(250);}throw Error('Camera did not settle at '+n);};
 const exit=async()=>{await ctl('exit').click();await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);};
 await page.goto('http://127.0.0.1:'+server.address().port+'/explore/atlas-explore.html?system=arrakis-dune',{waitUntil:'domcontentloaded',timeout:100000});
 await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='arrakis-dune',null,{timeout:120000});const skip=page.locator('#btn-skip-opening');if(await skip.isVisible())await skip.click();
 const perf=async()=>page.evaluate(async()=>{const ticks=[];let prev;await new Promise(done=>{function f(t){if(prev!=null)ticks.push(t-prev);prev=t;if(ticks.length>=18)done();else requestAnimationFrame(f);}requestAnimationFrame(f);});return ticks;});
 const enter=async()=>{const link=await guide('arr-desert');await link.click();await ctl('launch').waitFor({state:'visible'});await waitRead(0);};
 if(cold){
   // Record the browser compositor; no injection into camera, clock or renderer.
   const target=await guide('arr-desert');await state('guide');cdp=await page.context().newCDPSession(page);
   const film=path.join(out,'film-tmp');fs.mkdirSync(film,{recursive:true});const stamps=[];let on=true;
   cdp.on('Page.screencastFrame',e=>{cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});if(!on)return;const i=stamps.length;stamps.push(e.metadata.timestamp);
     fs.writeFileSync(path.join(film,String(i).padStart(5,'0')+'.jpg'),Buffer.from(e.data,'base64'));});
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:82,maxWidth:1280,maxHeight:800,everyNthFrame:1});await target.click();await ctl('launch').waitFor({state:'visible'});await waitRead(0);
   const begin=Date.now();await state('coldEntry');let count=0;
   while(Date.now()-begin<900000){let st=await status();if(!st.dive)break;if(!st.readout?.visible)throw Error('Default terrain dropped');if(count===0||count===4||count===10)await frame('cold-'+String(count).padStart(2,'0'),'无第二次 G 的连续默认巡飞取帧 '+count);count++;await page.waitForTimeout(1100);}
   await state('coldEnd');on=false;await cdp.send('Page.stopScreencast');fs.writeFileSync(path.join(out,'cold-flight-log.json'),JSON.stringify({stamps,steps,frames:notes,elapsedMs:Date.now()-begin},null,2));assert(stamps.length>9 && !steps.coldEnd.dive && !steps.coldEnd.route && !issues.length);return;
 }
 if(process.argv.includes('--near-probe')){await enter();await key('g');await waitRead(0);for(const n of [52,72,88]){await phase(n);await waitRead(0);await state('p'+n);await frame('p'+n,'原生飞掠分层检查');}return;}
 let s;
 if(resume){
   const prev=JSON.parse(fs.readFileSync(path.join(out,'session-before-focus.json'),'utf8'));assert(prev.steps.afterFlight && prev.steps.reentered && prev.steps.escape && !prev.issues.length);
   Object.assign(steps,prev.steps);notes.push(...prev.frames.filter(f=>!f.file.endsWith('09-auto.png')));
   steps.resumeSession='Fresh real browser on same frozen bytes. First session observed immediate Esc before UI sync; this session rechecks full settled exit and neighbour; retakes 09-auto only.';
   await enter();await ctl('launch').click();await waitRead(0);await exit();
 }else{
 await enter();s=await state('entered');assert(s.dive && s.body==='arr-desert' && s.route===route && s.readout.mode===0);assert(s.readout.draws>0);assert.equal(s.focus,'explore-canvas');
 await key('g');await waitRead(0);s=await state('opened');assert.equal(s.focus,'compare');
 for(const [n,code,cap] of [[2,'far','轨道首景：同一谷口与星环轮廓，地形已随抵近自动装载。'],[34,'fork','中距：主谷与支沟交汇，开阔台地和凹陷层次。'],[73,'scree','近掠：阳面阶壁和背光崩塌堆落入同一谷底。']]){
  await phase(n);await waitRead(0);await state(code);await frame(code,cap);if(old){
    if(code==='scree')steps.newPerformanceMs=await perf();
    await ctl('compare').click();await waitRead(1);await state('old-'+code);await frame('old-'+code,'同一时刻与相机，原版天然色。'+cap);
    if(code==='scree')steps.oldPerformanceMs=await perf();
    await ctl('compare').click();await waitRead(0);await state('return-'+code);
  }if(!old&&code==='scree'){steps.performanceMs=await perf();console.log('PERFORMANCE',steps.performanceMs);}
 }
 if(old){assert(!issues.length);return;}
 await phase(52);await waitRead(0);await state('optical');await frame('03-canyon','固定机位 A：阳照阶壁、崩落体和遮蔽的谷底。');
 await ctl('compare').click();await waitRead(1);await state('contours');await frame('04-contours','固定机位 B：同一真实网格的 500 m 等高线。');
 await ctl('compare').click();await waitRead(0);await state('opticalReturn');await page.screenshot({path:path.join(out,'control-return.png')});
 await phase(91);await state('other');await frame('05-headwall','沿主谷的反向侧壁与阶地，上方天空可作深度对照。');
 await phase(18);await ctl('compare').click();await waitRead(1);await frame('06-map','高轨测高：分支峡谷地形并非整球深色条纹。');
 await ctl('launch').click();await waitRead(0);s=await state('closedToNatural');assert.equal(s.readout.mode,0); // stale HUD telemetry ignored when closed
 await key('g');await waitRead(0);await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.held==='false');s=await state('reset');assert.equal(s.readout.mode,0);assert.equal(s.focus,'compare');assert.equal(s.held,'false');
 await phase(85);await frame('07-reopen','重开仍为天然色；末段掠过上游崩塌地。');
 await exit();s=await state('takeover');assert.equal(s.focus,'explore-canvas');assert.equal(s.dive,false);
 const start=s.position;await page.keyboard.down('w');await page.waitForTimeout(2850);await page.keyboard.up('w');s=await state('afterFlight');assert(Math.hypot(...s.position.map((v,i)=>v-start[i]))>.03,'W did not move ship');await frame('08-flight','退出巡飞后 W 推进：原生飞船和普通场景接管。');
 }
 await enter();await frame('09-auto','普通路线重入，无需先开启观测，天然色已开始绘制。');await ctl('launch').click();await waitRead(0);s=await state('reentered');assert.equal(s.readout.mode,0);await key('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route && document.activeElement.id==='explore-canvas');s=await state('escape');assert.equal(s.focus,'explore-canvas');
 const ice=await guide('arr-ice');await ice.click();await page.waitForFunction(()=>{const s=window.__ATLAS_EXPLORE__.getStatus();return s.wonderDiveActive&&s.wonderDiveBodyId==='arr-ice';});await page.waitForTimeout(900);s=await state('neighborIce');assert.notEqual(s.route,route);assert.notEqual(s.readout?.id,'arr-desert');await page.screenshot({path:path.join(out,'neighbor-ice.png')});await key('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);
 const neighbor=await guide('arr-lava');await neighbor.click();await ctl('launch').waitFor({state:'visible'});await key('g');
 await page.waitForFunction(()=>{const d=document.querySelector('[data-native-flight]')?.dataset.rendererState;return d&&JSON.parse(d).id==='arr-lava';});s=await state('neighbor');assert.equal(s.readout.id,'arr-lava');assert.notEqual(s.route,route);
 await page.screenshot({path:path.join(out,'neighbor.png')});await exit();
 if(issues.length)throw Error('Renderer errors: '+issues.join(';'));console.log('CAPTURE COMPLETE');
 }catch(error){if(page){try{console.error('Failure status',JSON.stringify(await page.evaluate(()=>({hud:document.querySelector('[data-native-flight]')?.innerText,focus:document.activeElement?.outerHTML.slice(0,130),errors:document.querySelector('[data-native-flight]')?.dataset?.rendererState}))));}catch{}}throw error;}finally{fs.writeFileSync(path.join(out,(cold?'cold-session.json':'capture-log.json')),JSON.stringify({steps,frames:notes,issues},null,2)+'\n');await browser?.close();await stopServer();}})().catch(e=>{console.error(e);process.exitCode=1;});
