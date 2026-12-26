// Isolated, real-time file:// flight. Keep profiling and screenshots out of
// the clean timing runs. No changes to game time, keys, quality or visibility.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'), {createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const [,,file,folder,mode='timing']=process.argv;
assert(file && folder && ['timing','profile','visual'].includes(mode),'node tools/capture-earth-touchdown.cjs <html> <new-output-dir> [timing|profile|visual]');
const src=path.resolve(file), out=path.resolve(folder);
fs.mkdirSync(out,{recursive:false});
const write=(name,data)=>fs.writeFileSync(path.join(out,name),data);
const report={mode,src,hash:createHash('sha256').update(fs.readFileSync(src)).digest('hex'),
  started:new Date().toISOString(),pid:process.pid,viewport:{width:1280,height:720},
  executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  errors:[],warnings:[],url:pathToFileURL(src).href+'#fly=entry'};
function monitor(mode) {
  const test=window.touchdownTest={frames:[],events:[],long:[],images:[],lost:0,done:false};
  const $=id=>document.getElementById(id);
  const now=()=>performance.now();
  let calls=0,bytes=0,active=0,landed=0,last,gl,program,serial=0;
  const started=new Set(),ids=new WeakMap(),labels=new WeakMap();
  const targets=[32000,12000,6000,1000,560,365,90,10,0];
  const raf=window.requestAnimationFrame.bind(window);
  const height=()=>Number($('flight-height')?.textContent)*($('flight-height-unit')?.textContent==='km'?1000:1);
  addEventListener('webglcontextlost',()=>test.lost++,true);
  new PerformanceObserver(list=>{
    for(const e of list.getEntries())test.long.push([e.startTime,e.duration]);
  }).observe({type:'longtask',buffered:true});
  if(mode==='profile') {
    const proto=WebGL2RenderingContext.prototype;
    for(const name of ['shaderSource','attachShader','getProgramParameter','compileShader','getProgramInfoLog',
      'getShaderInfoLog','linkProgram','useProgram','getActiveUniform','getUniformLocation','getActiveAttrib',
      'getAttribLocation','bufferData','bufferSubData','texImage2D','texSubImage2D','texImage3D','texSubImage3D',
      'drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','clear','createVertexArray','bindVertexArray']) {
      const original=proto[name];
      proto[name]=function(...args) {
        const t=now(),res=original.apply(this,args),ms=now()-t;
        if(name==='shaderSource') {
          const shader=args[1];
          const label=shader.match(/#define SHADER_NAME (\S+)/)?.[1]||shader.match(/#define SHADER_TYPE (\S+)/)?.[1]||'custom';
          const flags=['USE_INSTANCING','USE_INSTANCING_COLOR','USE_SKINNING','USE_MAP','USE_SHADOWMAP','DOUBLE_SIDED','FLIP_SIDED'].filter(k=>shader.includes('#define '+k+'\n'));
          if(shader.includes('uniform vec3 support;'))flags.push('contact');
          if(shader.includes('uPatchOpacity'))flags.push('patch');
          labels.set(args[0],[label,...flags].join('/'));
        }
        if(name==='attachShader') {
          const parts=labels.get(args[1]).split('/');
          labels.set(args[0],[...new Set([...(labels.get(args[0])||'').split('/').filter(Boolean),...parts])].join('/'));
        }
        if(name==='linkProgram')ids.set(args[0],++serial);
        if(name==='useProgram')program=args[0];
        if(name==='bufferData')bytes+=args[1]?.byteLength||0;
        const draw=name.startsWith('draw');
        if(draw)calls++;
        const p=ids.has(args[0])?args[0]:program;
        const first=draw&&!started.has(program);
        if(draw)started.add(program);
        if(ms>3||first||name==='linkProgram')test.events.push({t,h:height(),name,ms,id:ids.get(p),label:labels.get(p),first,
          stack:ms>15?new Error().stack?.slice(0,900):undefined});
        return res;
      };
    }
  }
  function sample(timestamp) {
    const app=$('app'),canvas=$('scene');
    if(!app || !canvas)return;
    const inbound=app.classList.contains('approaching');
    if(!inbound && !active)return;
    if(!gl) {
      gl=canvas.getContext('webgl2');
      if(!gl)return;
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      test.renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    }
    const h=inbound?height():0;
    if(!Number.isFinite(h) || (!active && h<100000))return;
    active++;
    if(!inbound)landed++;
    const t=now();
    if(last)last.dt=timestamp-last.timestamp;
    last={timestamp,t,h,w:canvas.width,calls,bytes,landed};
    test.frames.push(last);
    calls=bytes=0;
    if(mode==='visual' && (!test.images.length || (targets.length && (targets[0]? h<=targets[0]:landed===4)))) {
      const key=test.images.length?targets.shift():'start';
      const copy=document.createElement('canvas');
      copy.width=canvas.width;copy.height=canvas.height;
      const ctx=copy.getContext('2d');
      ctx.drawImage(canvas,0,0);
      const pixels=ctx.getImageData(0,0,copy.width,copy.height).data;
      let visible=0,white=0,light=0;
      for(let k=0;k<pixels.length;k+=16) {
        if(pixels[k]+pixels[k+1]+pixels[k+2]>75)visible++;
        if(pixels[k]>220&&pixels[k+1]>225&&pixels[k+2]>225) {
          white++;
          light+=(pixels[k]+pixels[k+1]+pixels[k+2])/3;
        }
      }
      if(!visible)test.errors='blank image at '+h;
      test.images.push({key,h,t,whitePct:white*1600/pixels.length,whiteMean:light/Math.max(1,white),data:copy.toDataURL('image/png')});
    }
    if(landed===18)test.done=true;
  }
  // Run immediately after the app has drawn and before WebGL discards the back buffer.
  let stamp=-1;
  window.requestAnimationFrame=fn=>raf(t=>{
    const value=fn(t);
    if(!test.done && t!==stamp && $('app')?.classList.contains('surface-mode')) {
      stamp=t;
      sample(t);
    }
    return value;
  });
}
function stats(frames) {
  const bands={space:f=>f.h>32000,clouds:f=>f.h<=32000&&f.h>5000,braking:f=>f.h<=5000&&f.h>1360,
    approach:f=>f.h<=1360&&f.h>420,final:f=>f.h<=420&&!f.landed,ground:f=>f.landed,below5km:f=>f.h<=5000&&!f.landed};
  return Object.fromEntries(Object.entries(bands).map(([name,pick])=>{
    const a=frames.filter(f=>pick(f)&&f.dt>0).sort((a,b)=>a.dt-b.dt);
    const q=p=>Math.round(a[Math.ceil(a.length*p)-1]?.dt||0);
    return [name,{n:a.length,median:q(.5),p95:q(.95),max:q(1),at:a.at(-1)?.h,
      over33:a.filter(x=>x.dt>33.4).length,over50:a.filter(x=>x.dt>50.1).length}];
  }));
}
(async()=>{
  let browser,page;
  try {
    const start=Date.now();
    browser=await chromium.launch({executablePath:report.executablePath,headless:true,
      args:['--use-angle=d3d11','--disable-crashpad','--disable-breakpad']});
    report.browser=browser.version();
    report.launchMs=Date.now()-start;
    page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:1});
    page.on('pageerror',e=>report.errors.push(String(e)));
    page.on('crash',()=>report.errors.push('crash'));
    page.on('requestfailed',r=>report.errors.push(r.url().slice(0,200)));
    page.on('console',m=>{
      if(m.type()==='error'||/context_lost|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,1000));
      else if(m.type()==='warning'&&report.warnings.length<8)report.warnings.push(m.text().slice(0,240));
    });
    await page.addInitScript(monitor,mode);
    await page.goto(report.url,{waitUntil:'domcontentloaded',timeout:90000});
    report.title=await page.title();
    assert.match(report.title,/ATLAS DRIFT/);
    await page.locator('#route-hold').waitFor({state:'visible',timeout:45000});
    const identity=await page.evaluate(()=>[document.querySelector('#app').className,document.querySelector('#route-stage').textContent,performance.now()]);
    console.log(JSON.stringify({name:report.title,identity}));
    report.identity=identity;
    await page.waitForFunction(()=>window.touchdownTest.done,null,{timeout:235000,polling:350});
    await page.locator('#expedition-portrait').waitFor({state:'visible',timeout:12000});
    report.handoff=await page.evaluate(()=>performance.now());
    await page.locator('#expedition-portrait').click();
    report.control=await page.locator('#expedition-portrait').innerText();
    assert.equal(report.control,'返回跟随');
    report.controlMs=await page.evaluate(()=>performance.now());
  } catch(e) { report.errors.push(String(e)); }
  finally {
    try {
      if(page && !page.isClosed()) {
        const test=await page.evaluate(()=>window.touchdownTest);
        if(test) {
          if(test.errors)report.errors.push(test.errors);
          if(mode==='visual'&&test.images.length!==10)report.errors.push('incomplete visual coverage');
          for(const shot of test.images) {
            write(shot.key+'.png',Buffer.from(shot.data.split(',')[1],'base64'));
            delete shot.data;
          }
          write('samples.json',JSON.stringify(test));
          Object.assign(report,{frames:test.frames.length,renderer:test.renderer,lost:test.lost,done:test.done,
            shots:test.images,stats:stats(test.frames)});
        }
        if(!report.done)await page.screenshot({path:path.join(out,'stop.png'),timeout:9000});
      }
    } catch(e){report.errors.push(String(e));}
    await browser?.close();
    report.ok=!!(report.done&&!report.lost&&!report.errors.length&&report.stats.braking.n&&report.stats.approach.n&&report.stats.final.n&&report.control);
    write('result.json',JSON.stringify(report,null,2));
    console.log(JSON.stringify({ok:report.ok,renderer:report.renderer,frames:report.frames,stats:report.stats,errors:report.errors.slice(0,2)}));
    if(!report.ok)process.exitCode=1;
  }
})();
