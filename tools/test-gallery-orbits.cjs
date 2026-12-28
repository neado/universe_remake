// node tools/test-gallery-orbits.cjs <output-directory> [desktop|touch] [observer-id]
// Uses the running gallery, never the poster endpoint. Set GALLERY_PORT and PLAYWRIGHT_PATH if needed.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const [, , out, deviceFilter, idFilter] = process.argv;
const base = 'http://127.0.0.1:' + (process.env.GALLERY_PORT || 4320) + '/gallery/';
const ids = ['sol-moon', 'sol-io', 'sol-europa', 'world-arr-desert'];
const devices = ['desktop', 'touch'];
assert(out && (!deviceFilter || devices.includes(deviceFilter)) && (!idFilter || ids.includes(idFilter)));
mkdirSync(out, { recursive: true });
const result = { base, tests: [] };
const save = () => writeFileSync(join(out, 'result.json'), JSON.stringify(result, null, 2));
const diff = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const deg = rad => rad * 180 / Math.PI;
const yaw = a => Math.atan2(a.n[0], a.n[2]);
const delta = (a, b) => deg(Math.atan2(Math.sin(yaw(a)-yaw(b)), Math.cos(yaw(a)-yaw(b))));

// Read the live Three.js camera at render time. Only real browser inputs move it.
function observe() {
  const bus = window.__THREE_DEVTOOLS__ = new EventTarget();
  const stats = window.orbitTest = { frames: 0, lost: 0, pointers: {}, wheel: 0 };
  window.events=[];
  for(const name of ['pointerdown','pointerup','click'])addEventListener(name,e=>{
    window.events.push([name,e.target.id||e.target.tagName,e.clientX,e.clientY,performance.now()]);
  },true);
  addEventListener('webglcontextlost', () => stats.lost++, true);
  addEventListener('pointerdown', e => {
    if (e.isTrusted && e.target.tagName === 'CANVAS')
      stats.pointers[e.pointerType] = (stats.pointers[e.pointerType] || 0) + 1;
  }, true);
  addEventListener('wheel', e => { if (e.isTrusted) stats.wheel++; }, true);
  bus.addEventListener('observe', ({ detail: renderer }) => {
    if (!renderer.isWebGLRenderer) return;
    const render = renderer.render;
    renderer.render = function (scene, camera) {
      const value = render.apply(this, arguments);
      if (camera.isPerspectiveCamera && renderer.domElement.parentElement?.id === 'stage-canvas-wrap') {
        stats.frames++;
        stats.p = camera.position.toArray();
        stats.n = camera.matrixWorld.elements.slice(8, 11);
        stats.distance = camera.position.length();
      }
      return value;
    };
  });
}

