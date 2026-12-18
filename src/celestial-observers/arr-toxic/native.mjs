import * as T from 'three';
import {id,systemId,route,bands,bake,transmission} from './cloud.mjs';
const owners=new WeakSet();
export const replacesAutomaticSky=s=>!!(s?.wonderDive?.active && !s.skyPass && s.warpState==='idle' && s.currentSystemId===systemId && s.wonderDive.systemId===systemId && s.wonderDive.bodyId===id && s.wonderMeshes?.some(w=>w.spec?.id===id&&owners.has(w.mesh)));
const vert=`varying vec2 st; varying vec3 wn,world;
void main(){st=uv;vec4 wp=modelMatrix*vec4(position,1.);world=wp.xyz;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}`;
const frag=`varying vec2 st;varying vec3 wn,world;uniform sampler2D field;uniform float coef,band,upper;uniform vec3 sun;
void main(){
 vec3 n=normalize(wn),l=normalize(sun),v=normalize(cameraPosition-world);
 float inc=dot(n,l),mu=max(.22,dot(n,v));
 vec3 m=texture2D(field,st).rgb;
 vec2 stepUV=vec2(1./768.,1./384.);
 float du=texture2D(field,st+vec2(stepUV.x,0.)).g-texture2D(field,st-vec2(stepUV.x,0.)).g;
 float dv=texture2D(field,st+vec2(0.,stepUV.y)).g-texture2D(field,st-vec2(0.,stepUV.y)).g;
 vec3 tanE=normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-6,0.,0.)),tanN=normalize(cross(n,tanE));
 vec3 crest=normalize(n+.94*du*tanE-1.2*dv*tanN);
 float direct=max(0.,dot(crest,l)),day=smoothstep(-.12,.38,inc), twilight=smoothstep(-.15,.15,inc);
 float deck=.11+1.68*m.r*m.r+.37*(1.-m.g);
 float tr=exp(-coef*deck/mu);
 // Shadows fall down-light from the raised veil onto the underlying deck.
 vec2 offset=vec2(dot(l,tanE),dot(l,tanN))*.012/max(.28,inc);
 float shade=1.-.39*texture2D(field,st+offset).b*day;
 vec3 deep=vec3(.043,.088,.072),warm=vec3(.67,.45,.194),light=vec3(.90,.795,.49);
 vec3 albedo=mix(deep,warm,smoothstep(.09,.66,m.g));albedo=mix(albedo,light,smoothstep(.45,.92,m.g));
 vec3 amber=albedo*(.024+.16*twilight+.86*direct)*shade*(.58+.42*tr);
 float scatter=(.16+.76*m.g)*(.045+.95*direct)*shade;
 float signal=tr*scatter+.055*(1.-tr)*day;
 // Simulated UV intensity is luminance first; hue is a continuous display convention.
 vec3 uv=vec3(.005,.008,.015)+signal*mix(vec3(.58,.63,.80),vec3(.77,.91,.95),smoothstep(.02,.38,signal));
 vec3 col=mix(amber,uv,band);
 float alpha=1.;
 if(upper>.5){
   float thin=smoothstep(.12,.73,m.b);
   alpha=thin*(.14+.38*day)*(1.-.47*band);
   if(alpha<.008)discard;
   col=mix(vec3(.70,.68,.47),vec3(.37,.53,.67),band)*(.065+.94*sqrt(max(0.,inc)));
 }
 gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
let cached;
export function createNativeEffect({body,id:given,systemId:sys,route:path,radius}={}){
 const globe=body?.userData?.planetBody;
 if(given!==id||sys!==systemId||path!==route||!(radius>0)||!Number.isFinite(radius)||!body?.isObject3D||!globe?.isMesh||globe.parent!==body||owners.has(body))return null;
 const sun=body.userData.sunDir??globe.material?.uniforms?.uLight?.value;if(!sun?.isVector3||!sun.lengthSq())return null;
 const field=new T.DataTexture(cached??=bake(),768,384,T.RGBAFormat);field.wrapS=T.RepeatWrapping;field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;field.generateMipmaps=true;field.needsUpdate=true;
 const uniforms={field:{value:field},sun:{value:sun},band:{value:0},coef:{value:bands[0].coefficient}};
 const layers=[0,1].map(i=>{
  const mat=new T.ShaderMaterial({name:i?'arr-toxic:broken-cirrus':'arr-toxic:absorber-layer',uniforms:{...uniforms,upper:{value:i}},vertexShader:vert,fragmentShader:frag,transparent:!!i,depthWrite:!i});
  const mesh=new T.Mesh(new T.SphereGeometry(radius*(i?1.041:1.024),96,56),mat);mesh.name=i?'高层流丝':'云顶剪切边界';body.add(mesh);return mesh;
 });
 const hidden=body.children.filter(o=>o.name==='PlanetaryDynamicCloudShell').map(o=>[o,o.visible]);for(const [o] of hidden)o.visible=false;
 owners.add(body);let disposed=false,draws=0,drawn=null;
 layers[0].onAfterRender=()=>{if(!disposed){drawn=uniforms.band.value;draws++}};
 function getReadout(){if(disposed)return null;const mode=uniforms.band.value,b=bands[mode];return {id,mode,channel:'main-renderer',wavelengthNm:b.nm,coefficient:uniforms.coef.value,unitTransmission:transmission(1,mode),draws,drawnMode:drawn,label:'模拟 · '+b.label+' ｜ 单位柱透射 '+(100*transmission(1,mode)).toFixed(1)+'%'+(mode?' · 暗处低信号':'')};}
 function setMode(m){if(disposed||!Number.isInteger(m)||!bands[m])return null;uniforms.band.value=m;uniforms.coef.value=bands[m].coefficient;return getReadout();}
 function dispose(){if(disposed)return;disposed=true;owners.delete(body);for(const [o,b] of hidden)o.visible=b;for(const mesh of layers){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()}field.dispose();}
 return {getReadout,setMode,toggle:()=>setMode(1-uniforms.band.value),resetDefault:()=>setMode(0),update(){},dispose};
}
