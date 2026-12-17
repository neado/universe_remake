import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GLACIES, SITES, PASSES, createGlaciesGlobe } from '../../../src/celestial-observers/t1g-i/glacies.mjs';

const require=createRequire(import.meta.url);
const depRequire=process.env.GLACIES_NODE_PATH ? createRequire(resolve(process.env.GLACIES_NODE_PATH,'package.json')) : require;
const THREE=depRequire('three');
const {chromium}=require('playwright');
const sha=b=>createHash('sha256').update(b).digest('hex');
const here=dirname(fileURLToPath(import.meta.url)), root=resolve(here,'../../..');
const built=await readFile(resolve(process.argv[2]));
const dest=resolve(process.argv[3]);
await mkdir(dest,{recursive:true});
assert.deepEqual(await readdir(dest),[],'Evidence capture dir must be empty.');
const inputs={};
for(const sub of ['src/celestial-observers/t1g-i','tools/celestial-tests/t1g-i']){
  for(const f of (await readdir(resolve(root,sub))).sort()){
    const path=sub+'/'+f;
    inputs[path]=sha(await readFile(resolve(root,path)));
  }
}
const inputSHA256=sha(JSON.stringify(inputs));
assert.equal(GLACIES.route,'atlas-orbit:t1g-i');
assert.equal(SITES.length,4);
assert.equal(PASSES.length,8);
assert.throws(()=>createGlaciesGlobe(THREE,-1),RangeError);
assert.throws(()=>createGlaciesGlobe(THREE,2,{mode:'bad'}),RangeError);
const mapSHA=[];
for(const mode of ['visible','relief']){
  const g=createGlaciesGlobe(THREE,1.7,{mode});
  assert.equal(g.isMesh,true);
  assert.equal(g.geometry.parameters.radius,1.7);
  assert.equal(g.material.map.source.data.width,4096);
  assert.equal(g.material.map.source.data.height,2048);
  assert.equal(g.material.map.colorSpace,THREE.SRGBColorSpace);
  assert.ok(g.material.bumpScale>0);
  assert.equal(g.userData.glacies.id,GLACIES.id);
  const pixels=g.material.map.source.data.data;
  mapSHA.push(sha(pixels));
  g.geometry.dispose();g.material.map.dispose();g.material.bumpMap.dispose();g.material.dispose();
}
assert.notEqual(mapSHA[0],mapSHA[1]);

const names=['dawn','rift-flight','blue-crown','crescent','glass-meridian','elevation','terminator','polar','narrow'];
const captions=[
  '冰脊初照 · 远景，仅显示渲染图；右侧为虚构冰脊卫星，左侧为母行星的艺术模型。',
  '裂谷低掠 · 透视掠过弧形沟脊，连续采样地形求相交。',
  '蓝冠环山 · 北纬近景，检查破损的环形山边缘及层叠沟脊。',
  '远岸薄弦 · 背面光向与夜半球上的微光。',
  '琉璃断带 · 另一处低轨视角，反向倾斜，放大断带交汇。',
  '冰原地势 · 远岸盆地的相对高差假色模型，不是实测高程。',
  '晨昏交界 · 南部掠射光下的沟脊与谷底阴影。',
  '极地远望 · 极冠冰丘与边缘撞击坑。',
  '窄屏交互 · 按钮、坐标和模拟光向；Chromium 412×860 仿真，不是手机实测。',
];
const rows=[],errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,
  args:['--disable-dev-shm-usage',...(process.env.GLACIES_SWIFTSHADER==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[])]});
