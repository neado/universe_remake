import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera,Vector3 } from 'three';
import { createJourney,advance,use,interaction } from './journey.mjs';
import { cameraClearance,createDirectionInput,dragView,LEVEL_VIEW,MAX_PITCH,worldMove,viewFacing,updateLook } from './controls.mjs';
const close=(a,b)=>assert(Math.abs(a-b)<1e-10,`expected ${a} ≈ ${b}`);
test('A/D are actually left/right in a three-dimensional camera at five yaws and pitches',()=>{
  for(const yaw of [0,Math.PI*.42,-Math.PI*.63,Math.PI,-Math.PI*.31]){
    for(const pitch of [.014,.52,-.60]){
      const d=viewFacing({yaw,pitch}),cam=new PerspectiveCamera(57,1.48,.07,420);
      cam.position.set(0,1.6,0);cam.lookAt(d.x*7,1.6+d.y*7,d.z*7);
      cam.updateMatrixWorld();
      const ahead=new Vector3(d.x*8,1.6+d.y*8,d.z*8);
      for(const side of [-1,1]){
        const move=worldMove(yaw,side,0);
        const point=ahead.clone().add(new Vector3(move.x,0,move.z)).project(cam);
        assert(side*point.x>.06);
        close(point.y,0);
      }
      const f=worldMove(yaw,0,1);
      close(f.x,Math.sin(yaw));close(f.z,Math.cos(yaw));
    }
  }
});
test('mouse/touch drag and keyboard look make a full finite turn with bounded pitch',()=>{
 let turned=dragView(LEVEL_VIEW,262,1000);
 close(turned.yaw,-1.572);close(turned.pitch,-MAX_PITCH);
 turned=dragView(turned,-262,-1000);
 close(turned.yaw,0);close(turned.pitch,MAX_PITCH);
 close(updateLook(turned,Math.PI*24,0).yaw,0);
});
test('keys and pad share semantics and physical releases do not cancel other held sources',()=>{
 const input=createDirectionInput();
 assert(input.keyboard('KeyD',true));
 assert(input.keyboard('ArrowRight',true));
 input.touchStart(2,'d');
 assert.deepEqual(input.read(.014),{side:1,forward:0});
 assert.equal(input.touchEnd(2,true),null);
 input.keyboard('KeyD',false);
 assert.deepEqual(input.read(.014),{side:1,forward:0});
 input.keyboard('ArrowRight',false);
 assert.deepEqual(input.read(.014),{side:0,forward:0});
 input.touchStart(5,'a');
 assert.equal(input.touchEnd(5,true),'a'); // a sub-frame quick tap
 assert.equal(input.touchEnd(5,true),null); // never a second step
 input.touchStart(6,'s');assert.equal(input.touchEnd(6,false),null);
 assert(!input.keyboard('KeyE',true));
 input.keyboard('ArrowUp',true);input.reset();
 assert.deepEqual(input.read(.05),{side:0,forward:0});
});
test('back camera shortens or switches to the eye at near geometry',()=>{
 assert.equal(cameraClearance(3.3,[]),3.3);
 close(cameraClearance(3.3,[2.8,1.51,3.1]),1.32);
 assert.equal(cameraClearance(3.3,[.24,1.5]),0);
 assert.equal(cameraClearance(3.3,[Infinity,-1,4]),3.3);
});
test('camera-relative center, including walking backwards with a turned view, still respects the real gate',()=>{
 for(const hz of [30,60,120]){
  const walk=(s,yaw,side,front,seconds)=>{
   const i=worldMove(yaw,side,front);
   for(let n=0;n<Math.round(seconds*hz);n++) s=advance(s,i,1/hz);
   return s;
  };
  let s=createJourney();
  s=walk(s,0,0,1,4);
  assert(!s.passed&&interaction(s).enabled);
  s=use(s);
  s=walk(s,Math.PI,0,-1,4.8);
  assert(s.passed&&interaction(s).enabled);s=use(s);
  assert(s.complete);
  s=walk(s,Math.PI,0,1,5);
  assert(s.z<0);
 }
});
