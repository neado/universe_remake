import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ID, SYSTEM, ROUTE, FRAMES, matches, camera, passage, probe }
  from '../../../src/celestial-observers/bin-icegiant/model.js';

const ok = {currentSystemId:SYSTEM,wonderDive:{active:true,systemId:SYSTEM,bodyId:ID}};
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);

test('only the registered Explore route, and only its active dive',()=>{
  assert.equal(ROUTE,'deep-approach:bin-icegiant');
  assert.ok(matches(ok));
  for (const delta of [{active:false},{bodyId:'bin-stars'},{bodyId:'imp-icegiant'},{systemId:'cygnus'}])
    assert.equal(matches({...ok,wonderDive:{...ok.wonderDive,...delta}}),false);
  assert.equal(matches({...ok,currentSystemId:'cygnus'}),false);
  assert.equal(matches(null),false);
});

test('consistent cloud incidence at every camera, including rotated and narrow',()=>{
  for(const ratio of [16/9,390/844]) for(let i=0;i<FRAMES.length;i++) {
    const c=camera(i,ratio);
    for(const dir of [c.axis,c.red,c.blue]) near(Math.hypot(...dir),1);
    const center=probe(c,c.x,c.y);
    near(center.latitude,c.beta);
    near(center.blue.cosine,Math.max(0,c.blue[2]));
    near(center.red.cosine,Math.max(0,c.red[2]));
    assert.equal(probe(c,c.x+c.radius*1.001,c.y),null);
  }
  assert.equal(camera(0,1,{tilt:180}).beta,83);
  assert.equal(camera(0,1,{tilt:-180}).beta,-83);
});

test('forward plane crossings, parallel rays, and a dual-illumination sample',()=>{
  const N=[0,1,0];
  near(passage([0,1,0],[.8,-.6,0],N),4/3);
  assert.equal(passage([0,1,0],[1,0,0],N),Infinity);
  assert.equal(passage([0,1,0],[0,1,0],N),Infinity);
  const point=probe(camera(5,16/9),(584-800)/900,(450-155)/900);
  near(point.latitude,-10.856199211415886);
  near(point.blue.crossing,1.5582733061212404);
  near(point.blue.cosine,.8422386643526149);
  near(point.red.cosine,.6564207023335895);
  assert.equal(point.red.crossing,Infinity);
});

test('frozen inputs and unique JPEG originals match the evidence ledger',()=>{
  const dir=new URL('../../../docs/celestial/bin-icegiant/evidence/',import.meta.url);
  const root=new URL('../../../',import.meta.url);
  const info=JSON.parse(readFileSync(new URL('manifest.json',dir),'utf8'));
  const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
  for(const [src,sum] of Object.entries(info.inputs))
    assert.equal(sha(readFileSync(new URL(src,root))),sum);
  assert.match(info.buildSHA256,/^[0-9a-f]{64}$/);
  assert.ok(info.frames.length>=8&&info.frames.length<=16);
  assert.equal(new Set(info.frames.map(f=>f.sha256)).size,info.frames.length);
  for(const {file,sha256} of info.frames) {
    assert.match(file,/^[0-9]{2}-[a-z-]+\.jpg$/);
    const raw=readFileSync(new URL(file,dir));
    assert.equal(raw.readUInt16BE(),0xffd8);
    assert.equal(raw.readUInt16BE(raw.length-2),0xffd9);
    assert.equal(sha(raw),sha256,file);
  }
});
