import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
import { DYSON_RELAY, DYSON_RELAY_SHOTS, createDysonRelayObserver, isDysonRelayRoute, renderDysonRelay, resolveDysonRelayShot, sampleDysonRelaySurface } from '../../../src/celestial-observers/dyson-relay-inner/index.js';
import { mountDysonRelayPreview } from './preview.js';

let allocations=0;
globalThis.OffscreenCanvas=function(w,h){allocations++;return createCanvas(w,h);};
const pixelHash=ctx=>createHash('sha256').update(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data).digest('hex');
test('exact identity and explicit rejection of near-neighbor routes, masks and altered case',()=>{
  assert.equal(DYSON_RELAY.id,'dyson-relay-inner');
  assert.equal(DYSON_RELAY.system,'dyson-horizon');
  assert.equal(DYSON_RELAY.parent,'Helios-IX Dyson');
  assert.match(DYSON_RELAY.kind,/fictional rocky planet/);
  const obs=createDysonRelayObserver();
  for(const x of ['atlas-orbit:dyson-garden','atlas-orbit:dyson-ice-outpost','atlas-orbit:dyson-relay-inner-extra','atlas-orbit:DYSON-RELAY-INNER','dyson-relay-inner',null])
    {assert.equal(isDysonRelayRoute(x),false);assert.equal(obs.enter(x),false);}
  assert.throws(()=>resolveDysonRelayShot('thermal-real'),RangeError);
  assert.equal(obs.isActive(),false);
});
test('procedural topography is bounded, spans relief and emissivity, and closes the longitude seam',()=>{
  let lit=0,cool=0;
  for(let lat=-75;lat<=75;lat+=15){
    const east=sampleDysonRelaySurface(-180,lat),west=sampleDysonRelaySurface(180,lat);
    for(const k of ['relief','emission','albedo'])assert.ok(Math.abs(east[k]-west[k])<1e-11);
    for(let lon=-180;lon<180;lon+=3){
      const q=sampleDysonRelaySurface(lon,lat);
      assert.ok(q.relief>=0&&q.relief<=1&&q.albedo>=0&&q.albedo<1&&q.emission>=0&&q.emission<=1);
      if(q.emission>.34)lit++;if(q.emission<.01)cool++;
    }
  }
  assert.ok(lit>12&&cool>70);
  assert.throws(()=>sampleDysonRelaySurface(0,91),RangeError);
});
test('eight different real canvas frames, same pixels via one-frame cache',()=>{
  const d=createCanvas(640,360).getContext('2d'),o=createCanvas(640,360).getContext('2d');
  const obs=createDysonRelayObserver();assert.equal(obs.enter(DYSON_RELAY.route,null),true);const hashes=[];
  for(const shot of DYSON_RELAY_SHOTS){
    renderDysonRelay(d,{view:shot.id});obs.observe(o,{view:shot.id});
    const a=pixelHash(d),n=allocations;assert.equal(pixelHash(o),a);
    o.clearRect(0,0,640,360);obs.observe(o,{view:shot.id});
    assert.equal(pixelHash(o),a);assert.equal(allocations,n);hashes.push(a);
  }
  assert.equal(hashes.length,8);assert.equal(new Set(hashes).size,8);
});
test('resize/state switches recompose, exit returns exact opaque caller state and clears plate',()=>{
  const obs=createDysonRelayObserver(), token={pointed:'star-map',paused:false}, a=createCanvas(390,620).getContext('2d');
  assert.throws(()=>obs.observe(a),/not entered/);
  assert.ok(obs.enter(DYSON_RELAY.route,token));
  assert.equal(obs.enter(DYSON_RELAY.route,{wrong:true}),false);
  const p1=obs.observe(a,{view:'thermal'});assert.equal(p1.mode,'thermal');
  const src=pixelHash(a);
  const r=createCanvas(400,630).getContext('2d'), n=allocations;obs.observe(r,{view:'thermal'});assert.ok(allocations>n);
  assert.deepEqual(obs.exit(),{route:DYSON_RELAY.route,returnTo:token});
  assert.equal(obs.exit(),null);assert.throws(()=>obs.observe(a),/not entered/);
  assert.ok(obs.enter(DYSON_RELAY.route,token));const n2=allocations;obs.observe(a,{view:'thermal'});assert.ok(allocations>n2);
  assert.equal(pixelHash(a),src);
});
class Element {
  constructor(id='',doc=null){this.id=id;this.doc=doc;this.events=new Map();this.items=[];this.attrs={};this.dataset={};this.classList={add:()=>{}};}
  addEventListener(k,f){(this.events.get(k)??this.events.set(k,new Set()).get(k)).add(f);}
  removeEventListener(k,f){this.events.get(k)?.delete(f);}
  event(k,e={}){for(const f of this.events.get(k)??[])f(e);}
  appendChild(q){this.items.push(q);}
  setAttribute(k,v){this.attrs[k]=v;}
  focus(){this.doc.focused=this;}
}
function page(query){
  const canvas=createCanvas(640,360), doc={};
  const d=new Map(['#scene','#closed','#enter','#exit','#views','#message'].map(k=>[k,new Element(k,doc)]));
  canvas.dataset={};canvas.attrs={};canvas.setAttribute=(k,v)=>{canvas.attrs[k]=v;};d.set('#plate',canvas);
  doc.querySelector=k=>d.get(k);
  doc.body=new Element('#body',doc);doc.createElement=()=>new Element('button',doc);
  const win=new Element('win',doc);
  win.location={search:query};win.innerWidth=640;win.innerHeight=434;win.setTimeout=setTimeout;win.clearTimeout=clearTimeout;
  return {canvas,doc,win,d};
}
test('static preview controller enters, visibly switches, exits on Escape, restores focus, reopens',()=>{
  const p=page('?target=atlas-orbit%3Adyson-relay-inner&view=transit');
  const t=mountDysonRelayPreview(p);
  assert.ok(t.isActive());assert.equal(p.canvas.dataset.view,'transit');
  assert.equal(p.doc.focused,p.d.get('#views').items[2]);
  p.d.get('#views').items[4].event('click');
  assert.equal(p.canvas.dataset.view,'thermal');
  assert.equal(p.d.get('#views').items[4].attrs['aria-pressed'],'true');
  p.win.event('keydown',{key:'Escape'});
  assert.equal(t.isActive(),false);
  assert.equal(p.d.get('#scene').hidden,true);
  assert.equal(p.doc.focused,p.d.get('#enter'));
  p.d.get('#enter').event('click');
  assert.ok(t.isActive());assert.equal(p.canvas.dataset.view,'thermal');
  t.dispose();
  assert.equal(t.isActive(),false);
});
test('preview route denial never activates the observer for a different body',()=>{
  const p=page('?target=atlas-orbit%3Adyson-garden');
  const t=mountDysonRelayPreview(p);
  assert.equal(t.allowed,false);assert.equal(t.isActive(),false);assert.equal(t.open(),false);
  assert.equal(p.canvas.dataset.view,undefined);
  assert.equal(p.d.get('#enter').hidden,true);
});

