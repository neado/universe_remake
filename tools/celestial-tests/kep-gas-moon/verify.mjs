// This runner serves only the exact frozen module set on an ephemeral loopback
// port. Test dependencies can live outside the game; see the target README.
import { readFile, mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { STATIONS, ID, ROUTE } from '../../../src/celestial-observers/kep-gas-moon/model.mjs';

const require=createRequire(process.env.KEP_DEPS ? resolve(process.env.KEP_DEPS,'package.json') : import.meta.url);
const {chromium}=require('playwright-core');
const extra=process.env.KEP_CHROMIUM ? null : (await import(require.resolve('@sparticuz/chromium'))).default;
const preview='tools/celestial-tests/'+ID+'/preview.html';
const base='src/celestial-observers/'+ID+'/';
const paths=[...['ice','index','model','render','shader','style'].map(x=>base+x+'.mjs'),preview];
const loaded=new Map();
const hash=data=>createHash('sha256').update(data).digest('hex');
for(const name of paths) loaded.set('/'+name,await readFile(name));
const manifest=paths.map(name=>hash(loaded.get('/'+name))+'  '+name+'\n').join('');
const build=hash(manifest);
const server=createServer((req,res)=>{
  const body=loaded.get(req.url);
  if(!body){res.writeHead(404);res.end();return;}
  res.setHeader('content-type',req.url.endsWith('.html')?'text/html; charset=utf-8':'application/javascript');
  res.end(body);
});
const dir=process.argv[2] || await mkdtemp(join(tmpdir(),'moon-capture-'));
await mkdir(dir,{recursive:true});
const save=(name,data)=>writeFile(join(dir,name),data,{flag:'wx'});
let browser;
try {
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  browser=await chromium.launch({
    executablePath:process.env.KEP_CHROMIUM || await extra.executablePath(),
    args:[...(extra?.args || []),'--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
    headless:true
  });
  const p=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('requestfailed',req=>errors.push(req.url()));
  await p.goto('http://127.0.0.1:'+server.address().port+'/'+preview);
  const enter=async()=>{
    await p.click('#open');
    await p.waitForSelector('[data-state=ready]',{timeout:45000});
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.locator('[data-observer]').count(),1);
  };
  const frame=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const files=[];
  const capture=async(file,caption)=>{
    await frame();
    assert.deepEqual(await p.locator('canvas').evaluate(c=>[c.width,c.height,devicePixelRatio]),[1600,900,1]);
    const bytes=await p.screenshot({type:'jpeg',quality:94});
    assert.ok(bytes.length>70000);
    const sha256=hash(bytes);
    assert.ok(files.every(f=>f.sha256!==sha256));
    await save(file,bytes);
    files.push({file,caption,sha256});
    console.log(file,sha256);
  };
  const station=async i=>{
    await p.click('[data-index="'+(i-1)+'"]');
    assert.equal(await p.locator('h2').innerText(),STATIONS[i-1].name);
  };
  const graph=()=>p.locator('figure path').getAttribute('d');
  const input=key=>p.locator('[data-field='+key+']');
  await enter();
  await capture('01-curtain.jpg','01 冰幕初升：连续裂隙、低角度逆光、赫利俄斯的投影环。');
  await station(2);
  await p.keyboard.press('h');
  await capture('02-transit.jpg','02 净景：冰月遮住母星的部分环带，冰粒在左上月缘外。');
  await p.keyboard.press('h');
  await station(3);
  await p.click('[data-adjust]');
  const curve=await graph();
  assert.equal(await input('phase').inputValue(),'158');
  await capture('03-backlight.jpg','03 控制组 A：相位角 158°，侧望源线的折叠处。');
  await p.click('[data-light]');
  assert.equal(await input('phase').inputValue(),'90');
  assert.equal(await graph(),curve);
  await capture('04-quadrature.jpg','03 控制组 B：相位角 90°，几何和粒子不变，源线投影不变。');
  await p.click('[data-adjust]');
  await station(4);
  await p.click('[data-adjust]');await p.click('[data-plume]');await p.click('[data-adjust]');
  assert.match(await p.locator('.viewread b').innerText(),/仅地形/);
  await capture('05-vents.jpg','04 关闭羽流，俯瞰双脊、横切裂纹和撞击坑。');
  await station(5);
  await p.keyboard.press('h');
  await capture('06-hidden.jpg','05 净景：喷口转至背面，只有高出地平线的冰幕可见。');
  await p.keyboard.press('h');
  await station(6);
  await capture('07-oblique.jpg','06 斜向追光：近侧裂隙与远侧冰幕错开。');
  await station(7);
  await p.keyboard.press('h');
  await capture('08-farside.jpg','07 净景：顺光下的远侧冰原，喷发区在背面。');
  await p.keyboard.press('h');
  await station(8);
  await capture('09-low-pass.jpg','08 横越源区：看喷流与坑缘之间的前后遮挡。');
  await p.keyboard.press('3');
  await p.click('[data-adjust]');
  await p.mouse.move(700,500);await p.mouse.down();await p.mouse.move(550,380,{steps:3});await p.mouse.up();
  assert.notEqual(await graph(),curve);
  assert.notEqual(await input('yaw').inputValue(),'87');
  await p.mouse.wheel(0,120);
  await p.waitForTimeout(350);
  assert.ok(+(await input('span').inputValue())>.88);
  await input('phase').focus();await p.keyboard.press('ArrowRight');
  assert.equal(await input('phase').inputValue(),'159');
  await p.click('[data-reset]');
  assert.equal(await graph(),curve);
  await p.click('[data-science]');
  assert.match(await p.locator('[data-about]').innerText(),/观测[\s\S]*推演[\s\S]*虚构/);
  await p.click('[data-science]');
  await p.waitForTimeout(300);await frame();
  await p.click('[data-animate]');
  await frame();
  const moving=async()=>hash(await p.screenshot({type:'jpeg',quality:85}));
  const a=await moving();await frame();
  assert.notEqual(a,await moving());
  await p.click('[data-animate]');
  await frame();
  assert.equal(await p.locator('canvas').evaluate(c=>c.width),1600);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('canvas').count(),0);
  assert.ok((await p.locator('output').innerText()).includes(ROUTE));
  assert.ok(await p.locator('#open').evaluate(n=>n===document.activeElement));
  await p.setViewportSize({width:390,height:844});
  await enter();
  await p.click('[data-adjust]');await frame();
  assert.ok(await p.locator('[data-meter]').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await p.click('[data-adjust]');await station(2);await p.click('[data-exit]');
  assert.equal(await p.locator('[data-observer]').count(),0);
  assert.equal(await p.locator('output').innerText(),'已退出 '+ROUTE+' / 2');
  assert.deepEqual(errors,[]);
  for(const name of paths)assert.deepEqual(await readFile(name),loaded.get('/'+name));
  const index={
    id:ID,route:ROUTE,kind:'isolated component; not native',build,
    algorithm:'SHA-256 of build-files.sha256, UTF-8 LF',
    browser:browser.version(),width:1600,height:900,dpr:1,jpegQuality:94,
    screenshots:files
  };
  await save('build-files.sha256',manifest);
  await save('index.json',JSON.stringify(index,null,2)+'\n');
  await save('images.sha256',files.map(f=>f.sha256+'  '+f.file+'\n').join(''));
  console.log('PASS',JSON.stringify({build,dir,reentry:true,frames:files.length,errors}));
} finally {
  if(browser)await browser.close();
  server.close();
}
