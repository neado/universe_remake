import * as T from 'three';
import {id,systemId,route,bands,bake,transmission} from './cloud.mjs';
const owners=new WeakSet();
const vertexShader=`
varying vec2 st;
varying vec3 wn,world;
void main(){st=uv;vec4 wp=modelMatrix*vec4(position,1.);world=wp.xyz;
wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}
`;
const fragmentShader=`
varying vec2 st;varying vec3 wn,world;uniform sampler2D field;uniform float coef,band;uniform vec3 sun;
void main(){
  vec3 N=normalize(wn), V=normalize(cameraPosition-world), L=normalize(sun);
  float mu=clamp(dot(N,V),.2,1.),mu0=clamp(dot(N,L),0.,1.);
  vec3 v=texture2D(field,st).rgb;
  float column=.17+1.88*v.r;
  float tr=exp(-coef*column/mu);
  float day=.095+.88*sqrt(mu0);  // artistically compressed nightside; not a thermal observation
  vec3 deck=mix(vec3(.285,.192,.041),vec3(.985,.754,.345),.16+.61*v.g+.23*v.b);
  vec3 amber=day*(deck*tr+vec3(.38,.40,.143)*(1.-tr))*(.84+.23*v.b);
  // Same cloud field, but stronger near-UV extinction: the transmission changes
  // before the display LUT. This is not an alternate photo mapped to the mesh.
  float uv=clamp(day*((.63+.32*v.b)*tr+.054*(1.-tr)),0.,1.);
  vec3 map=mix(vec3(.034,.016,.077),vec3(.225,.36,.54),smoothstep(.035,.24,uv));
  map=mix(map,vec3(.76,.90,.86),smoothstep(.19,.67,uv));
  vec3 col=mix(amber,map,band);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
export function createNativeEffect({body,id:given,systemId:sys,route:path,radius}={}){
  const globe=body?.userData?.planetBody;
  if(given!==id||sys!==systemId||path!==route||!Number.isFinite(radius)||radius<=0||!body?.isObject3D||!globe?.isMesh||globe.parent!==body||owners.has(globe))return null;
  const sun=body.userData.sunDir ?? globe.material?.uniforms?.uLight?.value;
  if(!sun?.isVector3 || !sun.lengthSq())return null;
  const field=new T.DataTexture(bake(),640,320,T.RGBAFormat);field.wrapS=T.RepeatWrapping;field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;field.generateMipmaps=true;field.needsUpdate=true;
  const mat=new T.ShaderMaterial({name:'arr-toxic:absorber-layer',vertexShader,fragmentShader,uniforms:{field:{value:field},sun:{value:sun},band:{value:0},coef:{value:bands[0].coefficient}}});
  const geo=new T.SphereGeometry(radius*1.024,112,64), mesh=new T.Mesh(geo,mat);mesh.name='翡翠毒雾 · 卷云吸收层';globe.add(mesh);owners.add(globe);
  let disposed=false,drawn=null,draws=0;
  mesh.onAfterRender=(_r,_s,_c,_g,m)=>{if(m===mat&&!disposed){drawn=m.uniforms.band.value;draws++;}};
  function getReadout(){if(disposed)return null;const mode=mat.uniforms.band.value,b=bands[mode];return {id,mode,channel:'main-renderer',wavelengthNm:b.nm,coefficient:mat.uniforms.coef.value,unitTransmission:transmission(1,mode),draws,drawnMode:drawn,label:`模拟 · ${b.label} ｜ 单位柱透射 ${(100*transmission(1,mode)).toFixed(1)}%`};}
  function setMode(m){if(disposed||!Number.isInteger(m)||!bands[m])return null;mat.uniforms.band.value=m;mat.uniforms.coef.value=bands[m].coefficient;return getReadout();}
  function dispose(){if(disposed)return;disposed=true;owners.delete(globe);mesh.removeFromParent();geo.dispose();mat.dispose();field.dispose();}
  return {getReadout,setMode,toggle:()=>setMode(1-mat.uniforms.band.value),update(){},dispose};
}
