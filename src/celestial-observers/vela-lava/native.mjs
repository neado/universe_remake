import {SphereGeometry,Mesh,ShaderMaterial,Float32BufferAttribute,Vector3} from 'three';
import {plateAt,ages,coolingScale,target,system,route as key} from './model.mjs';
const active=new WeakMap();
const vert=`
attribute vec4 plate;
varying vec4 field;
varying vec3 axis,worldN,eye;
uniform float ageMode;
void main(){
 field=plate;axis=normalize(position);
 float margin=smoothstep(.035,.26,plate.x);
 float ledge=.012*margin+.0045*plate.y*margin+.0023*sin(12.*position.y+9.*position.x);
 float skin=(1.-margin)*ageMode*.003;
 vec4 wp=modelMatrix*vec4(position*(1.012+ledge+skin),1.);
 worldN=normalize(mat3(modelMatrix)*normal); eye=cameraPosition-wp.xyz;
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
 vec3 p=normalize(axis), n=normalize(worldN);
 float warp=noise3(p*27.),broad=noise3(p*7.7),detail=noise3(p*82.);
 float coverage=(.13+.33*field.z)*mix(1.,.21,ageMode);
 float shore=field.x+(warp-.5)*.115+(detail-.5)*.025;
 float aa=clamp(fwidth(shore),.013,.08);
 float lava=1.-smoothstep(coverage-aa,coverage+aa,shore);
 float rim=exp(-12.*abs(shore-coverage));
 float striae=abs(sin(45.*p.y+21.*p.z+8.*warp+2.*field.y));
 float splinters=smoothstep(.34,.67,warp*.7+detail*.3+.26*striae);
 float molten=clamp((coverage-shore)/max(.05,coverage),0.,1.);
 vec3 melt=mix(vec3(.78,.047,.005),vec3(2.6,.94,.11),molten*(.4+.6*striae))*(.45+splinters*.6);
 float day=.2+.8*max(0.,dot(n,normalize(sun)));
 float gloss=pow(max(0.,dot(n,normalize(normalize(sun)+normalize(eye)))),18.);
 vec3 crust=mix(vec3(.033,.029,.047),vec3(.23,.17,.15),.35*broad+.65*warp);
 crust*=day*(.53+.7*detail)+.14;
 crust+=vec3(.13,.10,.14)*gloss*(.25+warp)+rim*vec3(.43,.036,.007)*(.45+splinters*.55);
 gl_FragColor=vec4(mix(crust,melt,lava),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createNativeEffect({body,id,radius,systemId,route}={}) {
 const anchor=body?.userData?.planetBody;
 if(id!==target||systemId!==system||route!==key||!anchor?.isMesh||anchor.parent!==body||!Number.isFinite(radius)||radius<=0)return null;
 if(active.has(anchor))return active.get(anchor);
 const ge=new SphereGeometry(radius,192,112),pos=ge.attributes.position,att=new Float32Array(4*pos.count),v=new Vector3();
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).normalize();const p=plateAt(v.x,v.y,v.z);att.set([p.distance,p.tilt,p.basin,p.id],4*i);
 }
 ge.setAttribute('plate',new Float32BufferAttribute(att,4));ge.computeBoundingSphere();ge.boundingSphere.radius*=1.04;
 const mat=new ShaderMaterial({uniforms:{sun:{value:body.userData.sunDir||new Vector3(1,1,1).normalize()},ageMode:{value:0}},vertexShader:vert,fragmentShader:frag});
 mat.name='Vela: quench-front basalt terraces';const surface=new Mesh(ge,mat);surface.name='Vela: exposed melt and insulating lid';anchor.add(surface);
 let disposed=false,draws=0,drawnMode=null;
 surface.onAfterRender=(_r,_s,_c,_g,m)=>{if(!disposed&&m===mat){draws++;drawnMode=mat.uniforms.ageMode.value;}};
 const read=()=>{if(disposed)return null;const mode=mat.uniforms.ageMode.value;return {id,mode,channel:'main-renderer',coolingHours:ages[mode],diffusionScaleM:Number(coolingScale(ages[mode]).toFixed(4)),apertureFactor:mode ? .21 : 1,vertices:pos.count,draws,drawnMode,label:'裂壳回凝 · '+(mode?'冷却盖层':'新鲜熔流')+' / 模型 '+ages[mode]+' h；扩散尺度 '+coolingScale(ages[mode]).toFixed(2)+' m'};};
 const setMode=m=>{if(disposed||!(m===0||m===1))return false;mat.uniforms.ageMode.value=m;return true;};
 const api={getReadout:read,setMode,toggle:()=>setMode(1-mat.uniforms.ageMode.value),update(){},dispose(){
 if(disposed)return;disposed=true;surface.removeFromParent();ge.dispose();mat.dispose();active.delete(anchor);
 }};active.set(anchor,api);return api;
}
