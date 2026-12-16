// Run from the repository root with the project's Three and a local Playwright.
// Optional DG_BEFORE is a trusted, pinned previous observer.mjs for matched A/B.
const { chromium } = require('playwright');
const { createHash } = require('node:crypto');
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const out = process.argv[2];
if (!out) throw Error('Specify output directory');
mkdirSync(out,{recursive:true});
const base='src/celestial-observers/dgarden-i/';
const assets = {
  '/':'<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style>',
  '/three.js':readFileSync('node_modules/three/build/three.module.js'),
  '/terrain.mjs':readFileSync(base+'terrain.mjs'),
  '/observer.mjs':readFileSync(base+'observer.mjs'),
};
if(process.env.DG_BEFORE) assets['/before.mjs']=readFileSync(process.env.DG_BEFORE);
(async()=>{
  const browser=await chromium.launch({
    headless:true,executablePath:process.env.DG_CHROME,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
  });
  try{
    const errors=[];
    const page=await browser.newPage({viewport:{width:1280,height:800}, deviceScaleFactor:1});
    page.on('pageerror',err=>errors.push(String(err)));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.host!=='aureliad.invalid'||!Object.hasOwn(assets,url.pathname)) return route.abort();
      return route.fulfill({contentType:url.pathname==='/'?'text/html':'text/javascript',body:assets[url.pathname]});
    });
    await page.goto('https://aureliad.invalid/');
    const report=await page.evaluate(async compare=>{
      const T=await import('/three.js'), D=await import('/observer.mjs');
      const prior=compare?await import('/before.mjs'):null;
      const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      R.setSize(1280,800);
      R.setClearColor(0x05070b);
      const gl=R.getContext(), dbg=gl.getExtension('WEBGL_debug_renderer_info');
      if(!R.capabilities.isWebGL2) throw Error('WebGL2 required');
      document.body.appendChild(R.domElement);
      const camera=new T.PerspectiveCamera(2*Math.atan(.455)*180/Math.PI,1.6,.02,20);
      const scene=new T.Scene();
      const start=performance.now();
      await D.prewarmAureliaD();
      const ready=performance.now();
      let mesh;
      function mount(component) {
        mesh=component.createAureliaDGlobe(T,1);
        scene.add(mesh);
      }
      function unmount(){
        scene.remove(mesh);
        mesh.material.dispose();
        mesh.geometry.dispose();
        if(R.info.memory.geometries||R.info.memory.textures)throw Error('leaked GPU objects');
      }
      const mountedStart=performance.now();
      mount(D);
      const mounted=performance.now();
      const frames=[];
      function frame(v,id) {
        camera.position.fromArray(v.position);
        camera.lookAt(...v.aim);
        mesh.userData.setAureliaDMode(v.mode);
        mesh.material.uniforms.uLight.value.fromArray(v.light);
        R.render(scene,camera);
        if(gl.getError()!==0 || gl.isContextLost())throw Error('GL failure');
        const data=R.domElement.toDataURL('image/jpeg',.93).split(',')[1];
        if(data.length<15000)throw Error('empty frame '+id);
        frames.push({...v,id,data,triangles:R.info.render.triangles});
      }
      for(const v of D.DG_VIEWS)frame(v,v.id);
      unmount();
      const nextStart=performance.now();
      mount(D);const remount=performance.now()-nextStart;
      frame(D.DG_VIEWS[0],'again');unmount();
      if(frames[0].data!==frames.pop().data)throw Error('unstable re-entry');
      if(compare){
        mount(prior);
        for(const i of [0,2,4])frame(D.DG_VIEWS[i],'before-'+D.DG_VIEWS[i].id);
        unmount();
      }
      R.dispose();
      return {three:T.REVISION,backend:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'unknown',
        width:1280,height:800,prewarmMs:+(ready-start).toFixed(2),
        warmFactoryMs:+(mounted-mountedStart).toFixed(2),remountMs:+remount.toFixed(2),reentryIdentical:true,frames};
    },Boolean(process.env.DG_BEFORE));
    assert.deepEqual(errors,[]);
    report.browser=browser.version();
    report.frames=report.frames.map(({data,...v})=>{
      const buffer=Buffer.from(data,'base64');
      writeFileSync(join(out,v.id+'.jpg'),buffer);
      return {...v,bytes:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex')};
    });
    assert.equal(new Set(report.frames.map(v=>v.sha256)).size,report.frames.length);
    console.log(JSON.stringify(report,null,2));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
