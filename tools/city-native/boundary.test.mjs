import test from 'node:test';
import assert from 'node:assert/strict';
import { createJourney, advance, use } from '../city-slice/journey.mjs';
import { FRAME_SANDBOX, NATIVE_COPY_POLICY, createNativeGate, nativePayloadLocation, prepareNativeCopy, inlineCityModule } from './boundary.mjs';

const walk=(s,z,n)=>{for(let i=0;i<n;i++) s=advance(s,{z},1/60);return s;};
test('only a completed real gate can hand off; cancel invalidates in-flight native loads',()=>{
 let s=createJourney();
 const g=createNativeGate(()=>s.complete);
 assert.equal(g.open(),null);
 s=walk(s,1,250);s=use(s);s=walk(s,1,75);
 assert(s.passed);
 assert.equal(g.open(),null);
 s=walk(s,1,160);s=use(s);
 assert(s.complete);
 const p={...s};
 const first=g.open();
 assert(g.current(first));
 assert.equal(g.open(),null);
 assert(g.close());
 assert(!g.current(first));
 const second=g.open();
 assert(second>first&&g.current(second));
 assert(!g.current(first));
 assert(g.close()&&!g.close());
 assert.deepEqual(s,p);
});
test('developer-local payload is fixed to its sibling and cannot reference an account or remote site',()=>{
 for(const url of ['https://127.0.0.1/','http://example.test/','http://localhost.example.test/','file:///tmp/index.html',
   'http://user:pass@localhost/','javascript:alert(1)'])assert.equal(nativePayloadLocation(url),null);
 for(const host of ['127.0.0.1','localhost','[::1]']) {
  const url=nativePayloadLocation('http://'+host+':4187/tools/index.html?path=https://example.test/#else');
  assert.equal(url.pathname,'/tools/native-frame.html');
  assert.equal(url.host,host+':4187');
  assert.equal(url.search,'');
 }
});
test('copy pins original entry once, blocks network and leaves no storage or navigation privilege',()=>{
 const base='<html><head><link rel="preconnect" href="https://example.test"></head>'+
   '<body><button id="btn-ring-rail">环轨观光</button><script>const s=new URLSearchParams(location.search).get("system");</script></body></html>';
 const out=prepareNativeCopy(base);
 assert.equal(FRAME_SANDBOX,'allow-scripts');
 assert.match(out,/http-equiv="Content-Security-Policy"/);
 assert.match(out,/const s="imperial-core"/);
 assert(!out.includes('example.test')&&!out.includes('rel="preconnect"'));
 assert(out.includes('id="btn-ring-rail"'));
 assert(!/https?:|https?\/\//.test(NATIVE_COPY_POLICY));
 assert.match(NATIVE_COPY_POLICY,/connect-src data: blob:/);
 assert.match(NATIVE_COPY_POLICY,/form-action 'none'/);
 assert.throws(()=>prepareNativeCopy(base+base));
 assert.throws(()=>prepareNativeCopy('<head></head><p>plain page</p>'));
});

test('minified JS replacement preserves literal dollar tokens and no second module escapes',()=>{
 const source='<head><script type="importmap">{}</script></head><body><script type="module" src="./visual.mjs"></script></body>';
 const code="const names = [$&,$$,$', $`];";
 assert.equal(inlineCityModule(source,'<p>城市</p>',code), '<head></head><body><p>城市</p>\n<script>'+code+'</script></body>');
 assert.throws(()=>inlineCityModule(source+source,'<p>城市</p>',code));
 assert.throws(()=>inlineCityModule(source,'','</script>'));
});
