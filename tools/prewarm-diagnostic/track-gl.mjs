// Opt-in diagnostics for the isolated route; never bundled into the game app.
// Time already occurring synchronous WebGL API calls. Do not add status
// queries or force readbacks just to obtain these measurements.
export function recordGL(gl,time) {

 let span=null, hot=null;
 let label=()=>'';
 const sources={
  compile:['shaderSource','compileShader','linkProgram'],
  query:['getProgramParameter','getProgramInfoLog','getShaderInfoLog','getActiveAttrib','getActiveUniform',
    'getUniformLocation','getAttribLocation','getActiveUniforms','getActiveUniformBlockName','getActiveUniformBlockParameter'],
  buffers:['bufferData','bufferSubData','copyBufferSubData'],
  images:['texImage2D','texSubImage2D','texImage3D','texSubImage3D','texStorage2D','texStorage3D',
    'compressedTexImage2D','compressedTexSubImage2D','compressedTexImage3D','compressedTexSubImage3D','generateMipmap'],
  framebuffer:['renderbufferStorage','renderbufferStorageMultisample','checkFramebufferStatus','blitFramebuffer',
    'framebufferTexture2D','framebufferRenderbuffer'],
  draw:['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced','useProgram'],
  fence:['finish','clientWaitSync','readPixels','flush'],
 };
 const round=v=>+v.toFixed(3);
 const fns=Object.values(sources).flat();
 const changes=[];
 const namedEnums=new Map([[gl.LINK_STATUS,'LINK_STATUS'],[gl.ACTIVE_ATTRIBUTES,'ACTIVE_ATTRIBUTES'],
   [gl.ACTIVE_UNIFORMS,'ACTIVE_UNIFORMS'],[0x91b1,'COMPLETION_STATUS_KHR']]);
 for(const name of fns) {
   const real=gl[name];
   if(typeof real!=='function')continue;
   const wrap=function(...args){
     const begin=time();
     try{return real.apply(gl,args);}
     finally{
       if(span){
         const enumKey=(name==='getProgramParameter'&&namedEnums.get(args[1]));
         const key=enumKey?name+'/'+enumKey:name;
         const dst=span[key]??=({calls:0,ms:0,max:0});
         const dt=time()-begin;dst.calls++;dst.ms+=dt;if(dt>dst.max)dst.max=dt;
         if(dt>15 && hot.length<42)hot.push([key,round(dt),label()]);
       }
     }
   };
   gl[name]=wrap;
   if(gl[name]===wrap)changes.push(name);
 }
 return {
   apiCount:changes.length, setLabel(fn){label=fn;},
   start(){span={};hot=[];},
   stop(){
     const a=span;span=null;
     if(!a)return {};
     const groups={};
     for(const [group,methods] of Object.entries(sources)){
       const hits=Object.entries(a).filter(([k])=>methods.includes(k.split('/')[0]));
       groups[group]={
         calls:hits.reduce((x,[,s])=>x+s.calls,0),
         ms:round(hits.reduce((x,[,s])=>x+s.ms,0)),
         slow:hits.filter(([,s])=>s.ms>=1).map(([k,s])=>[k,s.calls,round(s.ms),round(s.max)]).sort((x,y)=>y[2]-x[2]),
       };
     }
     groups.hot=hot;
     return groups;
   },
 };
}
