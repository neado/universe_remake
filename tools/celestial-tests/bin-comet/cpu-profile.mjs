// CPU-only diagnostic, never used for visual acceptance. Pass matched R1 module.
import * as T from 'three';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {performance} from 'node:perf_hooks';
const old=(await import(pathToFileURL(resolve(process.argv[2])).href)).createNativeEffect;
const fresh=(await import('../../../src/celestial-observers/bin-comet/native.mjs')).createNativeEffect;
const times={R1:[],R2:[]};for(let cycle=0;cycle<8;cycle++){for(const [k,fn] of(cycle%2?[['R2',fresh],['R1',old]]:[['R1',old],['R2',fresh]])){
 const body=new T.Group();body.position.set(1120,280,-1980);const core=new T.Mesh(new T.IcosahedronGeometry(1,0)),coma=new T.Mesh(new T.PlaneGeometry()),tail=new T.Mesh(new T.CylinderGeometry());body.add(core,coma,tail);
 let t=performance.now();const e=fn({body,radius:5.5,id:'bin-comet',systemId:'cygnus-binary',route:'deep-approach:bin-comet'});const mountMs=performance.now()-t;
 t=performance.now();for(let i=0;i<500;i++)e.toggle();const toggleMs=(performance.now()-t)/500;
 times[k].push({cycle,mountMs,toggleMs});e.dispose();for(const o of [core,coma,tail]){o.geometry.dispose();o.material.dispose();}
}}console.log(JSON.stringify({environment:'Node Three.js, no GPU, same-process alternating order, no explicit GC. First R2 mount builds shared grain buffer. Timing does not measure native rendering.',times},null,2));
