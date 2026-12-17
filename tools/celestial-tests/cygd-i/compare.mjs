// Detached, exact Three material and geometry. No native game controls, logs or assets.
import {chromium} from 'playwright-core';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const out=resolve(process.argv[2] || 'cygd-proof');
const previous=process.argv[3];
const root=resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const mode=process.env.ICE_PREVIEW;
const files=new Map([
  ['/three.mjs', await readFile(resolve(root,'node_modules/three/build/three.module.js'),'utf8')],
  ['/ice.mjs', await readFile(resolve(root,'src/celestial-observers/cygd-i/broken-ice.mjs'),'utf8')],
]);
if(previous) files.set('/previous.mjs',await readFile(previous,'utf8'));
const views=[
  ['01-approach',22,14,0.78,'survey'],
  ['02-broken-belt',22,14,1.18,'survey'],
  ['03-warm',22,14,1.18,'warm'],
  ['04-cool',22,14,1.18,'cool'],
  ['05-scarp',22,14,2.92,'survey'],
  ['06-grazing',73,17,1.6,'cool'],
  ['07-antipode',199,4,0.95,'warm'],
  ['08-departure',-44,-12,0.60,'survey'],
  ['09-crossing',39,-6,1.80,'survey'],
  ['10-closepass',-9,33,2.09,'survey']
];
const options={headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']};
if(process.env.ICE_LAMBDA) {
  const s=(await import('@sparticuz/chromium')).default;
  options.executablePath=await s.executablePath();options.args=s.args;
}else if(process.env.ICE_CHROME)options.executablePath=process.env.ICE_CHROME;
const browser=await chromium.launch(options);
try{
  const errors=[];
  const page=await browser.newPage({viewport:{width:1152,height:720},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://ice.invalid') return route.abort();
    if(url.pathname==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}</style>'});
    const body=files.get(url.pathname);
    if(body)return route.fulfill({contentType:'text/javascript',body});
    return route.fulfill({status:404,body:''});
  });
  await page.goto('https://ice.invalid/');
  const result=await page.evaluate(async ({views,previous,mode})=>{
    const THREE=await import('/three.mjs');
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
    const canvas=renderer.domElement;
    document.body.append(canvas);
    const W=1152,H=720;
    renderer.setSize(W,H);
    renderer.setClearColor(0x030609);
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.1;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    const scene=new THREE.Scene();
    const cam=new THREE.OrthographicCamera(-W/H,W/H,1,-1,.1,20);
    const gl=renderer.getContext();
    const shots={}, timings={};
    const require=(x,t)=>{if(!x)throw Error(t);};
    const run=async (path,before,compact=false)=>{
      const mod=await import(path);
      const t0=performance.now();
      mod.prewarmCygnusM1();
      const cold=performance.now()-t0;
      const ob=mod.createCygnusM1Observer(THREE,{radius:1,tier:compact?'compact':'full'});
      const d={...mod.CYGD_I,isMoon:true};
      require(!ob.enter({...d,id:'cygd-ii'})&&!ob.enter({...d,parentId:'cygnus-c'}),'neighbor');
      const start=performance.now();
      require(ob.enter(d),'entry');
      const warm=performance.now()-start;
      require(!ob.enter(d)&&!ob.observe('invalid'),'bad state');
      scene.add(ob.mesh);
      const setView=([id,az,el,scale,light])=>{
        const p=THREE.MathUtils.degToRad(az),t=THREE.MathUtils.degToRad(el);
        cam.position.set(4*Math.sin(p)*Math.cos(t),4*Math.sin(t),4*Math.cos(p)*Math.cos(t));
        cam.lookAt(0,0,0);cam.zoom=scale;cam.updateProjectionMatrix();
        require(ob.observe(light)&&ob.mode===light,'light');
      };
      const draw=()=>{
        renderer.render(scene,cam);
        require(renderer.info.render.calls===1,'unexpected draws');
      };
      const bench=()=>{
        const pixel=new Uint8Array(4);
        const frames=[];
        for(let i=0;i<7;i++){
          const start=performance.now();draw();
          gl.readPixels(W>>1,H>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          if(i)frames.push(performance.now()-start);
        }
        return frames;
      };
      if(!compact)for(const view of views){
        const id=view[0];
        if(mode&&!mode.split(',').includes(id.slice(0,2)))continue;
        if(before&&!['01','02','05'].includes(id.slice(0,2)))continue;
        setView(view);draw();
        require(gl.getError()===gl.NO_ERROR,'WebGL error');
        shots[(before?'before-':'')+id]=canvas.toDataURL('image/webp',.94);
      }
      setView(views[0]);
      const samples=mode?[]:bench();
      const stats={cold,warm,samples,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures};
      if(compact){
        renderer.setSize(390,844);
        cam.left=-390/844;cam.right=390/844;
        setView(['portrait',22,14,.39,'survey']);
        draw();
        shots['11-compact-portrait']=canvas.toDataURL('image/webp',.94);
        renderer.setSize(W,H);cam.left=-W/H;cam.right=W/H;
      }
      scene.remove(ob.mesh);require(ob.exit()&&!ob.exit(),'exit');
      require(renderer.info.memory.textures===0&&renderer.info.memory.geometries===0,'leak');
      require(ob.enter(d)&&ob.mode==='survey','reopen');scene.add(ob.mesh);
      setView(views[0]);draw();scene.remove(ob.mesh);require(ob.exit(),'second exit');
      require(renderer.info.memory.textures===0&&renderer.info.memory.geometries===0,'re-entry leak');
      timings[before?'before':compact?'compact':'after']=stats;

    };
    if(previous)await run('/previous.mjs',true);
    await run('/ice.mjs',false);
    if(!mode)await run('/ice.mjs',false,true);
    if(previous&&!mode){
      const sheet=document.createElement('canvas');sheet.width=W/2;sheet.height=H*3/4;
      const ctx=sheet.getContext('2d');ctx.imageSmoothingQuality='high';
      for(const [j,id] of ['01-approach','02-broken-belt','05-scarp'].entries()) {
        for(const [i,prefix] of ['before-',''].entries()){
          const img=new Image();img.src=shots[prefix+id];await img.decode();
          ctx.drawImage(img,i*W/4,j*H/4,W/4,H/4);
        }
      }
      shots['quarter-pairs']=sheet.toDataURL('image/webp',.98);
    }
    const context={version:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER),three:THREE.REVISION};
    renderer.dispose();return {shots,timings,context};
  },{views,previous:!!previous,mode});
  assert.deepEqual(errors,[]);
  await mkdir(out,{recursive:true});
  const hashes={};
  for(const [id,url] of Object.entries(result.shots)){
    assert.ok(url.startsWith('data:image/webp;base64,'));
    const bytes=Buffer.from(url.split(',')[1],'base64');
    hashes[id]=createHash('sha256').update(bytes).digest('hex');
    await writeFile(resolve(out,id+'.webp'),bytes);
  }
  assert.equal(new Set(Object.values(hashes)).size,Object.keys(hashes).length);
  const report={scope:'Isolated Three component. No game, hardware or navigation check.',browser:browser.version(),...result.context,views,timingsMs:result.timings,hashes};
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}finally{await browser.close();}

