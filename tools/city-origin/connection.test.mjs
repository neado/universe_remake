import test from 'node:test';
import assert from 'node:assert/strict';
import {Script,createContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {atConfirmedDesk,bindCityOrigin,nativeFrameURL,FRAME_RESTRICTIONS} from './parent.mjs';
import {makeNativeDocument,wireCityVisual,makeCityDocument,verifyNativePair,CHILD_POLICY} from './assembly.mjs';
import {LAYOUT,createJourney,advance,use} from '../city-slice/journey.mjs';

const walk=(s,z,n)=>{for(let i=0;i<n;i++)s=advance(s,{z},1/60);return s;};
const realDesk=()=>use(walk(use(walk(createJourney(),1,265)),1,268));
test('native offer requires confirmation at the real desk and never follows the old finished flag out of the hall',()=>{
  const atDesk=realDesk();
  assert(atDesk.complete&&atConfirmedDesk(atDesk,LAYOUT));
  assert(!atConfirmedDesk(createJourney(),LAYOUT));
  assert(!atConfirmedDesk({...atDesk,x:Infinity},LAYOUT));
  const outside=walk(atDesk,-1,300);
  assert(outside.complete&&!atConfirmedDesk(outside,LAYOUT));
  for(const denied of ['file:///tmp/portal.html','https://localhost/','http://outside.test/',
    'http://127.0.0.1.outside.test/','http://person:secret@localhost/','javascript:alert(1)'])
    assert.equal(nativeFrameURL(denied),null);
  assert.equal(nativeFrameURL('http://127.0.0.1:4188/path/index.html?ignored=https://outside.test/#etc'),
    'http://127.0.0.1:4188/path/native-explore.html');
});
const element=()=>({
  callback:{},hidden:true,inert:false,focused:0,
  addEventListener(type,fn){this.callback[type]=fn;},
  focus(){this.focused++;},
  replaceChildren(node){this.node=node;},
});
test('trusted click alone opens a credentialless frame; close restores state, focus and inert controls',()=>{
  const el=Object.fromEntries(['open','panel','back','slot','note'].map(k=>[k,element()]));
  const events=element(),frame={
    credentialless:false,attrs:{},removed:0,
    setAttribute(k,v){this.attrs[k]=v;},remove(){this.removed++;},
  };
  const coords=realDesk();
  let arrived=false,freezes=0,resumes=0;
  const map={querySelector:s=>el[(/^\[data-city-(.+)\]$/u.exec(s)||[])[1]]};
  const untouched=element();
  const locked={...element(),inert:true};
  const bind=bindCityOrigin(map,{href:'http://127.0.0.1:4188/',doc:{createElement:k=>{assert.equal(k,'iframe');return frame;}},
    events,canOpen:()=>arrived&&atConfirmedDesk(coords,LAYOUT),freeze:()=>freezes++,thaw:()=>resumes++,inertNodes:[untouched,locked]});
  assert(el.open.hidden);
  el.open.callback.click({isTrusted:true});assert(!bind.active);
  arrived=true;bind.sync();assert(!el.open.hidden);
  el.open.callback.click({isTrusted:false});assert(!bind.active);
  el.open.callback.click({isTrusted:true});
  assert(bind.active&&el.slot.node===frame&&untouched.inert&&locked.inert);
  assert.equal(frame.src,'http://127.0.0.1:4188/native-explore.html');
  assert.equal(frame.attrs.sandbox,FRAME_RESTRICTIONS);
  assert(frame.credentialless&&!('srcdoc' in frame)&&!('message' in events.callback));
  el.open.callback.click({isTrusted:true});assert.equal(freezes,1);
  el.back.callback.click({isTrusted:false});assert(bind.active);
  el.back.callback.click({isTrusted:true});
  assert(!bind.active&&!untouched.inert&&locked.inert);
  assert.equal(frame.removed,1);assert.equal(resumes,1);assert.equal(el.open.focused,1);
  assert.deepEqual(coords,realDesk());
});
test('an unsupported browser keeps the city active and clears its warning when leaving the desk',()=>{
  const el=Object.fromEntries(['open','panel','back','slot','note'].map(k=>[k,element()]));
  let near=true;
  const bind=bindCityOrigin({querySelector:s=>el[s.match(/^\[data-city-(.+)\]$/u)[1]]},{
    href:'http://127.0.0.1:4188/',doc:{createElement:()=>({})},events:element(),
    canOpen:()=>near,freeze:()=>assert.fail('must not freeze the city'),thaw:()=>assert.fail('must not thaw'),
  });
  el.open.callback.click({isTrusted:true});
  assert(!bind.active&&el.panel.hidden&&!el.note.hidden&&!el.slot.node);
  assert.match(el.note.textContent,/不支持无凭据/);
  near=false;bind.sync();
  assert(el.open.hidden&&el.note.hidden);
});
test('no external widget, malformed bundle or unframed script launch',()=>{
  const html='<html><head></head><body><button id="btn-ring-rail"></button>'+
    '<script id="atlas-inline-assets" type="application/json">'+
    JSON.stringify({starshipUrl:'data:,'+'x'.repeat(16600),ringTerrain:['one']})+'</script>'+
    '<script>self.ranAssetLoader=true;</script>'+
    '<script defer>const x=new URLSearchParams(location.search).get("system");'+
    'const p=new URLSearchParams(location.search);self.__ATLAS_EXPLORE__={x,p:p.get("pass")};</script></body></html>';
  const out=makeNativeDocument(html);
  assert(out.includes("default-src 'none'"));
  assert.match(out,/self!==top && self.origin==='null'/u);
  assert.match(out,/system=imperial-core/u);assert.doesNotMatch(out,/location.search/u);
  assert.doesNotMatch(CHILD_POLICY,/https?:/u);
  const weatherHtml=html.replace('const x=', 'const weather=new URLSearchParams(location.search).get("weather-preview");const x=');
  assert(!makeNativeDocument(weatherHtml).includes('location.search'));
  const namingHtml=html.replace('</button>', '</button><button id="session-rename">命名</button><form id="session-naming" hidden><input id="session-name"><button type="submit">保存</button></form>');
  const withoutSave=makeNativeDocument(namingHtml);
  assert(withoutSave.includes('<div id="session-naming" inert hidden>'));
  assert(withoutSave.includes('<input disabled id="session-name">'));
  assert(!withoutSave.includes('<form')&&!withoutSave.includes('type="submit"'));
  assert.throws(()=>makeNativeDocument(html.replace('const x=', 'const other=new URLSearchParams(location.search).get("unexpected");const x=')));
  assert.throws(()=>makeNativeDocument(html.replace('</body>','<script src="outside"></script></body>')));
  assert.throws(()=>makeNativeDocument(html.replace('self.ranAssetLoader=true','self.ranAssetLoader=??')));
  const app=[...out.matchAll(/<script>([\s\S]+?)<\/script>/gu)].at(-1)[1];
  let self={origin:'http://127.0.0.1:4188'};
  const direct=createContext({self,top:self,URLSearchParams});new Script(app).runInContext(direct);
  assert(!self.__ATLAS_EXPLORE__);
  self={origin:'null'};
  const isolated=createContext({self,top:{},URLSearchParams});new Script(app).runInContext(isolated);
  assert.equal(self.__ATLAS_EXPLORE__.x,'imperial-core');
  assert.equal(self.__ATLAS_EXPLORE__.p,null);
  // This is a simulated status hand-off, not a GPU render.
  const code=[...out.matchAll(/<script>([\s\S]+?)<\/script>/gu)][0][1];
  const rAF=[], listeners={}, box={hidden:false,textContent:''}, rail={hidden:true,disabled:false,getClientRects:()=>[1]};
  const abr={origin:'null'};
  let booted=false;
  const veil={classList:{contains:name=>name==='is-done'&&booted}};
  const facade={self:abr,top:{},window:abr,
    document:{querySelector:()=>box,getElementById:id=>id==='btn-ring-rail'?rail:veil},
    requestAnimationFrame:fn=>rAF.push(fn),addEventListener:(n,fn)=>listeners[n]=fn};
  new Script(code).runInContext(createContext(facade));
  listeners.error();assert(!box.hidden);
  const tick=ms=>rAF.shift()(ms);
  tick(16);tick(32);assert(!box.hidden);
  abr.__ATLAS_EXPLORE__={getStatus:()=>({systemId:'other',ringRailTour:{active:false}})};
  rail.hidden=false;
  tick(48);tick(64);assert(!box.hidden);
  abr.__ATLAS_EXPLORE__.getStatus=()=>({systemId:'imperial-core',ringRailTour:{active:false}});
  tick(80);tick(96);assert(!box.hidden);
  booted=true;
  tick(112);assert(!box.hidden);
  tick(128);assert(box.hidden);
});

test('compiler does not use dollar substitution, keeps original entry unmodified, and rejects moved hooks',()=>{
  const origin=readFileSync(new URL('../city-slice/visual.mjs',import.meta.url),'utf8');
  const h=readFileSync(new URL('../city-slice/index.html',import.meta.url),'utf8');
  const c=wireCityVisual(origin);
  assert(c.includes('originBoundary.active')&&c.includes('originBoundary.sync()')&&!origin.includes('originBoundary'));
  assert.throws(()=>wireCityVisual(origin.replace('function frame(time){','function tick(time){')));
  const literal=`const tokens = ["$&","$$","$'"];`;
  const out=makeCityDocument(h,literal,'preview');
  assert(out.includes(literal)&&!out.includes('src="./visual.mjs"'));
  assert.throws(()=>makeCityDocument(h,'</script>','preview'));
});

test('the loopback preview serves only a matching, single-stamped pair of artifacts',()=>{
  const h=readFileSync(new URL('../city-slice/index.html',import.meta.url),'utf8');
  const native='<html>原生探索</html>';
  const city=makeCityDocument(h,'void 0;',native);
  assert.doesNotThrow(()=>verifyNativePair(city,Buffer.from(native)));
  assert.throws(()=>verifyNativePair(city,native+'!'),/Mismatched/);
  assert.throws(()=>verifyNativePair(h,native),/Mismatched/);
  assert.throws(()=>verifyNativePair(city+city,native),/Mismatched/);
});
