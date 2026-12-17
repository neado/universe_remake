// Isolated GLES3 adapter, actual production vertex and surface functions.
import {readFileSync, mkdirSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { DG_VIEWS, DG_MODES, DG_GRID, createAureliaDGlobe } from '../../../src/celestial-observers/dgarden-i/observer.mjs';

class Stub {
  constructor(value){this.value=value;}
  normalize(){return this;}
  computeBoundingSphere(){this.boundingSphere={radius:1};}
  addEventListener(){}
}
class Mesh {constructor(geometry,material){ Object.assign(this,{geometry,material,userData:{}}); }}
const mock={Vector3:Stub,Sphere:Stub,SphereGeometry:Stub,ShaderMaterial:Stub,Mesh,DataTexture:Stub};
const start=performance.now();
const shader=createAureliaDGlobe(mock,1).material.value;
const baked=performance.now();
const warm=[];
for(let i=0;i<10;i++){
  const then=performance.now();
  createAureliaDGlobe(mock,1);
  warm.push(performance.now()-then);
}
const adapter = {
  vert:'#version 300 es\nprecision highp float; in vec3 normal,position; uniform mat4 modelMatrix,projectionMatrix,viewMatrix;\n'
    + shader.vertexShader.replaceAll('varying','out'),
  frag:'#version 300 es\nprecision highp float; uniform vec3 cameraPosition; out vec4 outColor;\n'
    + shader.fragmentShader.replaceAll('varying','in').replace('gl_FragColor','outColor')
      .replace('#include <tonemapping_fragment>','')
      .replace('#include <colorspace_fragment>', 'outColor.rgb=pow(clamp(outColor.rgb,0.,1.),vec3(1./2.2));'),
};
const py=readFileSync(new URL('./capture.py',import.meta.url),'utf8');
const out=process.argv[2];
if(!out)throw Error('Specify capture directory');
mkdirSync(out,{recursive:true});
const scratch=mkdtempSync(join(tmpdir(),'aurelia-d-gles-'));
try{
  const terrain=join(scratch,'terrain.rgba');
  const atlas=Buffer.concat(shader.uniforms.uTerrain.value.mipmaps.map(m=>Buffer.from(m.data.buffer)));
  const proof = {
    atlasSHA256:createHash('sha256').update(atlas).digest('hex'),
    atlasBytes:atlas.length, firstBakeMs: +(baked-start).toFixed(2),
    warmStubMs:+warm.sort((a,b)=>a-b)[5].toFixed(3),
    grid:DG_GRID,frames:[],
  };
  writeFileSync(terrain,atlas);
  for(const view of DG_VIEWS){
    if(process.argv[3]&&!view.id.startsWith(process.argv[3]))continue;
    const profile=process.env.DG_PROFILE==='1';
    const size=profile?[1280,720]:process.env.DG_SMALL?[384,240]:[1280,800];
    const request={...view,mode:DG_MODES.indexOf(view.mode),size,profile,adapter,terrain,
      grid:DG_GRID,output:join(out,view.id+'.jpg')};
    const result=spawnSync('python3',['-c',py],{input:JSON.stringify(request),encoding:'utf8',maxBuffer:2e6});
    if(result.status!==0)throw Error(result.stderr || result.error || 'Capture failed');
    proof.frames.push({...view,...JSON.parse(result.stdout)});
  }
  if(!proof.frames.length) throw Error('No matching view');
  console.log(JSON.stringify(proof,null,2));
}finally{rmSync(scratch,{recursive:true,force:true});}
