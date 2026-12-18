'use strict';
// Real controls only. API reads are observations, never scene mutations or input shortcuts.
const {chromium}=require('playwright'),sharp=require('sharp'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const [dist,out,src]=process.argv.slice(2); assert.ok(dist&&out&&/^[a-f0-9]{40,64}$/.test(src));
const legacy=process.env.ARR_TOXIC_VARIANT!=='new',target='arr-toxic',route='deep-approach:arr-toxic',sys='arrakis-dune',viewport={width:1152,height:760};
const sha=b=>createHash('sha256').update(b).digest('hex'), read=p=>fs.readFileSync(p), json=(n,obj)=>fs.writeFileSync(path.join(out,n),JSON.stringify(obj,null,2)+'\n');
const names=['atlas-drift.html','explore/atlas-explore.html'];
fs.mkdirSync(path.join(out,'products/explore'),{recursive:true});const products={};
for(const n of names){const b=read(path.join(dist,n));fs.writeFileSync(path.join(out,'products',n),b);products[n]={file:'products/'+n,sha256:sha(b)};}
const build=sha(names.map(n=>n+' '+products[n].sha256+'\n').join('')), frames=[],pairs=[],errors=[];
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--font-render-hinting=none']});
  const page=await browser.newPage({viewport,deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'reduce'});page.setDefaultTimeout(75000);
  // Read actual draw matrices and renderer state through Three's devtools event.
  // Never set cameras, mesh/material properties or the simulation clock.
  await page.addInitScript(()=>{
   const scenes=[],renderers=[];window.__THREE_DEVTOOLS__=new EventTarget();
   window.__THREE_DEVTOOLS__.addEventListener('observe',e=>{if(e.detail.isScene)scenes.push(e.detail);if(e.detail.isWebGLRenderer)renderers.push(e.detail);});
   window.q4Read=()=>{let mesh;for(const s of scenes){const o=s.getObjectByName('云顶剪切边界');if(o&&o.parent){mesh=o;break;}}if(!mesh)return null;
    const m=mesh.modelViewMatrix,r=mesh.geometry.parameters.radius/1.024;
    const cam=mesh.position.clone().set(0,0,0).applyMatrix4(m.clone().invert()).divideScalar(r);
    const axis=cam.clone().set(.64,.195,.743).normalize(),angle=cam.clone().addScaledVector(axis,-1.024).angleTo(axis)*180/Math.PI;
    const ren=renderers.find(x=>x.domElement===document.getElementById('explore-canvas'))??renderers.at(-1);
    return {localCameraInRadii:cam.toArray(),eyeIncidenceDeg:angle,exposure:ren?.toneMappingExposure,toneMapping:ren?.toneMapping,renderQuaternion:mesh.quaternion.clone().setFromRotationMatrix(m.clone().extractRotation(m)).toArray()};
   };
  });
  const action=k=>page.locator('[data-native-flight-action="'+k+'"]'),hud=page.locator('[data-native-flight]'),guide=page.locator('#btn-colony');
  const raf=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const state=()=>hud.evaluate(h=>({geometry:window.q4Read(),route:h.dataset.route,held:h.dataset.held,pose:JSON.parse(h.dataset.heldCamera||'null'),phase:Number(h.dataset.phase),read:JSON.parse(h.dataset.rendererState||'null'),focus:document.activeElement?.dataset?.nativeFlightAction||document.activeElement?.id||document.activeElement?.tagName,system:window.__ATLAS_EXPLORE__.getStatus().systemId,mode:window.__ATLAS_EXPLORE__.getStatus().cameraMode,dive:window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId,active:window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive,focusTag:document.activeElement?.tagName}));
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
    await choose(target);await hud.waitFor({state:'visible'});await waitMode(0);let defaultEntry=await state();assert.equal(defaultEntry.active,true);assert.ok(await action('compare').isHidden());if(!legacy||process.env.ARR_TOXIC_VARIANT==='old-native'){
     await snap('00-default-entry.png','导览抵近：未按 G 的原生默认云层');
     await page.evaluate(()=>{const cn=document.querySelector('#explore-canvas'),stream=cn.captureStream(16);
       const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1500000}),chunks=[];
       window.q4Movie=new Promise((resolve,reject)=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onerror=e=>reject(e.error);rec.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const fr=new FileReader();fr.onload=()=>resolve(fr.result.split(',')[1]);fr.readAsDataURL(new Blob(chunks,{type:'video/webm'}));};});
       rec.start();const flight={samples:[],start:performance.now(),done:false};window.q4Flight=flight;
       const track=()=>{const api=window.__ATLAS_EXPLORE__,p=api.getStatus();if(!p.wonderDiveActive||p.wonderDiveBodyId!=='arr-toxic'){flight.end=performance.now();flight.done=true;rec.stop();return;}
       flight.samples.push({ms:performance.now()-flight.start,observation:window.q4Read(),ship:api.getFlightVector().position});requestAnimationFrame(track);};track();});
     await page.waitForFunction(old=>(old?window.q4Flight.samples.length>=53:window.q4Flight.samples.at(-1)?.observation?.eyeIncidenceDeg>49)&&!window.q4Flight.done,legacy,{timeout:170000});
     await snap('09-oblique-default.png','中段真实斜掠：未按 G，露出低层与高云侧壁');const mid=await state();
     await page.waitForFunction(()=>window.q4Flight.done,undefined,{timeout:250000});
     const movie=await page.evaluate(async()=>({data:await window.q4Movie,log:window.q4Flight}));fs.writeFileSync(path.join(out,'continuous-flight.webm'),Buffer.from(movie.data,'base64'));json('continuous.json',{...movie.log,mid,method:'native guide selection, no G, drag or seek, natural exit; canvas only video'});
     console.log('default flight',movie.log.samples.length,((movie.log.end-movie.log.start)/1000).toFixed(2));
     await choose(target);await waitMode(0);
   }
   await page.keyboard.press('g');await waitMode(0);const entered=await state();assert.equal(entered.route,route);assert.equal(entered.dive,target);assert.equal(entered.focus,'compare');console.log('enter',entered.read.label);
    const poses=[8,28,53,76],views=['远景断云与下层流带','中段：云弧渗漏区','侧掠云壁与透空裂口','出场：高低云分离'];
    const roi={left:535,top:342,width:90,height:102};
    // Uninterrupted flight, deterministic navigation only through production controls.
    const scrubTo=async phase=>{const sl=action('scrub');await sl.focus();await page.keyboard.press('Home');for(let j=0;j<Math.floor(phase/10);j++)await page.keyboard.press('PageUp');let v=Number(await sl.inputValue());for(let j=0;j<Math.abs(phase-v);j++)await page.keyboard.press(phase>v?'ArrowRight':'ArrowLeft');await page.waitForFunction(v=>Math.abs(Number(document.querySelector('[data-native-flight]').dataset.phase)-v/100)<.001,phase);await raf();};
    await scrubTo(6);await action('hold').click();
    const flight=await page.evaluate(async()=>{const t=[],v=[],h=document.querySelector('[data-native-flight]');
      for(let i=0;i<36;i++){await new Promise(requestAnimationFrame);t.push(performance.now());v.push({phase:+h.dataset.phase,pos:window.__ATLAS_EXPLORE__.getFlightVector().position});}
      const dt=t.slice(1).map((n,i)=>n-t[i]).sort((a,b)=>a-b);
      return {samples:v,intervalsMs:t.slice(1).map((n,i)=>n-t[i]),medianMs:dt[17],p90Ms:dt[31],renderer:'ANGLE SwiftShader',viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};});
    assert.ok(flight.samples.at(-1).phase>flight.samples[0].phase && Math.hypot(...flight.samples.at(-1).pos.map((p,i)=>p-flight.samples[0].pos[i]))>.1);
    json('flight.json',flight);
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
    if(legacy){assert.deepEqual(errors.filter(s=>!/favicon/i.test(s)),[]);json('matched.json',{method:'Control variant '+process.env.ARR_TOXIC_VARIANT+' on the same host. old-material uses V3 camera; old-native uses V2 camera.',pairs,frames,defaultEntry,flight});return;}
    const preClose=await state();assert.equal(preClose.read.mode,1);await page.keyboard.press('g');await action('compare').waitFor({state:'hidden'});const closed=await state();assert.equal(closed.read.mode,0);assert.equal(closed.focusTag,'CANVAS');await page.keyboard.press('g');await waitMode(0);let reopened=await state();assert.equal(reopened.read.mode,0);assert.equal(reopened.focus,'compare');
    await action('exit').click();await hud.waitFor({state:'hidden'});await raf();const exited=await state();assert.equal(exited.route,'');assert.equal(exited.focusTag,'CANVAS');assert.equal(exited.active,false);
    await page.keyboard.press('1');await raf();const pos=()=>page.evaluate(()=>window.__ATLAS_EXPLORE__.getFlightVector());await page.waitForTimeout(2400);const tick=n=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);},n);
    const before=await pos();await tick(12);const quiet=await pos();await page.keyboard.down('w');await tick(12);await page.keyboard.up('w');const after=await pos();
    const dist=(a,b)=>Math.hypot(...a.position.map((x,i)=>x-b.position[i]));const drift=dist(before,quiet),distance=dist(quiet,after);assert.ok(distance>drift+.01);
    await choose('arr-desert');await page.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId==='arr-desert'&&window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await raf();const neighbor=await state();assert.notEqual(neighbor.route,route);assert.equal(neighbor.dive,'arr-desert');assert.equal(neighbor.active,true);assert.notEqual(neighbor.read?.id,target);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await page.waitForTimeout(1200);await choose(target);await waitMode(0);const returned=await state();assert.equal(returned.route,route);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await raf();const escape=await state();assert.equal(escape.route,'');assert.equal(escape.focusTag,'CANVAS');
    assert.ok(pairs.every(p=>p.maxChannelOver8>=500&&p.rgbMAE>1),'insufficient physical target change in fixed viewport region');
    assert.deepEqual(errors.filter(s=>!/favicon/i.test(s)),[]);
    const font=execFileSync('fc-match',['Noto Sans CJK SC:lang=zh-cn','--format','%{family}'],{encoding:'utf8'});assert.match(font,/Noto Sans CJK/);
    const report={id:target,sourceCommit:src,build,registeredRoute:route,scope:'temporary isolated integration of the exact target-local patch, using native Explore entry, camera and canvas; not merged',environment:{browser:browser.version(),viewport,font},defaultEntry,entered,pairs,returned,flight,preClose,closed,reopened,exited,movement:{before,quiet,after,framesPerWindow:12,noKeyDistance:drift,distanceGameUnits:distance},neighbor,escape,errors};json('trial.json',report);
    const w=460,h=304,rows=Math.ceil(frames.length/2),tiles=[];for(let k=0;k<frames.length;k++){let img=await sharp(path.join(out,frames[k].file)).resize(w,h,{fit:'contain'}).png().toBuffer();const x=(k%2)*w,y=Math.floor(k/2)*(h+32);tiles.push({input:img,left:x,top:y},{input:Buffer.from('<svg width="460" height="32" xmlns="http://www.w3.org/2000/svg"><text x="8" y="23" font-family="Noto Sans CJK SC" fill="#f9e4ad" font-size="16">'+(k+1)+' · '+frames[k].caption+'</text></svg>'),left:x,top:y+h});}
    await sharp({create:{width:2*w,height:rows*(h+32),channels:3,background:'#0a1422'}}).composite(tiles).png().toFile(path.join(out,'sheet.png'));
    const file=n=>({file:n,sha256:sha(read(path.join(out,n)))});json('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id:target,sourceCommit:src,build,products,routes:{[route]:{kind:'flight-scene',entry:'Explore 星系直达 → 天体导览 → 翡翠毒雾外巨星 → G',exit:'返回飞行并接管按钮退出本路线，1 转追尾后 W 向前，位移见 trial',reset:'G 关闭并重开校验 550 nm 弱吸收及真实绘制',focus:'比较键获焦，退出时原生游戏画布获焦',neighbor:'同星系 arr-desert 行星导览不显示 arr-toxic HUD 或材质读数',change:{action:'固定 '+poses[0]+'% 机位，通过切换实景对照将同一区域从 550 nm 切至 365 nm；两幅未裁切 PNG 的区域亮度码值均值',channel:'main-renderer',before:pairs[0].Yvisible,after:pairs[0].Yabsorption},report:file('trial.json')}},frames,sheet:file('sheet.png')});
    console.log('completed, movement',distance,build);
  }catch(e){console.error('focus/status',await state().catch(()=>null),'errors',errors);await page.screenshot({path:path.join(out,'failure-debug.png'),timeout:10000}).catch(()=>null);throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
