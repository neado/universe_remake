import {SphereGeometry,Mesh,ShaderMaterial,Float32BufferAttribute,Vector3} from 'three';
import {ages,coolingScale,target,system,route as key} from './model.mjs';
import {relief} from './terrain.mjs';
const active=new WeakMap();
const vert=`
attribute vec4 plate;
varying vec4 field;
varying vec3 axis,worldN,eye;
uniform float ageMode;
void main(){
 field=plate;axis=normalize(position);
 vec4 wp=modelMatrix*vec4(position*(1.+plate.z+ageMode*plate.w),1.);
 worldN=wp.xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz; eye=cameraPosition-wp.xyz;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const frag=`
varying vec4 field;
varying vec3 axis,worldN,eye;
uniform float ageMode;
uniform vec3 sun;
float hash(vec3 p){ p=fract(p*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z); }
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 vec3 p=normalize(axis),L=normalize(sun);
 float local=noise3(p*29.),coarse=noise3(p*8.2),fine=noise3(p*109.);
 float pits=noise3(p*230.);
 float d=field.x+(.5-local)*.45+(.5-fine)*.17;
 float threshold=(.96*mix(1.,.21,ageMode));
 float width=clamp(fwidth(d),.025,.35);
 float lava=1.-smoothstep(threshold-width,threshold+width,d);
 float shelf=exp(-2.8*abs(d-1.45));
 vec3 N=normalize(cross(dFdx(worldN),dFdy(worldN)));
 float ridge=noise3(p*55.+vec3(0.,0.,coarse*4.))*.7+.3*fine;
 vec3 perturb=dFdx(ridge)*normalize(dFdx(worldN)+vec3(.00001))+dFdy(ridge)*normalize(dFdy(worldN)+vec3(.00001));
 N=normalize(N-2.1*perturb);
 float light=max(.0,dot(N,L)),glint=pow(max(0.,dot(N,normalize(L+normalize(eye)))),21.);
 float facies=smoothstep(.27,.75,coarse+.19*(local-.5));
 vec3 rock=mix(vec3(.052,.044,.054),vec3(.218,.136,.099),facies);
 rock=mix(rock,vec3(.037,.040,.047),(.4+.38*coarse)*field.y);
 rock*=.52+.58*ridge+.32*fine-.24*smoothstep(.66,.85,pits);
 float seams=smoothstep(.28,.62,local)*smoothstep(.31,.62,coarse);
 rock*=.15+.86*light;
 rock+=vec3(.10,.09,.084)*glint*(.25+.75*seams)+shelf*.009*vec3(1.,.39,.12);
 float depth=clamp((threshold-d)/max(.12,threshold),0.,1.);
 float braid=noise3(vec3(23.*p.z,81.*p.y,71.*p.x)+2.4*local);
 vec3 melt=mix(vec3(.55,.035,.007),vec3(2.85,.72,.064),smoothstep(.17,.9,.49*depth+.51*braid));
 float rubble=smoothstep(.58,.82,.66*local+.34*fine);
 melt=mix(melt,vec3(.22,.028,.012),.84*rubble);
 rock+=vec3(.35,.031,.004)*exp(-6.*max(.0,d-threshold))*(.5+.5*local);
 gl_FragColor=vec4(mix(rock,melt,lava),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createNativeEffect({body,id,radius,systemId,route}={}) {
 const anchor=body?.userData?.planetBody;
 if(id!==target||systemId!==system||route!==key||!anchor?.isMesh||anchor.parent!==body||!Number.isFinite(radius)||radius<=0)return null;
 if(active.has(anchor))return active.get(anchor);
 const ge=new SphereGeometry(radius,256,144),pos=ge.attributes.position,att=new Float32Array(4*pos.count),v=new Vector3();
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).normalize();const p=relief(Math.atan2(v.z,v.x),Math.asin(v.y));att.set([p.dist,p.heat,p.bed,p.lid],4*i);
 }
 // Choose the vertex closest to the center of the main valley. Report the
 // actual attribute passed to the vertex shader, not a separate physical model.
 let bench=0;const axis=new Vector3(.866,.17,.47).normalize();let score=-1e9;
 for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).normalize();const t=v.dot(axis)-.2*att[i*4];if(t>score){score=t;bench=i}}
 ge.setAttribute('plate',new Float32BufferAttribute(att,4));ge.computeBoundingSphere();ge.boundingSphere.radius*=1.09;
 const mat=new ShaderMaterial({uniforms:{sun:{value:body.userData.sunDir||new Vector3(1,1,1).normalize()},ageMode:{value:0}},vertexShader:vert,fragmentShader:frag});
 mat.name='Vela: quench-front basalt terraces';const surface=new Mesh(ge,mat);surface.name='Vela: exposed melt and insulating lid';body.add(surface);
 let disposed=false,draws=0,drawnMode=null;
 surface.onAfterRender=(_r,_s,_c,_g,m)=>{if(!disposed&&m===mat){draws++;drawnMode=mat.uniforms.ageMode.value;}};
 const read=()=>{if(disposed)return null;const mode=mat.uniforms.ageMode.value;return {id,mode,channel:'main-renderer',coolingHours:ages[mode],diffusionScaleM:Number(coolingScale(ages[mode]).toFixed(4)),apertureFactor:mode ? .21 : 1,benchVertex:bench,benchRadiusUnits:radius*(1+att[bench*4+2]+mode*att[bench*4+3]),vertices:pos.count,draws,drawnMode,label:'裂壳回凝 · '+(mode?'冷却盖层':'新鲜熔流')+' / 模型 '+ages[mode]+' h；扩散尺度 '+coolingScale(ages[mode]).toFixed(2)+' m'};};
 const setMode=m=>{if(disposed||!(m===0||m===1))return false;mat.uniforms.ageMode.value=m;return true;};
 const api={getReadout:read,resetDefault:()=>setMode(0),setMode,toggle:()=>setMode(1-mat.uniforms.ageMode.value),update(){},dispose(){
 if(disposed)return;disposed=true;surface.removeFromParent();ge.dispose();mat.dispose();active.delete(anchor);
 }};active.set(anchor,api);return api;
}
