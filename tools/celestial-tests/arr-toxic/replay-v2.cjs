'use strict';
// Real controls only. API reads are observations, never scene mutations or input shortcuts.
const {chromium}=require('playwright'),sharp=require('sharp'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const [dist,out,src]=process.argv.slice(2); assert.ok(dist&&out&&/^[a-f0-9]{40,64}$/.test(src));
const legacy=process.env.ARR_TOXIC_LEGACY==='1',target='arr-toxic',route='deep-approach:arr-toxic',sys='arrakis-dune',viewport={width:1152,height:760};
const sha=b=>createHash('sha256').update(b).digest('hex'), read=p=>fs.readFileSync(p), json=(n,obj)=>fs.writeFileSync(path.join(out,n),JSON.stringify(obj,null,2)+'\n');
const names=['atlas-drift.html','explore/atlas-explore.html'];
fs.mkdirSync(path.join(out,'products/explore'),{recursive:true});const products={};
for(const n of names){const b=read(path.join(dist,n));fs.writeFileSync(path.join(out,'products',n),b);products[n]={file:'products/'+n,sha256:sha(b)};}
const build=sha(names.map(n=>n+' '+products[n].sha256+'\n').join('')), frames=[],pairs=[],errors=[];
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--font-render-hinting=none']});
  const page=await browser.newPage({viewport,deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'reduce'});page.setDefaultTimeout(75000);
  const action=k=>page.locator('[data-native-flight-action="'+k+'"]'),hud=page.locator('[data-native-flight]'),guide=page.locator('#btn-colony');
  const raf=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const state=()=>hud.evaluate(h=>({route:h.dataset.route,held:h.dataset.held,pose:JSON.parse(h.dataset.heldCamera||'null'),phase:Number(h.dataset.phase),read:JSON.parse(h.dataset.rendererState||'null'),focus:document.activeElement?.dataset?.nativeFlightAction||document.activeElement?.id||document.activeElement?.tagName,system:window.__ATLAS_EXPLORE__.getStatus().systemId,mode:window.__ATLAS_EXPLORE__.getStatus().cameraMode,dive:window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId,active:window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive,focusTag:document.activeElement?.tagName}));
  const waitMode=k=>page.waitForFunction(k=>{const d=document.querySelector('[data-native-flight]')?.dataset;const r=JSON.parse(d?.rendererState||'null');return r?.mode===k&&r.drawnMode===k&&r.draws>0;},k);
  const snap=async(n,caption)=>{await raf();const b=await page.screenshot({path:path.join(out,n),animations:'disabled',timeout:60000});frames.push({file:n,caption,sha256:sha(b),origin:'game-capture',captureScope:'viewport',viewport:[viewport.width,viewport.height],route,build});return b;};
  const choose=async id=>{
    const link=page.locator('[data-body-id="'+id+'"] strong');
    for(let retry=0;retry<5;retry++){
      if(await link.isVisible()) {try{await link.click({timeout:2500});return;}catch{}}
      if(await guide.isVisible()){await guide.click();await page.waitForTimeout(270);}
      else {await page.keyboard.press('Escape');await page.waitForTimeout(350);}
    }
    throw Error('visible guide navigation unavailable for '+id);
  };
  page.on('pageerror',e=>errors.push(e.message));page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,350));});
  try{
    await page.goto(pathToFileURL(path.resolve(out,'products/explore/atlas-explore.html')).href+'?system='+sys,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus()?.systemId==='arrakis-dune');await page.evaluate(()=>document.fonts.ready);console.log('loaded');
    await choose(target);await hud.waitFor({state:'visible'});await waitMode(0);let defaultEntry=await state();assert.equal(defaultEntry.active,true);assert.ok(await action('compare').isHidden());if(!legacy)await snap('00-default-entry.png','玩家从导览抵近 · 未按 G 默认可见的云层');await page.keyboard.press('g');await waitMode(0);const entered=await state();assert.equal(entered.route,route);assert.equal(entered.dive,target);assert.equal(entered.focus,'compare');console.log('enter',entered.read.label);
    const poses=legacy?[8,28,53]:[8,28,53,76],views=['远景云盘与剪切带','中景云墙钩线','云眼内外层近掠','离场云盘边缘'];
    const roi={left:535,top:342,width:90,height:102};
    // Uninterrupted flight, deterministic navigation only through production controls.
    const scrubTo=async phase=>{const sl=action('scrub');await sl.focus();await page.keyboard.press('Home');for(let j=0;j<phase;j++)await page.keyboard.press('ArrowRight');await page.waitForFunction(v=>Math.abs(Number(document.querySelector('[data-native-flight]').dataset.phase)-v/100)<.001,phase);await raf();};
    await scrubTo(6);await action('hold').click();
    const flight=await page.evaluate(async()=>{const t=[],v=[],h=document.querySelector('[data-native-flight]');
      for(let i=0;i<36;i++){await new Promise(requestAnimationFrame);t.push(performance.now());v.push({phase:+h.dataset.phase,pos:window.__ATLAS_EXPLORE__.getFlightVector().position});}
      const dt=t.slice(1).map((n,i)=>n-t[i]).sort((a,b)=>a-b);
      return {samples:v,intervalsMs:t.slice(1).map((n,i)=>n-t[i]),medianMs:dt[17],p90Ms:dt[31],renderer:'ANGLE SwiftShader',viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};});
    assert.ok(flight.samples.at(-1).phase>flight.samples[0].phase && Math.hypot(...flight.samples.at(-1).pos.map((p,i)=>p-flight.samples[0].pos[i]))>.1);
    json('flight.json',flight);
    if(!legacy){
      // Separate capture from timing: record only the real continuously rendered WebGL canvas.
      // No RAF timestamp override, phase teleports, scene mutations, or generated frames.
      await scrubTo(8);await action('hold').click();
      const movie=await page.evaluate(async()=>{
        const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0],h=document.querySelector('[data-native-flight]');
        const stream=c.captureStream(16),rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1200000}),chunks=[];
        const done=new Promise((res,rej)=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onerror=e=>rej(e.error);rec.onstop=()=>res(new Blob(chunks,{type:'video/webm'}));});
        rec.start();const start=performance.now(),first=+h.dataset.phase;let last=first,n=0;
        while(h.dataset.route==='deep-approach:arr-toxic' && last<.65 && performance.now()-start<95000){await new Promise(requestAnimationFrame);last=+h.dataset.phase;n++;}
        rec.stop();const blob=await done;stream.getTracks().forEach(t=>t.stop());
        const data=await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result.split(',')[1]);fr.readAsDataURL(blob)});
        return {data,first,last,n,ms:performance.now()-start,width:c.width,height:c.height};
      });
      assert.ok(movie.last>movie.first+.28);fs.writeFileSync(path.join(out,'continuous-flight.webm'),Buffer.from(movie.data,'base64'));delete movie.data;json('continuous.json',movie);
    }
    for(const [i,phase] of poses.entries()){
      const scrub=action('scrub');await scrubTo(phase);
      await page.waitForFunction(v=>Math.abs(Number(document.querySelector('[data-native-flight]').dataset.phase)-v/100)<.001,phase);await raf();
      let A=await state();assert.equal(A.held,'true');assert.equal(A.read.mode,0);
      const a=await snap(String(i*2+1).padStart(2,'0')+'-visible.png',views[i]+' · '+phase+'% 巡飞机位，550 nm 可见云顶');
      await action('compare').click();await waitMode(1);await raf();let B=await state();assert.deepEqual(A.pose,B.pose);assert.equal(B.read.mode,1);
      const b=await snap(String(i*2+2).padStart(2,'0')+'-absorption.png',views[i]+' · 同机位 365 nm 模拟吸收带');
      const raw=async v=>sharp(v).extract(roi).removeAlpha().raw().toBuffer();
      const [p,q]=await Promise.all([raw(a),raw(b)]);let diff=0,changed=0,Ya=0,Yb=0;for(let z=0;z<p.length;z+=3){let mx=0;for(let c=0;c<3;c++){const d=Math.abs(p[z+c]-q[z+c]);mx=Math.max(mx,d);diff+=d;}
        if(mx>8)changed++;Ya+=p[z]*.2126+p[z+1]*.7152+p[z+2]*.0722;Yb+=q[z]*.2126+q[z+1]*.7152+q[z+2]*.0722;}
      const n=p.length/3;const result={phase,roi,totalPixels:n,maxChannelOver8:changed,rgbMAE:diff/p.length,Yvisible:Ya/n,Yabsorption:Yb/n,A,B,frames:[frames.at(-2).file,frames.at(-1).file]};pairs.push(result);console.log('pair',phase,changed,result.rgbMAE);
      await action('compare').click();await waitMode(0);await raf();const buf=await page.screenshot();const restored=await raw(buf);let err=0;for(let z=0;z<p.length;z++)err+=Math.abs(restored[z]-p[z]);result.restoreMAE=err/p.length;assert.ok(result.restoreMAE<.5);if(i===poses.length-1){await action('compare').click();await waitMode(1);}
    }
    // Choose a focused button (not a text input) before the G test.
    if(legacy){json('matched.json',{method:'Original archived shader routed on new common flight path and development host, unchanged viewport/exposure/phase; not original release screenshots.',pairs,frames,defaultEntry,flight});return;}
    const preClose=await state();assert.equal(preClose.read.mode,1);await page.keyboard.press('g');await action('compare').waitFor({state:'hidden'});const closed=await state();assert.equal(closed.read.mode,0);assert.equal(closed.focusTag,'CANVAS');await page.keyboard.press('g');await waitMode(0);let reopened=await state();assert.equal(reopened.read.mode,0);assert.equal(reopened.focus,'compare');
    await action('exit').click();await hud.waitFor({state:'hidden'});await raf();const exited=await state();assert.equal(exited.route,'');assert.equal(exited.focusTag,'CANVAS');assert.equal(exited.active,false);
    await page.keyboard.press('1');await raf();const pos=()=>page.evaluate(()=>window.__ATLAS_EXPLORE__.getFlightVector());const before=await pos();await page.waitForTimeout(2500);await page.keyboard.down('w');await page.waitForTimeout(1300);await page.keyboard.up('w');await raf();const after=await pos();const distance=Math.hypot(...after.position.map((x,i)=>x-before.position[i]));assert.ok(distance>.0001);
    await choose('arr-desert');await page.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId==='arr-desert'&&window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await raf();const neighbor=await state();assert.notEqual(neighbor.route,route);assert.equal(neighbor.dive,'arr-desert');assert.equal(neighbor.active,true);assert.notEqual(neighbor.read?.id,target);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await page.waitForTimeout(1200);await choose(target);await waitMode(0);const returned=await state();assert.equal(returned.route,route);
    assert.ok(pairs.every(p=>p.maxChannelOver8>=500&&p.rgbMAE>1),'insufficient physical target change in fixed viewport region');
    assert.deepEqual(errors.filter(s=>!/favicon/i.test(s)),[]);
    const font=execFileSync('fc-match',['Noto Sans CJK SC:lang=zh-cn','--format','%{family}'],{encoding:'utf8'});assert.match(font,/Noto Sans CJK/);
    const report={id:target,sourceCommit:src,build,registeredRoute:route,scope:'temporary isolated integration of the exact target-local patch, using native Explore entry, camera and canvas; not merged',environment:{browser:browser.version(),viewport,font},defaultEntry,entered,pairs,returned,flight,preClose,closed,reopened,exited,movement:{before,after,distanceGameUnits:distance},neighbor,errors};json('trial.json',report);
    const w=460,h=304,rows=Math.ceil(frames.length/2),tiles=[];for(let k=0;k<frames.length;k++){let img=await sharp(path.join(out,frames[k].file)).resize(w,h,{fit:'contain'}).png().toBuffer();const x=(k%2)*w,y=Math.floor(k/2)*(h+32);tiles.push({input:img,left:x,top:y},{input:Buffer.from('<svg width="460" height="32" xmlns="http://www.w3.org/2000/svg"><text x="8" y="23" font-family="Noto Sans CJK SC" fill="#f9e4ad" font-size="16">'+(k+1)+' · '+frames[k].caption+'</text></svg>'),left:x,top:y+h});}
    await sharp({create:{width:2*w,height:rows*(h+32),channels:3,background:'#0a1422'}}).composite(tiles).png().toFile(path.join(out,'sheet.png'));
    const file=n=>({file:n,sha256:sha(read(path.join(out,n)))});json('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id:target,sourceCommit:src,build,products,routes:{[route]:{kind:'flight-scene',entry:'Explore 星系直达 → 天体导览 → 翡翠毒雾外巨星 → G',exit:'返回飞行并接管按钮退出本路线，1 转追尾后 W 向前，位移见 trial',reset:'G 关闭并重开校验 550 nm 弱吸收及真实绘制',focus:'比较键获焦，退出时原生游戏画布获焦',neighbor:'同星系 arr-desert 行星导览不显示 arr-toxic HUD 或材质读数',change:{action:'固定 '+poses[0]+'% 机位，通过切换实景对照将同一区域从 550 nm 切至 365 nm；两幅未裁切 PNG 的区域亮度码值均值',channel:'main-renderer',before:pairs[0].Yvisible,after:pairs[0].Yabsorption},report:file('trial.json')}},frames,sheet:file('sheet.png')});
    console.log('completed, movement',distance,build);
  }catch(e){console.error('focus/status',await state().catch(()=>null),'errors',errors);await page.screenshot({path:path.join(out,'failure-debug.png'),timeout:10000}).catch(()=>null);throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
