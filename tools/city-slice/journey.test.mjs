import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT, FIXTURES, createJourney, interaction, advance, use } from './journey.mjs';
const step=(s,x,z,count)=>{for(let i=0;i<count;i++)s=advance(s,{x,z},1/60);return s;};

test('spawn to local access: function only near reader, secured gate cannot be penetrated',()=>{
  const initial=createJourney();
  assert.strictEqual(use(initial),initial);
  let s=step(initial,0,1,280);
  assert(s.z<LAYOUT.gate);
  assert.equal(s.passed,false);
  assert.equal(s.door,'secured');
  assert(interaction(s).enabled);
  s=use(s);
  assert.equal(s.door,'opening');
  s=advance(s,{z:1},9); // frozen tab never opens door or advances the character in a jump
  assert(s.panel<=.08);
  s=step(s,0,1,26);
  assert(s.z<LAYOUT.gate);
  s=step(s,0,1,34);
  assert(s.passed);
});
test('open door still requires the real aperture and later requires the actual lobby desk',()=>{
  let s=use(step(createJourney(),0,1,280));
  s=step(s,-1,0,50);
  s=step(s,0,1,90);
  assert.equal(s.door,'open');
  assert(s.z<LAYOUT.gate);
  s=step(s,1,0,50);
  s=step(s,0,1,36);
  assert(s.passed);
  assert.equal(interaction(s).enabled,false);
  s=step(s,0,1,92);
  assert(interaction(s).enabled);
  assert(s.z < 7.20, "walk halts at the real counter");
  s=use(s);
  assert(s.complete);
  assert.strictEqual(use(s),s);
});
test('the resident may walk back out through an open gate; walls remain bounded',()=>{
  let s=createJourney();
  s=use(step(s,0,1,280));s=step(s,0,1,115);
  assert(s.passed);
  s=step(s,0,-1,170);
  assert(s.z<LAYOUT.gate);
  s=step(s,-1,-1,900);
  assert(s.x>=-LAYOUT.width/2+LAYOUT.avatar && s.z>=LAYOUT.start);
  assert(Number.isFinite(advance(s,{x:Infinity,z:NaN},.06).z));
});

for (const hz of [30,60,120]) test('supports and primary heading at '+hz+' Hz',()=>{
  const speed=3.4, dt=1/hz, tick=(s,x,z)=>advance(s,{x,z},dt);
  function toward(state,key,target,max=4*hz){
    let s=state;
    for(let i=0;i<max;i++){
      const delta=target-s[key];
      if(Math.abs(delta)<1e-6) break;
      const dir=Math.sign(delta)*Math.min(1,Math.abs(delta)/(speed*dt));
      s=tick(s,key==='x'?dir:0,key==='z'?dir:0);
    }
    return s;
  }
  const atReader=toward(createJourney(),'z',LAYOUT.gate);
  let primary=use(atReader);
  primary=toward(primary,'z',8.25,8*hz);
  assert(primary.passed && interaction(primary).enabled);
  assert(use(primary).complete);
  assert.equal(primary.x,atReader.x,'normal heading must not be bent around columns');

  let s=toward(use(atReader),'z',1.50,3*hz);
  assert(s.passed);
  for (const post of FIXTURES.supports) {
    s=toward(s,'z',post.z-1.0);
    // The projection of the leaning pillar reaches into the inner aisle
    // even where the larger plinth does not. Check that flank independently.
    const flank=post.x-.56;
    assert(flank<post.pedestal.x-post.pedestal.w*.5-LAYOUT.avatar);
    s=toward(s,'x',flank);
    s=toward(s,'z',post.z+.25);
    assert(s.z<=post.z-post.d/2-LAYOUT.avatar,'leaning face blocks its aisle-side footprint');
    s=toward(s,'z',post.z-1.0);
    s=toward(s,'x',post.x);
    assert(Math.abs(s.x-post.x)<.02,'walk up in line with the post');
    // Before the fix a player could walk through the centre and further.
    s=toward(s,'z',post.z+.25);
    assert(s.z<=post.z-post.d/2-LAYOUT.avatar,'visible post and cushion stop passage');
    const prePedestal=toward(s,'x',post.pedestal.x);
    const hitsPedestal=toward(prePedestal,'z',post.z+.22);
    assert(hitsPedestal.z<=post.z-post.pedestal.d/2-LAYOUT.avatar+.035,
      'larger visible pedestal does not permit a clip');
    s=toward(hitsPedestal,'x',0);
    s=toward(s,'z',post.z+.90);
    assert(s.z>=post.z+.88,'clear aisle admits detour without sticking');
    assert(Math.abs(s.x)<1e-6);
  }
  s=toward(s,'z',LAYOUT.start,9*hz);
  assert.equal(s.z,LAYOUT.start);
});
