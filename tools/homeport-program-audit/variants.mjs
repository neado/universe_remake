// Isolated WebGL program audit. Tracks exact source equality before reporting
// any possible duplication. Never installs or changes production cache keys.
export function trackVariants(gl,renderer){
 const shader=new WeakMap(), programs=new Map();
 const raw=new Map(), normalized=new Map();
 let stage='prepare', label='outside draw';
 const take=(map,key)=>{if(!map.has(key))map.set(key,map.size+1);return map.get(key);};
 function prefixless(source) {
   // Strip Three's debug-only name macro only if no other source token names it.
   const macro=/^#define SHADER_NAME(?:[ \t]+[^\n]*)?\n/m;
   const m=macro.exec(source);
   if(!m)return source;
   const without=source.slice(0,m.index)+source.slice(m.index+m[0].length);
   return /\bSHADER_NAME\b/.test(without)?source:without;
 }
 function wrap(key,observer) {
   const orig=gl[key];
   gl[key]=function(...args){observer(...args);return orig.apply(gl,args);};
 }
 function entry(p){
   if(!programs.has(p))programs.set(p,{id:programs.size+1,attached:[],first:null,firstStage:null,linkStage:null,uses:0});
   return programs.get(p);
 }
 wrap('shaderSource',(id,source)=>{
   const canonical=prefixless(source);
   const onlyDefines=canonical.split('\n').filter(l=>/^#define\s+\w+/.test(l)).slice(0,24);
   shader.set(id,{raw:take(raw,source),normalized:take(normalized,canonical),bytes:source.length,defines:onlyDefines});
 });
 wrap('attachShader',(program,s)=>{const t=shader.get(s);if(t)entry(program).attached.push(t);});
 wrap('linkProgram',program=>{entry(program).linkStage=stage;});
 const firstUse=(program)=>{
   const p=entry(program);
   if(!p.firstStage){p.firstStage=stage;p.first=label;}
 };
 wrap('getProgramInfoLog',firstUse);
 wrap('useProgram',program=>{if(program){firstUse(program);entry(program).uses++;}});
 const draw=renderer.renderBufferDirect;
 renderer.renderBufferDirect=function(camera,target,geometry,material,object,group){
   const saved=label;
   label=[object.name||object.parent?.name||object.type,material.name||material.type,geometry.type].join(' · ');
   try{return draw.call(renderer,camera,target,geometry,material,object,group);}
   finally{label=saved;}
 };
 return {
   phase:v=>{stage=v;},
   report(){
     const cache=new Map(renderer.info.programs.map(p=>[p.program,{key:p.cacheKey,name:p.name,usedTimes:p.usedTimes}]));
     const arr=[], observed=new Map();
     for(const [program,p] of programs) {
       const q=cache.get(program), norm=p.attached.map(s=>s.normalized).join('/');
       const record={...p,exact:p.attached.map(s=>s.raw).join('/'),norm,key:q?.key,name:q?.name,usedTimes:q?.usedTimes};
       arr.push(record);
       if(p.attached.length===2 && p.firstStage){
         const seen=observed.get(norm)??[];
         seen.push(record);
         observed.set(norm,seen);
       }
     }
     return {total:arr.length,used:arr.filter(p=>p.firstStage).length,
       stages:[...new Set(arr.map(p=>p.firstStage))].filter(Boolean).map(s=>{
         const matched=arr.filter(p=>p.firstStage===s);
         return {stage:s,firstUses:matched.length,alreadyLinked:matched.filter(p=>p.linkStage!==s).length};
       }),
       duplicates:[...observed.values()].filter(group=>group.length>1).map(group=>group.map(({id,name,first,firstStage,exact,key,uses})=>({id,name,first,firstStage,exact,key,uses}))),
       variants:arr.map(({attached,...p})=>({...p,sourceBytes:attached.map(x=>x.bytes),defines:attached.map(x=>x.defines.slice(0,10))})),
     };
   },
 };
}
