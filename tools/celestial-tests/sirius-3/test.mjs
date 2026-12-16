import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {observerId,routes,mountObserver} from '../../../src/celestial-observers/sirius-3/index.mjs';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const component='src/celestial-observers/sirius-3';
const tools='tools/celestial-tests/sirius-3';
const evidence='docs/celestial/sirius-3/evidence';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const hashFiles = async paths => Object.fromEntries(await Promise.all(
  paths.map(async path=>[path,sha(await readFile(resolve(root,path)))])));
const files=await hashFiles(['index.mjs','scene.mjs','styles.mjs'].map(x=>component+'/'+x));
const build=sha(Object.entries(files).map(([path,hash])=>`${hash}  ${path}\n`).join(''));
assert.equal(observerId,'sirius-3');
assert.deepEqual(routes,['atlas-orbit:sirius-3']);
assert.equal(typeof mountObserver,'function');
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const binary=process.env.SIRIUS_CHROME;
const server=createServer(async (req,res)=>{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(resolve(root,component)+sep)&&path!==resolve(root,tools,'harness.html')){
    res.writeHead(404).end();return;
  }
  const headers={'content-type':path.endsWith('.mjs')?'text/javascript; charset=utf-8':'text/html; charset=utf-8','cache-control':'no-store'};
  try {const bytes=await readFile(path);res.writeHead(200,headers).end(bytes);}
  catch{res.writeHead(404).end();}
});
await new Promise((yes,no)=>server.listen(0,'127.0.0.1',yes).once('error',no));
let browser;
try {
  browser=await chromium.launch({executablePath:binary||undefined,headless:true,args:[
    '--no-sandbox','--disable-dev-shm-usage','--use-gl=angle',
    '--use-angle=swiftshader','--enable-unsafe-swiftshader',
  ]});
  const page=await browser.newPage({viewport:{width:1200,height:900},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/${tools}/harness.html`);
  const entry=page.getByRole('button',{name:'进入 Sirius III 观测'});
  assert.equal(await entry.getAttribute('data-route'),routes[0]);
  await entry.click();
  const observer=page.locator('.s3-root');
  await observer.waitFor();
  const stage=page.getByLabel('轨道成像。方向键调整相机，Home 重置。');
  const rendered=async () => {
    await page.waitForFunction(()=>document.querySelector('.s3-root')?.dataset.rendered==='true',null,{timeout:12000})
      .catch(async e=>{throw new Error((await observer.getByRole('alert').textContent({timeout:500}).catch(()=>null))||e.message);});
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  };
  await rendered();
  await page.evaluate(()=>document.fonts.ready);
  const textInk=await page.evaluate(()=>{
    const pen=document.createElement('canvas').getContext('2d');
    pen.font='20px system-ui';
    return ['Sirius III','天狼星'].map(s=>pen.measureText(s).actualBoundingBoxAscent);
  });
  assert.ok(textInk.every(n=>n>0),'browser lacks readable interface fonts');
  assert.equal(await entry.isVisible(),false);
  const shots=[], shotSums=new Set(), sceneSums=new Set();
  const out=resolve(root,evidence);
  const capture=process.argv.includes('--capture');
  if(capture)await mkdir(out,{recursive:true});
  const presets=[
    ['01-overview.png','总览：蓝白云带、行星亮面、主环与外缘。'],
    ['02-grazing-plane.png','近环平面：环面视角压扁，比较环与行星视尺寸。'],
    ['03-polar-survey.png','高纬观测：偏俯视，辨认行星环径向结构。'],
    ['04-cloud-transect.png','低纬近景：云带、椭圆风暴与掠过的前景环。'],
    ['05-terminator.png','晨昏：侧照，观察暗面边缘、大气与前景环。'],
    ['06-backscatter.png','夜侧：背光剪影和侧缘散射。'],
    ['07-ring-shadow.png','南半面：行星照明投射到环面的阴影。'],
    ['08-outer-annulus.png','偏置视角：外环、细环纹理与断续间隙。'],
  ];
  for(let i=0;i<presets.length;i++){
    const [file,description]=presets[i];
    const button=page.locator(`button[data-view="${i}"]`);
    if(i)await button.click();
    assert.equal(await observer.getAttribute('data-view'),String(i+1));
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    await rendered();
    const scene=await page.locator('canvas').evaluate(canvas=>{
      const gl=canvas.getContext('webgl2');
      const out=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,out);
      const pixels=new Set();
      let signature=0;
      for(let k=0;k<out.length;k+=19){pixels.add(out[k]);signature=Math.imul(signature,16777619)^out[k];}
      return {colors:pixels.size,signature,width:canvas.width,height:canvas.height};
    });
    assert.ok(scene.colors>40,`flat image for ${file}: ${JSON.stringify(scene)}`);
    assert.ok(!sceneSums.has(scene.signature),`duplicate scene ${file}`);
    sceneSums.add(scene.signature);
    const bytes=await page.screenshot({animations:'disabled'});
    const digest=sha(bytes);
    assert.ok(!shotSums.has(digest),`duplicate screenshot ${file}`);
    shotSums.add(digest);
    if(capture)await writeFile(resolve(out,file),bytes);
    shots.push({file,sha256:digest,description,width:1200,height:900,canvas:[scene.width,scene.height]});
  }
  const angles=page.locator('[data-angles]');
  const before=await angles.textContent();
  await stage.focus();await page.keyboard.press('ArrowRight');
  await rendered();assert.notEqual(await angles.textContent(),before);
  await page.keyboard.press('Home');await rendered();assert.equal(await angles.textContent(),before);
  const rect=await stage.boundingBox();
  await page.mouse.move(rect.x+rect.width*.38,rect.y+rect.height*.36);
  await page.mouse.down();await page.mouse.move(rect.x+rect.width*.47,rect.y+rect.height*.44,{steps:3});
  await page.mouse.up();await rendered();assert.notEqual(await angles.textContent(),before);
  await page.keyboard.press('Escape');
  assert.equal(await observer.count(),0);
  assert.equal(await entry.isVisible(),true);
  await page.setViewportSize({width:390,height:824});
  await entry.click();await rendered();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.getByRole('button',{name:/退出观测/}).click();
  assert.equal(await observer.count(),0);
  assert.equal(await entry.isVisible(),true);
  assert.deepEqual(errors,[]);
  const result={scope:'独立游戏组件实际渲染；非原生游戏',route:routes[0],browser:browser.version(),buildSHA256:build,sourceSHA256:files,shots,
    componentChecks:['进入/默认视角','八个独立渲染视角','方向键转向与 Home 重置','鼠标拖动','Esc 退出与恢复焦点','窄屏组件无横向滚动','按钮退出','无页面错误'],
    nativeRoute:'候选分支未接线；本组件测试未验证原生游戏'};
  if(capture)await writeFile(resolve(out,'index.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({ok:true,scope:result.scope,buildSHA256:build,shots:shots.length,tests:result.componentChecks,browser:browser.version()}));
} finally {await browser?.close();await new Promise(yes=>server.close(yes));}