const version=browser.version();
try {
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await page.route('http://glacies.test/**',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:built}));
  await page.goto('http://glacies.test/?route=atlas-orbit%3At1e-i');
  assert.equal(await page.getByRole('button',{name:'Enter Glacies orbit'}).isDisabled(),true);
  await page.goto('http://glacies.test/?route=atlas-orbit%3At1g-i');
  const enter=page.getByRole('button',{name:'Enter Glacies orbit'});
  const canvas=page.locator('canvas');
  const ready=async()=>{
    await page.locator('canvas[data-ready=true]').waitFor({timeout:60000});
    await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))));
  };
  const pose=()=>canvas.getAttribute('data-pose');
  const focused=loc=>loc.evaluate(e=>e===e.ownerDocument.activeElement);
  const probe=()=>canvas.evaluate(c=>{
    const gl=c.getContext('webgl2');
    const a=new Uint8Array(4*48*48);
    gl.readPixels(Math.floor(c.width*.703),Math.floor(c.height*.455),48,48,gl.RGBA,gl.UNSIGNED_BYTE,a);
    let h=0;
    for(let i=0;i<a.length;i+=4)h=((h*31+a[i]+a[i+1]*11+a[i+2]*97)>>>0);
    if(!h||gl.getError()!==gl.NO_ERROR)throw Error('Blank sample or GPU error');
    return h;
  });
  // Closing during asynchronous construction must leave no canvas or late callback.
  await enter.click();
  await page.keyboard.press('Escape');
  assert.equal(await canvas.count(),0);
  assert.ok(await focused(enter));
  await enter.click();
  await ready();
  await page.getByRole('region',{name:'Glacies orbit observer'}).waitFor();
  assert.ok(await focused(canvas));
  const initial=await pose(), pixels=await probe();
  await canvas.press('ArrowRight');await ready();
  assert.notEqual(await pose(),initial);
  assert.notEqual(await probe(),pixels);
  const beforeDrag=await pose();
  await page.mouse.move(910,401);await page.mouse.down();await page.mouse.move(1030,469,{steps:3});await page.mouse.up();
  await ready();assert.notEqual(await pose(),beforeDrag);
  const beforeWheel=await pose();
  await page.mouse.wheel(0,-153);
  await page.waitForFunction(p=>document.querySelector('canvas').dataset.pose!==p,beforeWheel);
  await ready();
  await page.locator('[data-mode=relief]').click();await ready();
  assert.equal(await canvas.getAttribute('data-channel'),'relief');
  const relief=await probe();
  await canvas.press('m');await ready();
  assert.equal(await canvas.getAttribute('data-channel'),'visible');
  assert.notEqual(await probe(),relief);
  await page.locator('[data-reset]').click();await ready();
  assert.equal(await pose(),initial);
  const slider=page.getByRole('slider',{name:'模拟光向'});
  await slider.press('Home');await ready();
  assert.equal(await slider.inputValue(),'-170');
  assert.notEqual(await probe(),pixels);
  await page.locator('[data-prev]').click();await ready();
  assert.equal(await page.locator('[aria-current=true]').textContent(),'08');
  await page.locator('[data-next]').click();await ready();
  assert.equal(await pose(),initial);
  await page.locator('[data-frame]').click();
  assert.ok(await page.locator('.gl-hud').isHidden());
  await page.mouse.click(720,360);
  assert.ok(await page.locator('.gl-hud').isVisible());
  await canvas.press('Escape');
  assert.equal(await canvas.count(),0); assert.ok(await focused(enter));
  await enter.click();await ready();
  assert.equal(await pose(),initial,'Re-entry resets pose');
  assert.equal(await probe(),pixels,'Re-entry restores original visible surface');
  async function shot(index) {
    await ready();
    const file=String(index+1).padStart(2,'0')+'-'+names[index]+'.jpg';
    const hud=await page.locator('.gl-hud').isVisible();
    const dim=page.viewportSize();
    const drawn=await canvas.evaluate(e=>({width:e.width,height:e.height}));
    assert.deepEqual(drawn,dim);
    const sample=await probe();
    const bytes=await page.screenshot({type:'jpeg',quality:94,path:resolve(dest,file),animations:'disabled'});
    rows.push({file,kind:'component-render',label:captions[index],hud,
      width:dim.width,height:dim.height,pose:await pose(),mode:await canvas.getAttribute('data-channel'),
      pixelSample:sample,bytes:bytes.length,sha256:sha(bytes)});
  }
  for(let i=0;i<8;i++){
    await page.locator('[data-stop="'+i+'"]').click();
    await ready();
    assert.equal(await canvas.getAttribute('data-channel'),PASSES[i].mode);
    assert.equal(await page.locator('[data-place]').textContent(),PASSES[i].name);
    const clean=[0,2,4,7].includes(i);
    if(clean)await page.keyboard.press('f');
    await shot(i);
    if(clean)await page.keyboard.press('f');
  }
  await page.setViewportSize({width:412,height:860});
  await page.keyboard.press('1');await ready();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth&&document.documentElement.scrollHeight===innerHeight),true);
  assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('.gl-hud button')).filter(b=>b.offsetWidth>0).every(b=>{
    const r=b.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight;
  })),true);
  await slider.press('ArrowLeft');await page.keyboard.press('r');await ready();
  await shot(8);
  await page.locator('[data-exit]').click();
  assert.equal(await canvas.count(),0);assert.match(await page.getByRole('status').textContent(),/Returned/);
  assert.ok(await focused(enter));
}finally{await browser.close();}
assert.deepEqual(errors,[]);
assert.equal(new Set(rows.map(r=>r.sha256)).size,rows.length);
assert.equal(new Set(rows.map(r=>r.pixelSample)).size,rows.length);
const tests=['route refusal','entry and focus','early exit during worker generation','keyboard rotation','pointer-drag rotation','wheel zoom','channel toggle and hotkey','light slider','reset and prev/next wrap','clean frame and tap to restore','Escape and exit button','teardown and focus restore','re-entry pixel sample','8 passes with WebGL readback and distinct samples','narrow viewport fit','mesh texture pair','zero browser errors','unique original JPEG SHA-256'];
const record={schemaVersion:2,target:GLACIES.id,route:GLACIES.route,
  classification:'Real Chromium component screenshots. Fictional satellite; not game-native, not telescope imagery. Narrow viewport emulation, not a physical device.',
  product:'esbuild 0.24.2 standalone inline HTML with embedded terrain worker (build.mjs)',
  productSHA256:sha(built),inputSHA256,inputs,three:THREE.REVISION,chromium:version,tests,evidence:rows};
await writeFile(resolve(dest,'index.json'),JSON.stringify(record,null,2)+'\n');
const table=rows.map(row=>'| ['+row.file+']('+row.file+') | '+row.label+' | '+row.width+'×'+row.height+' | '+(row.hud?'开启':'隐藏')+' | '+row.sha256+' |').join('\n');
await writeFile(resolve(dest,'INDEX.md'),[
  '# Glacies · 冰脊卫星 / 二次制作','',
  '**全部为 Chromium 组件渲染原图，不是原生游戏实拍，也不是天文照片。** 独立操作后用 Playwright 直接保存 JPEG（quality 94），未拼接、未重编码。假想天体，画面及参数仅用于模型演示。','',
  '- 登记入口：atlas-orbit:t1g-i',
  '- 冻结内联构建 SHA-256：'+record.productSHA256,
  '- 按源码与测试相对路径排序的 JSON 输入清单 SHA-256：'+inputSHA256,
  '- [原图尺寸、图像哈希、输入与实测项](index.json) · [复现与科学边界](../README.md)','',
  '| 原图 | 观察内容 | 分辨率 | 界面 | SHA-256 |','|---|---|---|---|---|',table,'',
].join('\n'));
console.log(JSON.stringify({productSHA256:record.productSHA256,inputSHA256,three:THREE.REVISION,chromium:version,screenshots:rows.length,tests}));
