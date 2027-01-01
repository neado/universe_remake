import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isBoreasOrbit,geometry,BOREAS} from '../../../src/celestial-observers/proxima-c-i/index.mjs';
import {DIAMETER,SITES,locate,eclipse,createField,expose,probe} from '../../../src/celestial-observers/proxima-c-i/terrain.mjs';

const data=createField();
const render=(angle,mode)=>{
  const arr=new Uint8ClampedArray(DIAMETER*DIAMETER*4);
  expose(data,geometry(angle,mode),mode,arr);
  return createHash('sha256').update(arr).digest('hex');
};

test('specific moon, parent and system, not a substring or sibling',()=>{
  const exact={view:'orbit',systemId:BOREAS.systemId,body:{id:BOREAS.id,parentId:BOREAS.parentId,isMoon:true}};
  assert.equal(BOREAS.route,'atlas-orbit:proxima-c-i');
  assert.ok(isBoreasOrbit(exact));
  for(const wrong of [{view:'solar'},{systemId:'sol'},{body:{...exact.body,id:'proxima-c-ii'}},
    {body:{...exact.body,isMoon:false}},{body:{...exact.body,parentId:'proxima-b'}}]){
    assert.equal(isBoreasOrbit({...exact,...wrong}),false);
  }
});
test('phase endpoints, unit star and bounded penumbra in the synthetic model',()=>{
  assert.equal(geometry(0).illuminated,1);
  assert.equal(geometry(180).illuminated,0);
  assert.throws(()=>geometry(NaN));assert.throws(()=>geometry(88,'bright'));
  for(let a=0;a<=180;a+=3){
    assert.ok(Math.abs(Math.hypot(...geometry(a).star)-1)<1e-5);
  }
  assert.equal(eclipse(0,0,88),.075);
  assert.equal(eclipse(0,0,60),1);
  assert.ok(eclipse(-.5,0,75)>eclipse(.5,0,75));
  assert.ok(eclipse(-.5,0,101)<eclipse(.5,0,101));
});
test('sun direction changes visible terrain, but relief channel is phase invariant',()=>{
  assert.notEqual(render(26,'natural'),render(95,'natural'));
  assert.equal(render(26,'survey'),render(95,'survey'));
  assert.equal(render(26,'natural'),render(26,'occultation'));
  assert.notEqual(render(78,'natural'),render(78,'occultation'));
});
test('local signal is sampled at the actual probe pixel; winding around limb stays finite',()=>{
  const light=geometry(64);
  const sites=SITES.map(p=>probe(data,p,light,'natural'));
  assert.equal(new Set(sites.map(s=>s.height)).size,3);
  assert.equal(new Set(sites.map(s=>s.irradiance)).size,3);
  for(let i=0;i<360;i++){
    const point=locate(Math.cos(i)*2,Math.sin(i)*2);
    const s=probe(data,point,light,'natural');
    assert.ok(Number.isFinite(s.height)&&s.irradiance>=0&&s.irradiance<=1);
    assert.equal(s.height,data.elevation[s.x+s.y*DIAMETER]);
  }
  assert.equal(probe(data,SITES[0],geometry(88,'occultation'),'occultation').occlusion,.075);
});
