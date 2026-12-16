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
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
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
    await page.waitForFunction(()=>document.querySelector('.s3-root')?.dataset.rendered==='true',null,{timeout:45000})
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
    ['01-crown.jpg','冰尘之冠：倾斜环系、上层风眼和气辉。'],
    ['02-edge.jpg','薄如刀锋：极低仰角掠过近乎重合的环带。'],
    ['03-polar.jpg','北极旋流：高纬视点辨认环缝和行星投射的本影。'],
    ['04-eye.jpg','风暴流场：斜看合成的风眼、剪切云纹和浓淡界面。'],
    ['05-terminator.jpg','暮光弧线：向夜半球转向，亮边与暗侧同框。'],
    ['06-eclipse.jpg','星芒掠影：掠过地平线的主光、透射薄环与下缘极光。'],
    ['07-shadows.jpg','阴影刻度：从南侧看环带在云层上投影。'],
    ['08-ice.jpg','冰屑海岸：近环外缘的冰屑散射和径向起伏。'],
    ['09-crossing.jpg','点按「穿越环面」完成南向越面，近侧环带转至行星上方。']
  ];
  const fingerprints=[];
  const crossed=async ()=>{
    const north=await observer.getAttribute('data-hemisphere');
    await observer.locator('.cross').click();
    await page.waitForFunction(hemisphere=>{
      const root=document.querySelector('.s3-root');
      return root.dataset.hemisphere!==hemisphere && root.dataset.rendered==='true'
          && !root.shadowRoot.querySelector('.cross').disabled;
    },north,{timeout:45000});
    assert.equal(await observer.getAttribute('data-hemisphere'),north==='north'?'south':'north');
  };
  for(let i=0;i<presets.length;i++){
    const [file,description]=presets[i];
    const preset=Math.min(i,7);
    const button=page.locator(`button[data-view="${preset}"]`);
    if(i===8)await crossed();else if(i)await button.click();
    assert.equal(await observer.getAttribute('data-view'),String(preset+1));
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    await rendered();
    const scene=await page.locator('canvas').evaluate(canvas=>{
      const gl=canvas.getContext('webgl2');
      const out=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,out);
      const pixels=new Set();
      let signature=0;
      for(let k=0;k<out.length;k+=19){pixels.add(out[k]);signature=Math.imul(signature,16777619)^out[k];}
      const fingerprint=[];
      for(let y=12;y<canvas.height;y+=24)for(let x=12;x<canvas.width;x+=24){
        const j=(y*canvas.width+x)*4;
        fingerprint.push(.21*out[j]+.72*out[j+1]+.07*out[j+2]);
      }
      return {colors:pixels.size,signature,width:canvas.width,height:canvas.height,fingerprint};
    });
    assert.ok(scene.colors>40,`flat image for ${file}: ${JSON.stringify(scene)}`);
    assert.ok(!sceneSums.has(scene.signature),`duplicate scene ${file}`);
    sceneSums.add(scene.signature);
    assert.deepEqual([scene.width,scene.height],[1600,900]);
    const distances=fingerprints.map(prev=>scene.fingerprint.reduce(
      (sum,x,n)=>sum+Math.abs(x-prev[n]),0)/prev.length);
    const nearest=distances.length?Math.min(...distances):null;
    assert.ok(!distances.length || nearest>6,'view too similar: '+file+' '+nearest);
    fingerprints.push(scene.fingerprint);
    const bytes=await page.screenshot({type:'jpeg',quality:95,animations:'disabled'});
    assert.deepEqual([...bytes.subarray(0,2)],[255,216]);
    const digest=sha(bytes);
    assert.ok(!shotSums.has(digest),`duplicate screenshot ${file}`);
    shotSums.add(digest);
    if(capture)await writeFile(resolve(out,file),bytes);
    shots.push({file,sha256:digest,description,width:1600,height:900,canvas:[scene.width,scene.height],
      minMeanLumaDifferenceToPrior:nearest===null?null:+nearest.toFixed(2)});
  }
  const angles=page.locator('[data-angles]');
  await page.keyboard.press('Home');await rendered();
  assert.equal(await observer.getAttribute('data-hemisphere'),'north');
  const before=await angles.textContent();
  await stage.focus();await page.keyboard.press('ArrowRight');
  await rendered();assert.notEqual(await angles.textContent(),before);
  await page.keyboard.press('Home');await rendered();assert.equal(await angles.textContent(),before);
  const rect=await stage.boundingBox();
  await page.mouse.move(rect.x+rect.width*.38,rect.y+rect.height*.36);
  await page.mouse.down();await page.mouse.move(rect.x+rect.width*.47,rect.y+rect.height*.44,{steps:3});
  await page.mouse.up();await rendered();assert.notEqual(await angles.textContent(),before);
  await page.keyboard.press('1');await rendered();
  assert.equal(await observer.getAttribute('data-view'),'1');
  const original=await angles.textContent();
  await observer.locator('.orbit').click();
  await page.waitForFunction(x=>document.querySelector('.s3-root').shadowRoot.querySelector('[data-angles]').textContent!==x,original);
  await observer.locator('.orbit').click();await rendered();
  assert.notEqual(await angles.textContent(),original);
  assert.equal(await observer.locator('.orbit').getAttribute('aria-pressed'),'false');
  await observer.getByRole('button',{name:'放大'}).click();await rendered();
  assert.equal(await observer.locator('.reset').textContent(),'1.2×');
  await observer.locator('.reset').click();await rendered();
  assert.equal(await observer.locator('.reset').textContent(),'1.0×');
  await page.keyboard.press('h');assert.equal(await observer.locator('.actions').isVisible(),false);
  await page.keyboard.press('h');assert.equal(await observer.locator('.actions').isVisible(),true);
  await observer.locator('.info').click();
  assert.match(await observer.locator('aside').textContent(),/实测.*推演.*虚构/s);
  await page.keyboard.press('Escape');assert.equal(await observer.locator('aside').isVisible(),false);
  await page.keyboard.press('Escape');
  assert.equal(await observer.count(),0);
  assert.equal(await entry.isVisible(),true);
  assert.equal(await entry.getAttribute('data-exits'),'1');
  assert.ok(await entry.evaluate(el=>el===document.activeElement));
  await entry.click();await rendered();
  assert.equal(await observer.getAttribute('data-view'),'1');
  await page.keyboard.press('x');
  assert.equal(await observer.count(),0);
  assert.equal(await entry.getAttribute('data-exits'),'2');
  await page.setViewportSize({width:390,height:824});
  await entry.click();await rendered();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.getByRole('button',{name:/退出观测/}).click();
  assert.equal(await observer.count(),0);
  assert.equal(await entry.isVisible(),true);
  assert.equal(await entry.getAttribute('data-exits'),'3');
  assert.ok(await entry.evaluate(el=>el===document.activeElement));
  assert.deepEqual(errors,[]);
  const result={scope:'独立游戏组件实际渲染；非原生游戏',route:routes[0],browser:browser.version(),buildSHA256:build,sourceSHA256:files,shots,
    capture:{type:'jpeg',quality:95,dpr:1,viewport:[1600,900]},
    componentChecks:['进入/默认视角','八个视点和一次跨环、场景像素差异','方向键与 Home 重置','拖动与数字键跳转','环绕/暂停','变焦复位','H 纯净视野','科学说明','Esc、X 与按钮三次独立退出','重进、回调次数与恢复焦点','窄屏组件无横向滚动','无页面错误'],
    nativeRoute:'候选分支未接线；本组件测试未验证原生游戏'};
  if(capture)await writeFile(resolve(out,'index.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({ok:true,scope:result.scope,buildSHA256:build,shots:shots.length,tests:result.componentChecks,browser:browser.version()}));
} finally {await browser?.close();await new Promise(yes=>server.close(yes));}
