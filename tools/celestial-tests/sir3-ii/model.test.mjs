import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, ROUTE, VIEWS, SCIENCE, projectView, framing, profile } from '../../../src/celestial-observers/sir3-ii/model.mjs';
test('same physical ID and single route', () => {
  assert.equal(ID, 'sir3-ii');
  assert.equal(ROUTE, 'atlas-orbit:sir3-ii');
});
test('eight immutable and distinct render presets, separate reflectance and relief', () => {
  const values = Object.values(VIEWS);
  assert.equal(values.length, 8);
  assert.equal(new Set(values.map(({lon,lat,sun,range,mode}) => [lon,lat,sun,range,mode].join(','))).size, 8);
  assert.ok(values.every(Object.isFrozen));
  assert.deepEqual(new Set(values.map(v => v.mode)), new Set([0, 1]));
});
test('sanitized inputs and safe fallback', () => {
  assert.equal(projectView('constructor').title, VIEWS.arrival.title);
  const out = projectView('crosslight', { lon: 300, lat: -94, range: .1, sun: NaN, mode: 2 });
  assert.deepEqual([out.lon,out.lat,out.range,out.sun,out.mode],[180,-86,.28,81,0]);
});
test('science labels distinguish physical anchors from game geometry', () => {
  assert.match(SCIENCE.observed,/没有表明/);
  assert.match(SCIENCE.inference,/卡西尼/);
  assert.match(SCIENCE.fiction,/游戏设定/);
});
import { generate, WIDTH } from '../../../src/celestial-observers/sir3-ii/terrain.mjs';
test('same camera for both directions; reverse x/y components of the light, preserve depth',()=>{
  const {grazing:a,crosslight:b}=VIEWS;
  assert.equal(a.lon,b.lon);
  assert.equal(a.lat,b.lat);
  assert.equal(a.range,b.range);
  assert.equal(a.sun,-b.sun);
  assert.deepEqual(a.frame.slice(0,3),b.frame.slice(0,3));
  assert.equal(a.frame[3],-b.frame[3]);
});
test('sampled profile leaves the sky blank and returns the exact altitude for a sphere',()=>{
  const bytes=new Uint8Array(32*16*4).fill(128);
  const section=profile({bytes,width:32},projectView('disk'),[0,0,0,0],1,.5);
  assert.equal(section[0],null);
  assert.equal(section[200],null);
  assert.ok(Math.abs(section[100]-(128/255-.5)*.125)<1e-10);
});
test('deterministic geometry, no NaN columns; content and altimetry are independent of lighting',()=>{
  const tiny=generate(256);
  assert.deepEqual(tiny,generate(256));
  const bytes=generate(), width=WIDTH;
  assert.equal(bytes.length,width*width*2);
  let clipped=0;
  for(let i=0;i<bytes.length;i+=4) {
    assert.ok(bytes[i+2] || bytes[i+3], 'impossible normal');
    if (!bytes[i] || bytes[i]===255) clipped++;
  }
  assert.ok(clipped < width*width*.0001);
  const render=k=>profile({bytes,width},VIEWS[k],VIEWS[k].frame,16/9,.5);
  assert.deepEqual(render('grazing'),render('crosslight'));
  assert.notDeepEqual(render('grazing'),render('south'));
  const cross=render('relief').filter(z=>z!==null);
  assert.ok(Math.min(...cross)<0 && Math.max(...cross)>0);
});
test('zoom stays anchored on the same ray with peripheral parent kept in portrait frame',()=>{
  for(const key of Object.keys(VIEWS)){
    const a=projectView(key),b=projectView(key,{range:3.4});
    const fa=framing(key,a,.5),fb=framing(key,b,.5);
    assert.ok(Math.abs(fa.frame[1]/a.range - fb.frame[1]/b.range)<1e-9);
    if (fa.giant[2]>0) assert.ok(Math.abs(fa.giant[0])+fa.giant[2]<.5);
  }
});