test('staged collectors move across the star; foreground stays fixed and no surfaces are allocated on scrub',()=>{
  const canvas=createCanvas(800,450), c=canvas.getContext('2d'),o=createDysonRelayObserver();
  o.enter(DYSON_RELAY.route,7);
  const draw=p=>{
    o.observe(c,{view:'transit',phase:p,clean:true});
    const front=createHash('sha256').update(c.getImageData(10,180,120,200).data).digest('hex');
    const disc=c.getImageData(418,130,137,137).data;
    let covered=0;
    for(let j=0;j<137;j++)for(let i=0;i<137;i++){
      if((i-68)**2+(j-68)**2<65**2&&disc[(137*j+i)*4]<80)covered++;
    }
    return {front,all:pixelHash(c),covered};
  };
  const left=draw(0),count=allocations,mid=draw(.47),end=draw(1);
  assert.equal(left.front,mid.front);assert.equal(left.front,end.front);
  assert.equal(new Set([left.all,mid.all,end.all]).size,3);
  assert.ok(Math.abs(mid.covered-left.covered)>60||Math.abs(end.covered-left.covered)>60);
  assert.deepEqual(draw(0),left);assert.equal(allocations,count);
  assert.equal(o.exit().returnTo,7);
});
test('invalid phases, tiny hosts and unknown views fail without losing the session or mutating caller state',()=>{
  const c=createCanvas(320,240).getContext('2d'),o=createDysonRelayObserver();
  o.enter(DYSON_RELAY.route,'map');
  c.globalAlpha=.5;c.translate(9,8);c.shadowBlur=3;c.globalCompositeOperation='lighter';
  o.observe(c);
  const initial=pixelHash(c);
  for(const phase of [NaN,Infinity,-.5,1.01,'0']){
    assert.throws(()=>o.observe(c,{phase}),RangeError);
    assert.throws(()=>renderDysonRelay(c,{view:'transit',phase}),RangeError);
  }
  assert.throws(()=>o.observe(c,{view:'exit'}),RangeError);
  assert.throws(()=>o.observe(null),TypeError);
  assert.throws(()=>o.observe(createCanvas(80,90).getContext('2d')),RangeError);
  assert.equal(pixelHash(c),initial);
  assert.ok(Math.abs(c.globalAlpha-.5)<.005);assert.equal(c.getTransform().e,9);
  assert.equal(c.shadowBlur,3);assert.equal(c.globalCompositeOperation,'lighter');
  assert.equal(o.exit().returnTo,'map');
});
test('unmount is final, clears active control and rejects a late reopen',()=>{
  const p=page('?view=arrival'), ui=mountDysonRelayPreview(p);
  ui.dispose();ui.dispose();
  p.d.get('#enter').event('click');p.win.event('resize');p.win.event('keydown',{key:'Escape'});
  assert.equal(ui.open(),false);assert.equal(ui.isActive(),false);
  assert.equal(p.canvas.dataset.view,undefined);
});

test('the synthetic thermal warning remains visible in clean mode',()=>{
  const c=createCanvas(390,600).getContext('2d'),o=createDysonRelayObserver();
  o.enter(DYSON_RELAY.route,0);o.observe(c,{view:'thermal'});
  const normal=pixelHash(c);o.observe(c,{view:'thermal',clean:true});assert.equal(pixelHash(c),normal);
  o.exit();
});
test('explicit retained targets skip idle copies but never suppress another context or a forced redraw',()=>{
  const o=createDysonRelayObserver(),a=createCanvas(400,240).getContext('2d'),b=createCanvas(400,240).getContext('2d');
  let calls=0;
  const draw=a.drawImage.bind(a);a.drawImage=(...args)=>{calls++;return draw(...args);};
  assert.ok(o.enter(DYSON_RELAY.route,null));
  o.observe(a,{retained:true});const frame=pixelHash(a);
  o.observe(a,{retained:true});assert.equal(calls,1);
  o.observe(b,{retained:true});assert.equal(pixelHash(b),frame);
  a.clearRect(0,0,400,240);o.observe(a);assert.equal(pixelHash(a),frame);
  assert.equal(calls,2);
  o.observe(a,{retained:true,phase:.3});assert.equal(calls,3);
  assert.notEqual(pixelHash(a),frame);o.exit();
});
