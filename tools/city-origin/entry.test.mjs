import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
import {wireCityVisual} from './assembly.mjs';

test('actual compiled city entry freezes at the confirmed desk and resumes at the same point',async()=>{
  const entry=new URL('../city-slice/visual.mjs',import.meta.url);
  const folder=new URL('../city-slice/',import.meta.url);
  const nodes=new Map(),shellParts=new Map();
  const windowListeners=new Map();
  let reads=0;
  function element(){
    const listeners=[];
    return {dataset:{},listeners,inert:false,hidden:true,focused:false,style:{},
      classList:{add(){},remove(){}},
      addEventListener(n,f){listeners.push([n,f]);}, click(trusted){for(const [n,fn] of listeners)if(n==='click')fn({isTrusted:trusted});},
      setAttribute(k,v){this[k]=v;},setPointerCapture(){},
      focus(){this.focused=true;},
      replaceChildren(...kids){this.kids=kids;},
      remove(){this.removed=true;},
      getContext(){return {fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){}}}};
  }
  for(const k of ['view','readout','use','head','controls','reset','center','cityOriginBoundary'])nodes.set(k,element());
  const forward=element();
  forward.dataset.dir='w';
  for(const n of ['open','panel','slot','back','note'])shellParts.set('[data-city-'+n+']',element());
  nodes.get('cityOriginBoundary').querySelector=k=>shellParts.get(k);
  const put={
    document:{body:{...element(),prepend(){}},createElement(n){const el=element();if(n==='iframe')el.credentialless=false;return el;},
      querySelectorAll:sel=>sel==='[data-dir]'?[forward]:[],getElementById:key=>nodes.get(key)},
    window:{innerWidth:1280,innerHeight:720,devicePixelRatio:1,
      addEventListener(n,fn){if(!windowListeners.has(n))windowListeners.set(n,[]);windowListeners.get(n).push(fn);}},
    location:{href:'http://127.0.0.1:4188/index.html',search:'?proof=1'},
    requestAnimationFrame(){},
    __originRenderer:{domElement:element(),setPixelRatio(){},setSize(){},render(){reads++;}},
  };
  const old=new Map(Object.keys(put).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try{
    for(const [k,v] of Object.entries(put))Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
    const inject=`
      export const check={
        walk(n){for(let i=0;i<Math.abs(n);i++)movement(0,Math.sign(n),1/60);draw();},
        action(){ action();draw(); },
        state(){return {...state};}, one(){frame(performance.now()+50);},
        active(){return originBoundary.active;},
        board(riding){glide.riding=riding;draw();}
      };
    `;
    const origin=readFileSync(entry,'utf8'), marker='new T.WebGLRenderer({antialias:true})';
    assert.equal(origin.split(marker).length,2);
    const bundle=buildSync({stdin:{contents:wireCityVisual(origin).replace(marker,'globalThis.__originRenderer')+inject,
      loader:'js',resolveDir:fileURLToPath(folder)},bundle:true,format:'esm',write:false}).outputFiles[0].text;
    const {check}=await import('data:text/javascript;base64,'+Buffer.from(bundle).toString('base64'));
    const open=shellParts.get('[data-city-open]'), back=shellParts.get('[data-city-back]'), slot=shellParts.get('[data-city-slot]');
    assert(open.hidden);
    const fire=(type,event)=>forward.listeners.find(([n])=>n===type)[1](event);
    let suppressed=false;
    fire('pointerdown',{pointerId:7,button:0});
    fire('touchstart',{cancelable:true,preventDefault(){suppressed=true;}});
    fire('pointerup',{pointerId:7});
    assert(suppressed&&check.state().z>-9.6,'a touch nudge still moves but suppresses a delayed click on Reset');
    const afterTap=check.state();
    fire('click',{pointerType:'touch',detail:1});
    assert.deepEqual(check.state(),afterTap);
    fire('click',{detail:0});
    assert(check.state().z>afterTap.z,'keyboard activation still nudges forward');
    nodes.get('reset').click(true);
    check.walk(236);check.action();check.walk(282);check.action();
    assert(check.state().complete);assert(!open.hidden);
    check.board(true);assert(open.hidden);open.click(true);assert(!check.active());
    check.board(false);assert(!open.hidden);
    open.click(false);assert(!check.active());
    open.click(true);assert(check.active()&&slot.kids[0].credentialless&&nodes.get('controls').inert);
    assert.equal(slot.kids[0].src,'http://127.0.0.1:4188/native-explore.html');
    const before=check.state(), drew=reads;
    for(let i=0;i<5;i++)check.one();
    assert.deepEqual(check.state(),before);assert.equal(reads,drew);
    back.click(true);
    assert(!check.active()&&!nodes.get('controls').inert&&open.focused&&slot.kids[0].removed);
    assert.deepEqual(check.state(),before);
    check.walk(-300);
    assert(check.state().z<0&&open.hidden);
  }finally{
    for(const [k,d] of old)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
});
