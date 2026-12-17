// Isolated browser regression and matched-camera comparison, not a game
// capture. Pass [output directory] [prior src/celestial-observers/velad-i].
// Requires project Three and externally installed Playwright + Chromium.
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const here=dirname(fileURLToPath(import.meta.url));
const out=resolve(process.argv[2]||'remnant-review');
const old=process.argv[3];
const root=resolve(here,'../../../src/celestial-observers/velad-i');
const files=new Map([['/three.mjs',resolve(dirname(require.resolve('three')),'three.module.js')]]);
for(const name of ['model.mjs','globe.mjs','controls.mjs']){
  files.set('/after/'+name,resolve(root,name));
  if(old)files.set('/before/'+name,resolve(old,name));
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  mkdirSync(out,{recursive:true});
  const page=await browser.newPage({viewport:{width:old?1648:824,height:810},deviceScaleFactor:1});
  const errors=[];
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='https://remnant.invalid')return route.abort();
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html>
<meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#070b11;color:#efede5;font:16px Arial,sans-serif}
header{padding:19px 16px 15px;display:flex;align-items:center;justify-content:space-between;color:#aec2d5}
main{display:flex;justify-content:space-around}section{width:800px}
h1{margin:0;font-size:21px;letter-spacing:.5px;color:#f2f0ed;font-weight:500}
h2{margin:0;letter-spacing:2px;font:15px monospace;padding:10px 0;color:#c4c8d1}
small{letter-spacing:1px;font:13px monospace}canvas{display:block}
figure{display:flex;align-items:center;gap:25px;margin:14px 0}
p{margin:10px 0;color:#9eb2c5}button{font:15px sans-serif;padding:9px 14px;margin-right:12px;
border:1px solid #455568;color:#cddcec;background:#122137}
button[aria-pressed=true]{border-color:#dda674;color:#ffe0b1;background:#432f1f}
</style>
<header><h1>REMNANT I &nbsp; / &nbsp; <span id="view"></span></h1>
<small>FICTIONAL MOON &nbsp; · &nbsp; THREE.JS COMPONENT &nbsp; / &nbsp; NOT NATIVE GAMEPLAY</small></header>
<main></main>`});
    const path=files.get(u.pathname);
    if(!path)return route.abort();
    return route.fulfill({contentType:'text/javascript',body:readFileSync(path)});
  });
  await page.goto('https://remnant.invalid/');
  const report=await page.evaluate(async ({names,views})=>{
    const t=await import('/three.mjs');
    const check=(ok,text)=>{if(!ok)throw Error(text);};
    const displays=[];
    for(const name of names){
      const {createRemnantIObserver}=await import('/'+name+'/globe.mjs');
      const {bindRemnantIControls}=await import('/'+name+'/controls.mjs');
      const scope={id:'velad-i',isMoon:true,parentId:'vela-d',systemId:'vela-pulsar',route:'atlas-orbit:velad-i'};
      const renderer=new t.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(800,520);renderer.setClearColor(0x05080c);
      const context=renderer.getContext();
      const scene=new t.Scene(),camera=new t.PerspectiveCamera(45,800/520,.05,12);
      const bad=createRemnantIObserver(t,{scope:{...scope,id:'velac-i'},radius:1});
      check(!bad,'Beacon I misrouted');
      const obj=createRemnantIObserver(t,{scope,radius:1});
      const section=document.createElement('section');
      section.innerHTML='<h2>'+(name==='after'?'B &nbsp; / &nbsp; DISPLACED CRUST':'A &nbsp; / &nbsp; ORIGINAL CRUST')+'</h2>';
      document.querySelector('main').append(section);
      section.append(renderer.domElement);
      const row=document.createElement('figure'),thumb=document.createElement('canvas'),ui=document.createElement('div');
      thumb.width=200;thumb.height=130;
      row.append(thumb,ui);section.append(row);
      const unbind=bindRemnantIControls({root:ui,observer:obj});
      scene.add(obj.mesh);
      const axes=[new t.Vector3(1,0,0),new t.Vector3(0,1,0)];
      function show(i){
        const {az,el,light,distance,tan,offset,title}=views[i];
        document.querySelector('#view').textContent=title;
        obj.mesh.quaternion.setFromAxisAngle(axes[0],-el).multiply(new t.Quaternion().setFromAxisAngle(axes[1],-az));
        camera.position.set(0,0,distance);
        camera.fov=Math.atan(tan)*360/Math.PI;
        camera.updateProjectionMatrix();
        camera.projectionMatrix.elements[8]=-offset[0];
        camera.projectionMatrix.elements[9]=-offset[1];
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        obj.setKeyLight(new t.Vector3(...light));
        renderer.render(scene,camera);
        check(renderer.info.render.calls===1&&context.getError()===0,'draw');
        const ctx=thumb.getContext('2d');ctx.imageSmoothingQuality='high';
        ctx.drawImage(renderer.domElement,0,0,200,130);
        const px=ctx.getImageData(0,0,200,130).data;
        let lit=0,sat=0,hash=7;
        for(let k=0;k<px.length;k+=4){
          if(px[k]>48)lit++;
          if(px[k]===255||px[k+1]===255||px[k+2]===255)sat++;
          hash=Math.imul(hash^px[k],16777619);
        }
        check(lit>250&&sat<250,'blank or clipped');
        return {lit,sat,hash};
      }
      const first=show(0);
      const buttons=ui.querySelectorAll('button');
      buttons[1].click();check(obj.band.id==='relief','mode click');
      const relief=show(0);
      buttons[1].dispatchEvent(new KeyboardEvent('keydown',{code:'KeyM',bubbles:true,cancelable:true}));
      check(obj.band.id==='strata','mode key');
      const strata=show(0);
      buttons[0].click();
      check(new Set([first.hash,relief.hash,strata.hash]).size===3,'mode alias');
      obj.setQuality('low');const low=show(0);
      obj.setQuality('high');check(show(0).hash===first.hash,'high restore');
      displays.push({name,show,summary:{name,first,relief,strata,low},close:()=>{
        unbind();unbind();obj.dispose();check(!obj.mesh.parent&&!ui.children.length,'cleanup');
        renderer.dispose();
      }});
    }
    window.show=i=>displays.map(d=>d.show(i));window.closeAll=()=>displays.forEach(d=>d.close());
    return {three:t.REVISION,modules:displays.map(d=>d.summary)};
  },{names:old?['before','after']:['after'],views:JSON.parse(readFileSync(resolve(here,'views.json'),'utf8'))});
  for (const [i,slug] of [[0,'disk'],[1,'grazing']]){
    report[slug]=await page.evaluate(v=>window.show(v),i);
    await page.screenshot({path:resolve(out,'compare-'+slug+'.png')});
  }
  await page.evaluate(()=>window.closeAll());
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:browser.version(),...report,errors},null,2));
} finally {await browser.close();}
