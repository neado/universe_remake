import { camera, phaseGain, radians, random, seam } from './model.mjs';
import { quad, world, spray, scatter } from './shader.mjs';

export function curtain(count=110000) {
  const rand=random(343798);
  const mesh=new Float32Array(count*12);
  for(let i=0;i<count;i++){
    // Uniformly sampled in X, a continuous, folded source; no separate point
    // emitters. Grain paths diverge and decelerate. Heights are illustrative.
    const x=(rand()-.5)*.64;
    const z=seam(x);
    const y=Math.sqrt(.982**2-x*x-z*z);
    const broad=Math.exp(-((x-.014)**2)*71);
    const flow=.51+.47*broad+.13*Math.sin(81*x)+.07*Math.sin(156*x+.4)+.04*Math.sin(17*x);
    const height=(.39+.64*rand()**1.21)*flow*(1-.55*Math.abs(x/.32));
    const dust=rand();
    const fine=dust<.175;
    const flake=dust<.0018;
    const diffuse=dust>.76;
    const spread=(diffuse ? .82 : fine ? .47 : .14+.25*broad)*rand();
    const velocityX=height*(x*1.4+.12*Math.sin(37*x)+.028*Math.sin(82*x)+.024*Math.sin(163*x)+spread*(rand()-.5));
    const velocityZ=height*(z*.94-.18*Math.cos(45*x)+spread*(rand()-.5));
    const size=flake ? 4+7*rand() : fine ? 1.7+1.4*rand() : diffuse ? 29+23*rand() : 9+6*rand();
    const intensity=flake ? 1.1 : fine ? .42 : diffuse ? .011 : .029;
    const age=rand();
    mesh.set([x,y,z,age,velocityX,height,velocityZ,fine ? .25 : 2.2,size,intensity*(.3+rand())*(.62+.97*broad),rand(),.038+.07*rand()],i*12);
  }
  return mesh;
}

function program(gl, vertex, fragment) {
  const p=gl.createProgram();
  for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  return p;
}
export function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false, antialias:false});
  if(!gl)throw Error('此观察器需要 WebGL 2');
  const rock=program(gl,quad,world), plume=program(gl,spray,scatter);
  function texture(slot,n,data) {
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+slot);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    const kind=slot?gl.RED:gl.RGBA;
    gl.texImage2D(gl.TEXTURE_2D,0,slot?gl.R8:gl.RGBA8,n,n,0,kind,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    return tex;
  }
  const rand=random(85464);
  const noise=texture(1,256,Uint8Array.from({length:65536},()=>rand()*256));
  const data=curtain();
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE,gl.ONE);
  const uniform=(p,name)=>gl.getUniformLocation(p,name);
  let map=null;
  function draw(state,tick=0,fast=false) {
    if(!map)return;
    const box=canvas.getBoundingClientRect();
    if(!box.width || !box.height)return;
    const scale=Math.min(window.devicePixelRatio, (fast?860:2200)/box.width,(fast?600:1500)/box.height);
    const w=Math.round(box.width*scale), h=Math.round(box.height*scale);
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    const f=camera(state,w/h);
    function common(p){
      gl.useProgram(p);
      gl.uniform2f(uniform(p,'resolution'),w,h);
      gl.uniform2fv(uniform(p,'origin'),f.origin);
      for(const k of ['eye','right','up'])gl.uniform3fv(uniform(p,k),f[k]);
      gl.uniform1f(uniform(p,'span'),f.view);
    }
    common(rock);
    gl.uniform1i(uniform(rock,'ice'),0);
    gl.uniform1i(uniform(rock,'randomField'),1);
    gl.uniform3fv(uniform(rock,'parentDisc'),f.planet);
    const angle=radians(state.phase);
    gl.uniform3f(uniform(rock,'sun'),-.8*Math.sin(angle),.6*Math.sin(angle),Math.cos(angle));
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(state.plume){
      common(plume);
      gl.uniform1f(uniform(plume,'gain'),.16+.84*Math.sqrt(phaseGain(state.phase)/phaseGain(161)));
      gl.uniform1f(uniform(plume,'tick'),tick);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.POINTS,0,data.length/12);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }
  function dispose(){
    gl.deleteBuffer(buffer);gl.deleteTexture(noise);if(map)gl.deleteTexture(map);
    gl.deleteProgram(rock);gl.deleteProgram(plume);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return { setMap(tex) {map=texture(0,2048,tex);}, draw, dispose };
}