async function exercise(browser, id, device) {
  const touch = device === 'touch', width = touch ? 412 : 1440;
  const height = touch ? 892 : Number(process.env.GALLERY_DESKTOP_HEIGHT || 960);
  const p = await browser.newPage({ viewport:{width, height}, isMobile:touch, hasTouch:touch, deviceScaleFactor:1 });
  const cdp = touch && await p.context().newCDPSession(p);
  const dir = join(out, id, device);
  mkdirSync(dir, {recursive:true});
  const test = {id, device, errors:[], steps:{}, shots:[]};
  result.tests.push(test);
  const start = Date.now();
  p.setDefaultTimeout(65000);
  p.on('pageerror', e => test.errors.push(String(e)));
  p.on('console', m => { if (m.type()==='error') test.errors.push(m.text().slice(0,900)); });
  p.on('response', r => { if (r.status()>=400) test.errors.push([r.status(),r.url()]); });
  await p.addInitScript(observe);
  const read = () => p.evaluate(() => window.orbitTest);
  const frames = async count => {
    const frame = (await read()).frames;
    await p.waitForFunction(goal => window.orbitTest.frames >= goal, frame + count);
  };
  const hit = async target => {
    const el = typeof target === 'string' ? p.locator(target) : target;
    await el[touch?'tap':'click']({timeout:8000});
  };
  const capture = async name => {
    await p.screenshot({path:join(dir,name+'.png'),timeout:30000});
    test.shots.push(name);
  };
  const sample = async (name, shot=false) => {
    const s = test.steps[name] = await read();
    s.ms = Date.now()-start;
    if (shot) await capture(name);
    save();
    return s;
  };
  const ready = async () => {
    await p.waitForFunction(id => {
      const $ = k => document.getElementById(k);
      const label = $('stage-telemetry').textContent;
      return !$('stage-overlay').hidden && $('stage-loading').hidden && label.includes('ID '+id)
        && label.includes('三角面') && location.hash==='#observer='+id;
    }, id);
    await frames(3);
  };
  const controls = () => p.evaluate(() => ['ctrl-autorotate','ctrl-reset','stage-close'].map(id => {
    const el=document.getElementById(id), r=el.getBoundingClientRect();
    return {id,x:r.x,y:r.y,w:r.width,h:r.height,ok:r.top>=0 && r.left>=0 && r.bottom<=innerHeight+.5 &&
      r.right<=innerWidth+.5 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  }));
  const gesture = async (from,to,steps) => {
    const send = (type,touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const points = t => from.map(([x,y],i) => ({id:i+1,x:x+t*(to[i][0]-x),y:y+t*(to[i][1]-y)}));
    await send('touchStart',points(0));
    for(let j=1;j<=steps;j++) await send('touchMove',points(j/steps));
    await send('touchEnd',[]);
  };
  const x=width/2,y=height/2;
  const drag = async (dx,dy=0) => {
    if (touch) return gesture([[x-dx/2,y-dy/2]],[[x+dx/2,y+dy/2]],9);
    await p.mouse.move(x-dx/2,y-dy/2);
    await p.mouse.down();
    await p.mouse.move(x+dx/2,y+dy/2,{steps:8});
    await p.mouse.up();
  };
  const zoom = async (near,limit=false) => {
    if (touch) {
      const a = limit ? 22 : 72, b = limit ? 150 : 106;
      const pair = r => [[x-r,y],[x+r,y]];
      for(let i=0;i<(limit?3:1);i++) await gesture(pair(near?a:b),pair(near?b:a),8);
    } else {
      await p.mouse.move(x,y);
      await p.mouse.wheel(0,(near?-1:1)*(limit?13500:600));
    }
    await frames(5);
  };
  try {
    console.log('START',id,device);
    await p.goto(base+'#observer='+id,{waitUntil:'domcontentloaded'});
    test.domMs=Date.now()-start;
    await ready();
    test.title = await p.title();
    assert.match(test.title,/万象资产展厅/);
    test.gpu = await p.evaluate(()=>{
      const gl=document.querySelector('#stage-canvas-wrap canvas').getContext('webgl2');
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    });
    const auto = await sample('auto');
    await frames(14);
    const autoTravel=Math.abs(delta(auto,await read()));
    test.autoRotationDegrees=autoTravel;
    if(id==='sol-moon') assert(autoTravel<.08,'moon reference pose should remain stable');
    else assert(autoTravel>.08,'no auto rotation');
    await hit('#hud-switch');await hit('[data-level="full"]');
    test.controls = await controls();
    assert(test.controls.every(b=>b.ok),JSON.stringify(test.controls));
    if(await p.locator('#ctrl-autorotate').evaluate(el=>el.classList.contains('is-active')))
      await hit('#ctrl-autorotate');
    await hit('#ctrl-reset');await frames(3);
    const home=await sample('home',true);
    await hit('#hud-switch');await hit('[data-level="off"]');
    await frames(3);
    await capture('front');
    let prev=home, travel=0;
    for (let k=1;k<=4;k++){
      await drag(height/4);
      await frames(k===4?100:51);
      const pose=await sample('turn'+k,k!==4);
      const moved=delta(pose,prev);
      assert(moved < -75 && moved > -105,'quarter turn '+moved);
      travel+=moved;
      prev=pose;
    }
    test.rotationDegrees=travel;
    assert(Math.abs(travel+360)<1,'full rotation '+travel);
    await zoom(true);
    const near=await sample('near',true);
    assert(near.distance<home.distance*.86);
    await zoom(false);
    assert(Math.abs((await read()).distance/home.distance-1)<.04,'reverse zoom');
    await zoom(true,true);
    const closest=await sample('closest');
    assert(closest.distance>2.8 && closest.distance<3.2,'zoom through body or clamp too far');
    await zoom(false,true);
    const far=await sample('farthest');
    assert(far.distance/home.distance>2.9 && far.distance/home.distance<3.1,'unbounded zoom out');
    await hit('#hud-switch');
    await hit('[data-light="solar"]');
    await p.waitForSelector('[data-light="solar"].is-active');
    await drag(width*.29,height*.11);
    await hit('#ctrl-reset');
    await frames(2);
    const reset=await sample('reset',true);
    await frames(40);
    const stable=await sample('stable');
    test.drift=Math.max(diff(home.p,reset.p),diff(home.p,stable.p),diff(home.n,stable.n));
    assert(test.drift<1e-5,'residual inertia '+test.drift);
    await hit('[data-light="museum"]');
    if(touch) {
      await p.setViewportSize({width:height,height:width});await frames(5);await hit('#ctrl-reset');
      test.landscape = await controls();
      assert(test.landscape.every(b=>b.ok),JSON.stringify(test.landscape));
      const wide=await sample('landscape',true);
      if(id==='sol-moon') assert(Math.abs(wide.distance/home.distance-1)<1e-5,'moon telescope fit changed distance');
      else assert(wide.distance<home.distance*.86,'landscape refit');
      await p.setViewportSize({width,height});await frames(6);await hit('#ctrl-reset');await frames(4);
      await sample('portrait',true);
      assert(diff((await read()).p,home.p)<1e-5,'portrait refit');
    }
    await drag(width*.22);
    console.log('CLOSE',id,device);
    await hit('#stage-close');
    await p.waitForFunction(()=>document.querySelector('#stage-overlay').hidden && !location.hash,null,{timeout:3500});
    test.closed=true;
    console.log('REENTER',id,device);
    const card=p.locator('article[data-open-observer]').filter({has:p.locator('code',{hasText:id})}).first();
    await hit(card.locator('.card-title'));
    console.log('CARD',id,device,await p.title());
    await ready();
    const again=await sample('reentered',true);
    assert(diff(again.p,home.p)<1e-5,'re-entry drift');
    assert(again.pointers[device==='touch'?'touch':'mouse']>4 && (touch||again.wheel>=4));
    assert(!again.lost && !test.errors.length,JSON.stringify(test.errors));
    await hit('#stage-close');
    test.pass=true;
    console.log('PASS',id,device,travel.toFixed(2),test.drift.toExponential(2),test.shots.length,Date.now()-start);
  } catch(e) {
    test.events=await p.evaluate(()=>window.events.slice(-15)).catch(()=>[]);
    test.failure=String(e.stack);console.error('FAIL',id,device,test.failure.slice(0,450));
    await capture('failure').catch(()=>{});
    process.exitCode=1;
  } finally { save();await p.close(); }
}

(async()=>{
  const hash=async()=>createHash('sha256').update(new Uint8Array(await (await fetch(base+'gallery.js')).arrayBuffer())).digest('hex');
  result.build=await hash();
  const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=d3d11','--disable-background-networking']});
  try {
    for(const id of idFilter?[idFilter]:ids) for(const device of deviceFilter?[deviceFilter]:devices) {
      await exercise(browser,id,device);
    }
    assert.equal(await hash(),result.build);
    result.pass=result.tests.every(t=>t.pass);save();
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
