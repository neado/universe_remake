import * as T from 'three';
import {terrain,epochs,clamp} from './windfield.mjs';
const mounted=new WeakSet();
const NX=608, NY=304, stride=NX+1;
const vert=`
attribute vec3 fromPos;attribute vec3 fromNormal;
attribute vec4 geology;attribute vec2 deposits;attribute vec2 shadePair;
uniform float blend;uniform float epoch;
varying vec3 ray,nrm;varying vec4 land;varying vec3 mantle;
void main(){
 vec3 pose=mix(fromPos,position,blend);
 ray=normalize(pose);nrm=mat3(modelMatrix)*normalize(mix(fromNormal,normal,blend));
 land=geology;mantle=vec3(deposits.x,mix(1.-epoch,epoch,blend),mix(shadePair.y,shadePair.x,blend));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pose,1.);
}`;
const frag=`uniform vec3 sun;
varying vec3 ray,nrm;varying vec4 land;varying vec3 mantle;
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 e=vec3(1,0,0);
return mix(mix(mix(hash3(i),hash3(i+e.xyy),f.x),mix(hash3(i+e.yxy),hash3(i+e.xxy),f.x),f.y),
mix(mix(hash3(i+e.yyx),hash3(i+e.yxx),f.x),mix(hash3(i+e.yxy+e.yyx),hash3(i+vec3(1.)),f.x),f.y),f.z);}
void main(){
 vec3 p=normalize(ray);float bed=land.x,ridge=land.y,basin=land.z;
 float coarse=noise3(p*9.),joints=noise3(p*32.),grain=noise3(p*173.);
 float tilted=dot(p,vec3(.016,.029,-.014));
 float cut=(bed+tilted+.007*(coarse-.5)+.0025*(joints-.5))*59.;
 float thick=fract(cut);float aa=clamp(fwidth(cut)*1.35,.018,.21);
 float bedding=(smoothstep(.14-aa,.14+aa,thick)-smoothstep(.49-aa,.49+aa,thick));
 float seam=(smoothstep(.66-aa,.66+aa,thick)-smoothstep(.72-aa,.72+aa,thick));
 float facies=smoothstep(.43,.66,.64*coarse+.36*noise3(p*18.+4.));
 float exposed=clamp(.045+.87*ridge+.75*land.w*facies+.10*basin,0.,1.);
 float gap=smoothstep(.34,.64,joints+.24*sin(dot(p,vec3(31.,-23.,11.))+2.2*coarse));
 vec3 silt=mix(vec3(.30,.127,.067),vec3(.55,.267,.132),coarse*.77+.10*grain);
 vec3 stone=mix(silt,vec3(.69,.46,.293),bedding*exposed*(.13+.87*gap));
 float oxide=smoothstep(.52,.75,coarse*.55+.45*noise3(25.*p+2.))*smoothstep(.03,.32,ridge+.40*land.w);
 stone=mix(stone,vec3(.235,.101,.077),oxide*.68);
 stone=mix(stone,vec3(.105,.063,.058),seam*exposed*gap*.79);
 stone=mix(stone,vec3(.35,.204,.155),basin*(1.-ridge)*.40);
 float dep=clamp(mantle.x*mix(1.,.08,mantle.y),0.,1.);
 float sand=smoothstep(.07,.70,dep+.055*(grain-.5));
 float phase=dot(p,vec3(253.,102.,132.))+6.*noise3(p*11.);
 float ripple=.5+.5*cos(phase);
 ripple=mix(ripple,.5,smoothstep(.4,2.8,fwidth(phase)));
 vec3 grit=mix(vec3(.29,.174,.12),vec3(.76,.466,.235),.35+.26*ripple+.25*coarse+.14*grain);
 vec3 albedo=mix(stone,grit,sand)*(.85+.21*grain+.095*joints);
 vec3 n=normalize(nrm),l=normalize(sun);
 float ndl=dot(n,l),occ=clamp(mantle.z,0.,1.);
 float direct=max(ndl,0.)*(1.-.86*occ);
 vec3 indirect=mix(vec3(.18,.135,.15),vec3(.101,.085,.11),occ);
 gl_FragColor=vec4(albedo*(indirect+vec3(1.17,1.02,.91)*direct),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function fieldGrid() {
 const unit=new T.SphereGeometry(1,NX,NY),p=unit.attributes.position,dir=new T.Vector3();
 const hs=epochs.map(()=>new Float32Array(p.count));
 const land=new Float32Array(p.count*4),dep=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){
   dir.fromBufferAttribute(p,i).normalize();const f=terrain(dir.x,dir.y,dir.z);
   land.set([f.bed,f.spindle,f.basin,f.rim],i*4);dep.set([f.loose/.055,f.dune],i*2);
   epochs.forEach((e,j)=>{hs[j][i]=f.bed+f.loose*e.fraction;});
 }
 // Antialias elevation and facies in object space, not the finished image.
 // A two-pass compact binomial reconstruction preserves the province footprint
 // and removes single-triangle teeth where many steep crests graze a silhouette.
 function filter(a,channels){
   const tmp=new Float32Array(a.length);
   for(let pass=0;pass<2;pass++){
     for(let yy=0;yy<=NY;yy++)for(let xx=0;xx<=NX;xx++){
       const x=xx%NX, k=(yy*stride+xx)*channels;const l=(yy*stride+(x+NX-1)%NX)*channels,r=(yy*stride+(x+1)%NX)*channels;
       for(let c=0;c<channels;c++)tmp[k+c]=.5*a[k+c]+.25*(a[l+c]+a[r+c]);
     }
     for(let yy=0;yy<=NY;yy++)for(let x=0;x<=NX;x++){
       const k=(yy*stride+x)*channels,up=(Math.max(0,yy-1)*stride+x)*channels,dn=(Math.min(NY,yy+1)*stride+x)*channels;
       for(let c=0;c<channels;c++)a[k+c]=.5*tmp[k+c]+.25*(tmp[up+c]+tmp[dn+c]);
     }
   }
 }
 filter(land,4);filter(dep,2);
 for(let i=0;i<p.count;i++)epochs.forEach((e,j)=>{hs[j][i]=land[i*4]+dep[i*2]*.055*e.fraction;});
 return {unit,land,dep,hs};
}
function at(h,x,y,z) {
 let a=Math.atan2(z,-x)/(2*Math.PI);a=(a-Math.floor(a))*NX;
 const b=Math.acos(Math.min(1,Math.max(-1,y)))*NY/Math.PI,i=Math.floor(a),j=Math.min(NY-1,Math.floor(b)),q=b-j,t=a-i,k=j*stride+i;
 return (h[k]*(1-t)+h[k+1]*t)*(1-q)+(h[k+stride]*(1-t)+h[k+stride+1]*t)*q;
}
// March along a ray aimed at the actual host star, against the same displaced
// surface drawn on screen. The angular size of a penumbra is illustrative.
function horizons(s,dir,positions,data) {
 for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),r=1+s[i],mu=x*dir.x+y*dir.y+z*dir.z;
   if(mu<-.24){data[i]=1;continue;} if(mu>.94){data[i]=0;continue;}
   let obstruction=-10;
   for (const t of [.016,.029,.046,.069,.097,.134,.181,.244,.321]){
     const xx=x*r+dir.x*t,yy=y*r+dir.y*t,zz=z*r+dir.z*t,rr=Math.sqrt(xx*xx+yy*yy+zz*zz);
     obstruction=Math.max(obstruction,(1+at(s,xx/rr,yy/rr,zz/rr)-rr)/t);
   }
   const u=clamp((obstruction-.004)/.105);data[i]=u*u*(3-2*u);
 }
}
function surfaces(radius,grid) {
 const {unit,hs,land,dep}=grid;
 const geometries=hs.map((h,j)=>{
   const g=unit.clone(),p=g.attributes.position;let sum=0,wSum=0,sh=0,min=Infinity,max=-Infinity,crest=0;
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=i%stride===NX?0:Math.sqrt(Math.max(0,1-y*y)),mantle=dep[2*i]*.055*epochs[j].fraction;
     const r=radius*(1+h[i]);p.setXYZ(i,x*r,y*r,z*r);min=Math.min(min,h[i]);max=Math.max(max,h[i]);sum+=w*mantle; wSum+=w;
     if(mantle>.008)sh+=w; if(land[4*i+1]>.55)crest+=w;
   }
   g.setAttribute('geology',new T.BufferAttribute(land,4));g.setAttribute('deposits',new T.BufferAttribute(dep,2));
   g.setAttribute('shadePair',new T.BufferAttribute(new Float32Array(p.count*2),2));
   g.computeVertexNormals();g.computeBoundingSphere();g.userData={};g.userData.stats={meanMantlePctR:+(100*sum/wSum).toFixed(5),deepDepositAreaPct:+(100*sh/wSum).toFixed(3),minReliefPctR:+(100*min).toFixed(4),maxReliefPctR:+(100*max).toFixed(4),crestAreaPct:+(100*crest/wSum).toFixed(3),vertices:p.count}; return g;
 });
 geometries.forEach((g,j)=>{g.setAttribute('fromPos',geometries[1-j].attributes.position);g.setAttribute('fromNormal',geometries[1-j].attributes.normal);});return geometries;
}
export function createNativeEffect({body,id,radius,systemId,route}={}) {
 const mesh=body?.userData?.planetBody;
 if(id!=='ori-desert'||systemId!=='ancient-gate'||route!=='deep-approach:ori-desert'||!body?.isObject3D||!mesh?.isMesh||!body.getObjectById(mesh.id)||!body.userData.sunDir?.isVector3||!body.userData.sunDir.lengthSq()||!(Number.isFinite(radius)&&radius>0)||mounted.has(body))return null;
 const oldGeometry=mesh.geometry,oldMaterial=mesh.material,oldRender=mesh.onBeforeRender;
 const grid=fieldGrid(),gs=surfaces(radius,grid),n=grid.unit.attributes.position.count,ss=[new Float32Array(n),new Float32Array(n)];
 const uniforms={sun:{value:body.userData.sunDir.clone().normalize()},epoch:{value:0},blend:{value:1}};
 const mat=new T.ShaderMaterial({name:'Ori desert · breached basin and yardang fleet',uniforms,vertexShader:vert,fragmentShader:frag});
 const q=new T.Quaternion(),last=new T.Vector3(20,20,20),local=new T.Vector3();
 function update(){
   if(closed)return;uniforms.sun.value.copy(body.userData.sunDir).normalize();
   local.copy(uniforms.sun.value).applyQuaternion(mesh.getWorldQuaternion(q).invert());
   if(local.distanceToSquared(last)<.003)return;last.copy(local);
   gs.forEach((g,j)=>horizons(grid.hs[j],local,grid.unit.attributes.position,ss[j]));
   gs.forEach((g,j)=>{const a=g.attributes.shadePair;let dark=0,wt=0;
     for(let i=0;i<n;i++){a.setXY(i,ss[j][i],ss[1-j][i]);const x=grid.unit.attributes.position.getX(i),y=grid.unit.attributes.position.getY(i),z=grid.unit.attributes.position.getZ(i),w=i%stride===NX?0:Math.sqrt(Math.max(0,1-y*y));if(x*local.x+y*local.y+z*local.z>.065){wt+=w;dark+=w*ss[j][i];}}
     g.userData.stats.sunlitCastShadowPct=+(100*dark/Math.max(wt,1e-10)).toFixed(4);a.needsUpdate=true;});
 }
 let mode=0,closed=false,started=-Infinity;mounted.add(body);
 function getReadout(){if(closed)return null;const stats=gs[mode].userData.stats;return {mode,...stats,label:'古沙遗迹 · 破环盆地 / '+epochs[mode].name+' · 深积沙区 '+stats.deepDepositAreaPct.toFixed(1)+'%（虚构模型）'};}
 function setMode(i){if(closed||!Number.isInteger(i)||!epochs[i])return null;
   if(mode!==i){const moment=performance.now(),t=clamp((moment-started)/750);started=moment-(1-t)*750;mode=i;}
   mesh.geometry=gs[i];mesh.material=mat;uniforms.epoch.value=i;return getReadout();}
 mesh.onBeforeRender=function(...args){oldRender?.apply(this,args);const t=clamp((performance.now()-started)/750);uniforms.blend.value=t*t*(3-2*t);};
 function dispose(){if(closed)return;closed=true;if(gs.includes(mesh.geometry))mesh.geometry=oldGeometry;
  if(mesh.material===mat)mesh.material=oldMaterial;mesh.onBeforeRender=oldRender;gs.forEach(g=>g.dispose());grid.unit.dispose();mat.dispose();mounted.delete(body);}
 // Closing comparison returns the *existing* terrain to accumulation immediately.
 function resetDefault(){if(closed)return null;setMode(0);started=-Infinity;uniforms.blend.value=1;return getReadout();}
 update();resetDefault();return {getReadout,setMode,resetDefault,toggle:()=>setMode(1-mode),update,dispose};
}
