import {SphereGeometry,Mesh,ShaderMaterial,Float32BufferAttribute,Vector3} from 'three';
import {ages,coolingScale,target,system,route as key} from './model.mjs';
import {relief} from './terrain.mjs';
const active=new WeakMap();
// Only the verified, centered opaque stock sphere is completely behind the
// displaced survey mesh. Leave the stock Object3D and all children alive for
// picking, non-geologic effects and the normal restoration path. This native
// host creates a distinct material for each stock body.
function hideCoveredStock(anchor,body,radius){
 const m=anchor.material,g=anchor.geometry;
 if(!m?.isMaterial||m.transparent||!m.depthWrite||m.opacity!==1||m.visible!==true||
    g?.type!=='SphereGeometry'||g.parameters?.radius!==radius||anchor.position.lengthSq()!==0||
    anchor.scale.x!==1||anchor.scale.y!==1||anchor.scale.z!==1)return null;
 let shared=false;
 body.traverse(obj=>{if(obj!==anchor&&(obj.material===m||Array.isArray(obj.material)&&obj.material.includes(m))) shared=true;});
 if(shared)return null;
 m.visible=false;
 return ()=>{m.visible=true;};
}
const vert=`
attribute vec4 plate;
attribute vec3 geologicNormalFresh,geologicNormalCold;
varying vec3 litNormal;
varying vec4 field;
varying vec3 axis,worldN,eye;
uniform float ageMode;
void main(){
 field=plate;axis=normalize(position);
 vec4 wp=modelMatrix*vec4(position*(1.+plate.z+ageMode*plate.w),1.);
 litNormal=mat3(modelMatrix)*mix(geologicNormalFresh,geologicNormalCold,ageMode);
 worldN=wp.xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz; eye=cameraPosition-wp.xyz;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const frag=`
