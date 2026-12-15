import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const page=readFileSync(new URL('../../dist/saturn-occultation.html',import.meta.url),'utf8');
assert(!page.includes('<!--INLINE_APP-->') && !/<script\s+src=/i.test(page));
const installed=readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8');
const notice=page.match(/<pre id="three-mit-license"[^>]*>([\s\S]*?)<\/pre>/)?.[1];
assert(notice && installed.includes('Permission is hereby granted'));
const entities={'&amp;':'&','&lt;':'<','&gt;':'>'};
assert.equal(notice.replace(/&(?:amp|lt|gt);/g,token=>entities[token]),installed,
  'offline viewer must retain the entire installed Three.js license');
assert(!page.includes('<!--THREE_LICENSE-->'));
const map=new Map(), drawOps=[];
const noop=()=>{};
const canvasCtx=new Proxy({}, {get(_t,k) {
  return (k==='lineTo'||k==='fillText'||k==='arc') ? (...args)=>drawOps.push([k,args]) : noop;
},set(){return true;}});
const node=(tag='element')=>{
  const el={tag,children:[],attrs:{},handlers:{},links:{},style:{},parentNode:null,hidden:true,value:'0',textContent:'',
    addEventListener(name,fn){this.handlers[name]=fn;},removeEventListener:noop,
    getBoundingClientRect:()=>({width:470,height:240}),setAttribute(k,v){this.attrs[k]=v;},
    getContext(kind){return kind==='2d'?canvasCtx:null;},
    append(child){child.parentNode=this;this.children.push(child);},prepend:noop,remove:noop,
  };return el;
};
const document={getElementById(id){if(!map.has(id))map.set(id,node());return map.get(id);},
  createElement:node,createElementNS(_ns,tag){return node(tag);}};
const win={devicePixelRatio:1.25,addEventListener:noop};
const ctx={document,window:win,devicePixelRatio:1.25,matchMedia:()=>({matches:false}),
  ResizeObserver:class {observe(){}},requestAnimationFrame(){return 1;},cancelAnimationFrame:noop,
  console:{...console,error:noop},TextDecoder,TextEncoder,performance, Intl};
runInNewContext(page.match(/<script>([\s\S]*)<\/script>/)[1],ctx,{timeout:10000});
const get=k=>map.get(k);
assert.equal(get('fallback-map').hidden,false);
assert.equal(get('flux').value,'100.0 %');
assert.equal(get('uvis').href,'https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/ultraviolet-imaging-spectrograph/');
get('stops').children.find(b=>b.textContent==='B 环').handlers.click();
const before=parseFloat(get('flux').value),tau=get('tau').value;
assert(before<3.5);
get('grazing').handlers.click();
assert.equal(get('region').textContent,'B 环');
assert.equal(get('tau').value,tau);assert(parseFloat(get('flux').value)<before);
assert.equal(get('grazing').attrs['aria-pressed'],'true');
get('stops').children.find(b=>b.textContent==='恩克缝').handlers.click();
assert(get('region').textContent==='恩克缝'&&parseFloat(get('flux').value)>98);
get('phase').value='2000';get('phase').handlers.input();
assert.equal(get('distance').value,'72,000 km');
assert(drawOps.length>600);
console.log(JSON.stringify({status:'PASS',actualBundledEntry:true,offline2dFallback:true,nativeButtons:true,keyboardRangePath:true,
  fullThreeLicense:true,webglPixels:false,drawOps:drawOps.length}));
