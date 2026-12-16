import assert from 'node:assert/strict';
import {mirrorGeometry,specularLobe} from '../../../src/celestial-observers/sanctum-mirror/index.js';
const at=(d,r)=>specularLobe(Math.cos(d*Math.PI/180),r);
const a=mirrorGeometry(60,90);assert(Math.abs(a.hy-.5)<1e-12&&Math.abs(a.hx)<1e-12);
assert(at(0,0)>at(0,.7));assert(at(14,.7)>at(14,0));assert(at(20,.7)<at(0,.7));
console.log('Mirror bisector, movable center, peak drops and wings broaden');