varying vec4 field;
varying vec3 axis,worldN,eye,litNormal;
uniform float ageMode;
uniform vec3 sun;
float hash(vec3 p){ p=fract(p*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z); }
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Continuous fragment shoreline. Mesh vertices still carry *actual* valley relief
// and quenched lid displacement; the optical edge is not tessellation-limited.
float windowed(float l,float a,float b){return smoothstep(a,a+.16,l)*(1.-smoothstep(b-.18,b,l));}
float reach(float d,float w){return w>.0005?abs(d)/w:12.;}
float coast(vec3 p) {
 float l=atan(p.z,p.x),a=asin(clamp(p.y,-1.,1.));
 float spine=.21*l+.11*sin(3.*l+.4)+.045*sin(10.*l-.6)+.014*sin(26.*l);
 float v=a-spine;
 float w=(.031+.046*exp(-(l-.08)*(l-.08)/.036)+.027*exp(-(l+.54)*(l+.54)/.075)+.009*sin(21.*l+.4))*windowed(l,-1.44,1.17);
 float b=a-(.19-.31*l+.059*sin(6.4*l));
 float c=a-(spine-.39*(l+.57)-.042*sin((l+.57)*13.));
 float d=min(reach(v,w),min(reach(b,.018*windowed(l,-.79,.46)*(.74+.26*sin(13.*l))),reach(c,.014*windowed(l,-.65,-.03))));
 float ey=(v-.014);return d+1.634*max(0.,1.-(l-.08)*(l-.08)/.0095-ey*ey/.00035);
}
void main(){
 vec3 p=normalize(axis),L=normalize(sun);
 float local=noise3(p*29.),coarse=noise3(p*8.2),fine=noise3(p*109.);
 float pits=noise3(p*230.);
 float deep=field.x<7. ? coast(p) : field.x;
 float d=deep+(.5-local)*.52+(.5-fine)*.21+(.5-pits)*.07;
 float threshold=(.96*mix(1.,.21,ageMode));
 float width=clamp(fwidth(d),.025,.35);
 float lava=1.-smoothstep(threshold-width,threshold+width,d);
 float shelf=exp(-2.8*abs(d-1.45));
 vec3 N=normalize(litNormal);
 float ridge=noise3(p*55.+vec3(0.,0.,coarse*4.))*.7+.3*fine;
 vec3 perturb=dFdx(ridge)*normalize(dFdx(worldN)+vec3(.00001))+dFdy(ridge)*normalize(dFdy(worldN)+vec3(.00001));
 N=normalize(N-.35*perturb);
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
 float rubble=smoothstep(.52,.68,.44*local+.19*fine+.37*braid);
 melt=mix(melt,vec3(.13,.023,.009),.92*rubble);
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
 // Build the two lifted physical surfaces and their smooth area-weighted
 // normals once. Interpolating those normals avoids visible triangle lighting
 // seams at grazing angles without flattening the scarps or changing exposure.
 for (const [mode,name] of [[0,'geologicNormalFresh'],[1,'geologicNormalCold']]){
   const tmp=ge.clone(),coords=tmp.attributes.position;
   for(let i=0;i<coords.count;i++){v.fromBufferAttribute(pos,i).multiplyScalar(1+att[4*i+2]+mode*att[4*i+3]);coords.setXYZ(i,v.x,v.y,v.z);}
   tmp.computeVertexNormals();
   const normals=tmp.attributes.normal;const stride=257, vv=new Vector3(),other=new Vector3();
   for(let row=0;row<=144;row++){const i=row*stride;
     if(row===0||row===144){for(let k=0;k<stride;k++)normals.setXYZ(i+k,0,row===0?1:-1,0)}
     else {vv.fromBufferAttribute(normals,i).add(other.fromBufferAttribute(normals,i+stride-1)).normalize();
       normals.setXYZ(i,vv.x,vv.y,vv.z);normals.setXYZ(i+stride-1,vv.x,vv.y,vv.z);}
   }
   ge.setAttribute(name,normals.clone());tmp.dispose();
 }
 ge.setAttribute('plate',new Float32BufferAttribute(att,4));ge.computeBoundingSphere();ge.boundingSphere.radius*=1.09;
 const mat=new ShaderMaterial({uniforms:{sun:{value:body.userData.sunDir||new Vector3(1,1,1).normalize()},ageMode:{value:0}},vertexShader:vert,fragmentShader:frag});
 mat.name='Vela: quench-front basalt terraces';const surface=new Mesh(ge,mat);surface.name='Vela: exposed melt and insulating lid';body.add(surface);
 const restoreStock=hideCoveredStock(anchor,body,radius);
 let disposed=false,draws=0,drawnMode=null;
 surface.onAfterRender=(_r,_s,_c,_g,m)=>{if(!disposed&&m===mat){draws++;drawnMode=mat.uniforms.ageMode.value;}};
 const read=()=>{if(disposed)return null;const mode=mat.uniforms.ageMode.value;return {id,mode,channel:'main-renderer',coolingHours:ages[mode],diffusionScaleM:Number(coolingScale(ages[mode]).toFixed(4)),apertureFactor:mode ? .21 : 1,stockDrawSuppressed:!!restoreStock&&!anchor.material.visible,benchVertex:bench,benchRadiusUnits:radius*(1+att[bench*4+2]+mode*att[bench*4+3]),vertices:pos.count,draws,drawnMode,label:'裂壳回凝 · '+(mode?'冷却盖层':'新鲜熔流')+' / 模型 '+ages[mode]+' h；扩散尺度 '+coolingScale(ages[mode]).toFixed(2)+' m'};};
 const setMode=m=>{if(disposed||!(m===0||m===1))return false;mat.uniforms.ageMode.value=m;return true;};
 const api={getReadout:read,resetDefault:()=>setMode(0),setMode,toggle:()=>setMode(1-mat.uniforms.ageMode.value),update(){},dispose(){
 if(disposed)return;disposed=true;surface.removeFromParent();restoreStock?.();ge.dispose();mat.dispose();active.delete(anchor);
 }};active.set(anchor,api);return api;
}
