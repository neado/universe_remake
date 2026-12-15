import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';

test('assembled hall fixture keeps real gate, two camera modes, and return route',async()=>{
  const source=readFileSync(new URL('./visual.mjs',import.meta.url),'utf8');
  const renderer='new T.WebGLRenderer({antialias:true})';
  assert.equal(source.split(renderer).length,2);
  let last;
  function element(){
    const listeners=new Map();
    return {dataset:{},listeners,style:{},classList:{add(){},remove(){}},
      addEventListener(n,f){listeners.set(n,f);},setAttribute(){},setPointerCapture(){},
      getContext(){return {fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){}}}};
  }
  const nodes=new Map(['view','readout','use','head','controls','reset','center'].map(key=>[key,element()]));
  const put={
    document:{body:{...element(),prepend(){}},createElement:element,querySelectorAll(){return[];},
      getElementById:key=>nodes.get(key)},
    window:{innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener(){}},
    location:{search:'?proof=1'},requestAnimationFrame(){},
    __cityTestRenderer:{domElement:element(),setPixelRatio(){},setSize(){},render(scene,camera){last={scene,camera};}},
  };
  const original=new Map(Object.keys(put).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    for(const [k,v] of Object.entries(put))Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
    const check=`
      export function drive(steps,side,front){for(let i=0;i<steps;i++)movement(side,front,1/60);draw();present();}
      export function press(){action();draw();present();}
      export function look(yaw,pitch){view={yaw,pitch};present();}
      export function read(){present();return {state:{...state},yaw:view.yaw,third,traveler:traveler.visible,
        stopCount:cameraStops.length,distance:Number(document.body.dataset.camera)};}
    `;
    const bundle=buildSync({stdin:{contents:source.replace(renderer,'globalThis.__cityTestRenderer')+check,
      loader:'js',resolveDir:import.meta.dirname},bundle:true,format:'esm',write:false}).outputFiles[0].text;
    let ui;
    try { ui=await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64')); }
    catch (error) { throw new Error('Assembled fixture failed to start: '+error.message); }
    let start=ui.read();
    assert.equal(start.third,false);
    assert.equal(start.traveler,false);
    assert.equal(last.scene.children.filter(m=>m.name==='AtlasFoldTideLaunchHall').length,1);
    assert(!last.scene.children.some(x=>x.name==='HallRoofCeramic'),'no detached roof');
    assert(start.stopCount>13,'base rail plus actual hall geometry, not invisible stand-ins only');
    nodes.get('view').listeners.get('click')();
    assert(ui.read().third&&ui.read().traveler);
    ui.drive(236,0,1);
    let closed=ui.read();
    assert(closed.state.z<=.104001&&!closed.state.passed);
    ui.look(Math.PI-.021,.021);
    assert.equal(ui.read().distance,0,'real closed gate causes camera closeup rather than clipping');
    ui.look(0,.021);ui.press();ui.drive(282,0,1);
    assert(ui.read().state.passed&&nodes.get('use').disabled===false);
    ui.press();assert(ui.read().state.complete);
    const cameraPose=[...last.camera.position];
    nodes.get('view').listeners.get('click')();
    const eye=ui.read();
    assert(!eye.third&&!eye.traveler);
    assert.notDeepEqual([...last.camera.position],cameraPose);
    assert(eye.state.z>6);
    ui.drive(320,0,-1);
    assert(ui.read().state.z<0&&nodes.get('readout').textContent.includes('返回住区'));
  }finally{
    for(const [k,d] of original)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
});
