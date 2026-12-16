import test from 'node:test';
import assert from 'node:assert/strict';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import {
  contactPositions, directFraction, isHorizonITarget, model, sample, tracks,
} from '../../../src/celestial-observers/ghalo-i/model.js';
import { horizonISources } from '../../../src/celestial-observers/ghalo-i/index.js';

test('finite source disc has interior and exterior contacts',()=>{
  const r=model.angularRadius;
  for(const d of [0,.1,1-r]) assert.equal(directFraction(d),0);
  for(const d of [1+r,1.5,3]) assert.equal(directFraction(d),1);
  assert.ok(directFraction(1-r+1e-4)>0);
  assert.ok(directFraction(1+r-1e-4)<1);
  assert.equal(directFraction(.999,0),0);
  assert.equal(directFraction(1,0),1);
  assert.equal(directFraction(1.001,0),1);
  assert.throws(()=>directFraction(NaN));
  assert.throws(()=>directFraction(-1));
  assert.throws(()=>directFraction(.81,2));
});

test('uniform finite disk overlap is bounded, monotonic, and agrees with independent numerical area integral',()=>{
  let prev=-1;
  for(let i=0;i<150;i++){
    const s=directFraction(i/100);
    assert.ok(s>=prev&&0<=s&&s<=1);
    prev=s;
  }
  const r=model.angularRadius;
  for(const d of [.70,.9,1,1.14,1.30]){
    let occ=0;
    const dx=2*r/20000;
    for(let i=0;i<20000;i++){
      const x=-r+dx*(i+.5);
      if(Math.abs(x+d)>=1)continue;
      occ+=2*Math.min(Math.sqrt(r*r-x*x),Math.sqrt(1-(x+d)**2))*dx;
    }
    assert.ok(Math.abs(directFraction(d)-(1-occ/(Math.PI*r*r)))<2e-5);
  }
});

test('central, grazing, missed paths and point-source alternative',()=>{
  const a=sample(0,'center','finite'),b=sample(0,'graze','finite'),c=sample(0,'miss','finite');
  assert.equal(a.state,'umbra');
  assert.equal(b.state,'penumbra');
  assert.ok(b.flux>0&&b.flux<.5);
  assert.equal(sample(0,'graze','point').flux,0);
  assert.equal(c.flux,1);
  for(const key of Object.keys(tracks)){
    assert.equal(sample(model.halfTrack,key,'finite').flux,1);
    assert.equal(sample(.75,key,'finite').flux,sample(-.75,key,'finite').flux);
  }
  assert.deepEqual(contactPositions(tracks.graze.impact,1-model.angularRadius),[]);
  assert.deepEqual(contactPositions(tracks.miss.impact,1+model.angularRadius),[]);
  assert.deepEqual(contactPositions(1,1),[0]);
  const edges=contactPositions(tracks.center.impact,1+model.angularRadius);
  assert.equal(edges[0],-edges[1]);
  assert.ok(Math.abs(Math.hypot(edges[1],tracks.center.impact)-1-model.angularRadius)<1e-12);
});

test('only the exact authored Gargantua moon enables the native command',()=>{
  const system=getStarSystemPreset('gargantua');
  const parent=system.planets.find(p=>p.id==='gargantua-halo');
  const body=parent.moons[0];
  const mesh={isMesh:true,name:'grand-orbit-primary:ghalo-i'};
  const raw={id:body.id,body,isMoon:true,parentId:parent.id};
  assert.equal(isHorizonITarget(mesh,system,raw),true);
  assert.equal(isHorizonITarget(null,system,raw),false);
  assert.equal(isHorizonITarget(mesh,{...system,id:'sol'},raw),false);
  assert.equal(isHorizonITarget(mesh,{...system,procedural:true},raw),false);
  assert.equal(isHorizonITarget(mesh,system,{...raw,body:parent.moons[1]}),false);
  assert.equal(isHorizonITarget(mesh,system,{...raw,body:{...body,name:'another Horizon'}}),false);
  assert.equal(isHorizonITarget(mesh,system,{...raw,isMoon:false}),false);
  assert.equal(isHorizonITarget(mesh,system,{...raw,parentId:'gargantua-mann'}),false);
  assert.equal(Object.values(horizonISources).every(s=>/https:\/\/[a-z.]+nasa.gov\//.test(s)),true);
});
