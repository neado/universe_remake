import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';
import { samplePose } from '../src/scene/aurora-preview.js';
import { cycleLength } from '../src/aurora-motion.js';

const summarize = name => {
  const hero = createAuroraTraveller();
  const find = n => { const a=[]; hero.traverse(o=>{if(o.name===n)a.push(o)}); return a; };
  const ankles=find('Ankle'), knees=find('Knee'), wrists=find('Wrist');
  const shoulders=find('Shoulder'), elbows=find('Elbow');
  const torso=find('Gimbaled torso')[0];
  const point=o=>o.getWorldPosition(new THREE.Vector3());
  const clip={name,elapsed:0};
  let stance=0, slip=0, peakKneeY=0, peakAnkleY=0, opposing=0, shoulderArc=0;
  let shoulderAbs=0, elbowMean=0, torsoLean=0, kneeMean=0;
  // Sample the moving part of each clip. The idle tail would bias speed comparisons.
  const previous=[null,null], speed=name==='run'?10.6:6.4;
  const frames=Math.ceil(120 * (name==='run'?4:3) * cycleLength(name==='run'?1:0) / speed);
  for(let i=0;i<frames;i++){
    clip.elapsed=i/120;
    const p=samplePose(clip,0);
    assert.equal(p.gait,1);
    hero.position.set(0,p.lift||0,-speed * i/120);
    hero.userData.animate({...p,dt:1/120,time:i/120,motionKey:name});
    hero.updateMatrixWorld();
    const foot=ankles.map(point), hand=wrists.map(point), knee=knees.map(point);
    peakKneeY=Math.max(peakKneeY,...knee.map(v=>v.y));
    peakAnkleY=Math.max(peakAnkleY,...foot.map(v=>v.y));
    if((knee[0].z-knee[1].z)*(hand[0].z-hand[1].z)<0)opposing++;
    shoulderArc=Math.max(shoulderArc,Math.abs(hand[0].z-hand[1].z));
    for(let j=0;j<2;j++){
      if(Math.abs(foot[j].y-.08)<.00001){
        stance++;
        if(previous[j]!==null)slip=Math.max(slip,Math.abs(previous[j]-foot[j].z));
        previous[j]=foot[j].z;
      } else previous[j]=null;
      shoulderAbs+=Math.abs(shoulders[j].rotation.x);
      elbowMean+=elbows[j].rotation.x;
      kneeMean+=Math.abs(knees[j].rotation.x);
    }
    torsoLean += Math.abs(torso?.rotation.x||0);
  }
  const divisor=frames*2;
  return {name,speed,frames,stanceSamples:stance,peakAnkleY:+peakAnkleY.toFixed(3),
    peakKneeY:+peakKneeY.toFixed(3),maxSupportSlip:+slip.toFixed(5),
    oppositionFrames:opposing,maxWristZArc:+shoulderArc.toFixed(3),meanShoulderAbs:+(shoulderAbs/divisor).toFixed(3),
    meanElbowFlex:+(elbowMean/divisor).toFixed(3),meanTorsoLean:+(torsoLean/frames).toFixed(3),meanKneeFlex:+(kneeMean/divisor).toFixed(3),
    strideLength:cycleLength(name==='run'?1:0)};
};

const jog=summarize('jog'), run=summarize('run');
const jogPose=samplePose({name:'jog',elapsed:.1},0), runPose=samplePose({name:'run',elapsed:.1},0);
assert.equal(jogPose.gait,1); assert.equal(jogPose.sprint,0);
assert.equal(runPose.gait,1); assert.equal(runPose.sprint,1);
console.log(JSON.stringify({jog,run},null,2));
assert(jog.stanceSamples>=34 && run.stanceSamples>=34);
assert(jog.peakAnkleY>.46 && run.peakAnkleY>.46);
// The strict plant/contact regression is covered by check-aurora-gait.mjs;
// the preview sampler also includes the first few steps of acceleration.
assert(jog.maxSupportSlip<.01 && run.maxSupportSlip<.01);
assert([jog,run].every(clip=>clip.oppositionFrames>=clip.frames*.75));
assert(jog.maxWristZArc>.45 && run.maxWristZArc>.45);
assert(run.meanTorsoLean>jog.meanTorsoLean+.025);
assert(run.meanShoulderAbs>jog.meanShoulderAbs+.025);
assert(run.meanElbowFlex>jog.meanElbowFlex+.025);
assert(run.peakKneeY>jog.peakKneeY+.025);
assert(run.peakAnkleY>jog.peakAnkleY+.10);
assert(run.maxWristZArc>jog.maxWristZArc+.04);
console.log('AURORA_RUN_PASS');
