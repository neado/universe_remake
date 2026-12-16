import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import {
  ACEN_II_COMPONENT_VIEWS, ACEN_II_MODES, ACEN_II_SURFACE_GLSL, createTolimanIIGlobe,
} from '../../../src/celestial-observers/acen-ii/observer.mjs';

const vertex=`#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
             gl_Position=vec4(p*2.-1.,0.,1.); }`;
const fragment=`#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 cam,aim,light;
uniform int mode;
out vec4 rgba;
${ACEN_II_SURFACE_GLSL}
float stars(vec2 x) {
  vec2 cell=floor(x/5.);
  float z=fract(sin(dot(cell,vec2(153.1,79.3)))*29324.13);
  vec2 pos=vec2(z,fract(z*61.32))*3.+1.;
  return smoothstep(.92,.997,z)*exp(-dot(pos-mod(x,5.),pos-mod(x,5.))*2.8);
}
void main() {
  vec2 uv=(gl_FragCoord.xy-size*.5)/size.y;
  vec3 f=normalize(aim-cam), a=normalize(cross(f,vec3(0.,1.,0.))), b=cross(a,f);
  vec3 ray=normalize(f+(a*uv.x+b*uv.y)*.91);
  float q=dot(cam,ray), d=q*q-dot(cam,cam)+1.;
  vec3 color=vec3(.0026,.0048,.0082)+vec3(.57,.72,.92)*stars(gl_FragCoord.xy)*.55;
  if(d>0.&&q<0.) {
    float t=-q-sqrt(d);
    vec3 n=normalize(cam+t*ray);
    vec3 tx=normalize(cross(abs(n.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.),n)), ty=cross(n,tx);
    float foot=clamp(t*.91/(size.y*max(.2,dot(n,-ray))),.0018,.032);
    vec3 m=shadeTolimanII(n,light,-ray,tx,ty,foot,mode);
    color=mix(color,m,smoothstep(0.,max(.0006,foot*1.2),d));
  }
  rgba=vec4(pow(clamp(color,0.,1.),vec3(1./2.2)),1.);
}`;

// Check that the production ShaderMaterial compiles and links as GLES3.
// These declarations stand in only for Three's injected built-ins/chunks.
class Stub {constructor(value){this.value=value;} normalize(){return this;}}
class Mesh {constructor(geometry,material){Object.assign(this,{geometry,material,userData:{}});}}
const shader=createTolimanIIGlobe({Vector3:Stub,SphereGeometry:Stub,ShaderMaterial:Stub,Mesh},1).material.value;
const adapter = {
  vert:'#version 300 es\nprecision highp float; in vec3 normal,position; uniform mat4 modelMatrix,projectionMatrix,viewMatrix;\n'
    + shader.vertexShader.replaceAll('varying','out'),
  frag:'#version 300 es\nprecision highp float; uniform vec3 cameraPosition; out vec4 outColor;\n'
    + shader.fragmentShader.replaceAll('varying','in').replace('gl_FragColor','outColor').replace(/#include <.+>/g,''),
};
const py=readFileSync(new URL('./capture.py',import.meta.url),'utf8');
const out=process.argv[2];
if (out) mkdirSync(out,{recursive:true});
const manifest = [];
for (const view of ACEN_II_COMPONENT_VIEWS) {
  if (process.argv[3] && view.id!==process.argv[3]) continue;
  const profile=process.env.ACEN_PROFILE==='1';
  const request={...view,mode:ACEN_II_MODES.indexOf(view.mode),size:profile?[1280,720]:[384,240],profile,vertex,fragment,adapter};
  const result=spawnSync('python3',['-c',py],{input:JSON.stringify(request),encoding:'utf8',maxBuffer:2e6});
  if (!result.stdout || result.status!==0) throw Error(result.stderr || result.error || 'Capture failed');
  const {png,...proof}=JSON.parse(result.stdout);
  if (proof.sample_unique_rgb<100) throw Error('Low color diversity: '+view.id);
  if (out) writeFileSync(join(out,view.id+'.png'),Buffer.from(png,'base64'));
  manifest.push({id:view.id,mode:view.mode,position:view.position,aim:view.aim,light:view.light,...proof,...(!out?{png}:{})});
}
if (!manifest.length) throw Error('No component view matched');
console.log(JSON.stringify(manifest));
