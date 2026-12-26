import {frame,LAYERS} from './model.js';
import {raster,sample} from './terrain.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
export const SIZE=[1024,512];
const vertex=`
 varying vec2 uv0; varying vec3 vn; varying vec3 direction; varying vec3 vLocalEye;
 void main(){
  uv0=uv;vn=normal;direction=position;
  vec4 wp=modelMatrix*vec4(position,1.);
  mat3 b=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  vec3 toEye=cameraPosition-wp.xyz;
  vLocalEye=vec3(dot(toEye,b[0]),dot(toEye,b[1]),dot(toEye,b[2]));
  gl_Position=projectionMatrix*viewMatrix*wp;
 }
`;
const fragment=`
 ${ARTISAN_DETAIL_GLSL}
 uniform sampler2D terrain; uniform vec2 texel; uniform vec3 sun;
 uniform int layer; varying vec2 uv0; varying vec3 vn; varying vec3 direction; varying vec3 vLocalEye;
 void main(){
  vec4 t=texture2D(terrain,uv0);
  float dhx=texture2D(terrain,uv0+vec2(texel.x,0.)).g-texture2D(terrain,uv0-vec2(texel.x,0.)).g;
  float dhy=texture2D(terrain,uv0+vec2(0.,texel.y)).g-texture2D(terrain,uv0-vec2(0.,texel.y)).g;
  vec3 a=normalize(vn), d=normalize(direction), eye=normalize(vLocalEye), L=normalize(sun);
  vec3 tangent=normalize(cross(abs(a.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),a));
  vec3 bitangent=cross(a,tangent);

  // 融合 3D 连续域扭曲玄武岩折脊微法线（消除低清灰块）
  vec3 mGrad=artMicroGrad(d,tangent,bitangent);
  vec3 n=normalize(a-3.8*(tangent*dhx+bitangent*dhy)-mGrad*.72);
  vec3 pw=d+artWarp(d)*.19;
  float fold=artStone(pw*7.4+1.8);
  float ridge=1.-abs(2.*artStone(pw*19.2+fold*2.2)-1.);
  float grit=artN3(d*78.)-.5, micro=artN3(d*194.)-.5;

  float mu=dot(a,L);
  float lit=mix(max(0.,mu),max(0.,dot(n,L)),.78)*smoothstep(-.12,.16,mu);
  float metal=clamp(.28+.48*ridge+.24*fold,0.,1.);
  // 赫菲斯托斯黑曜铜铁熔壳 + 冷却流纹蓝灰 + 赤褐火山灰台地
  vec3 obsidian=vec3(.028,.032,.044);
  vec3 basaltWarm=vec3(.24,.14,.10);
  vec3 cooledFlow=vec3(.13,.17,.22);
  vec3 pigment=mix(obsidian,basaltWarm,clamp(t.r*.75+.35*(1.-metal)+.18*grit,0.,1.));
  pigment=mix(pigment,cooledFlow,clamp(t.a*.76+smoothstep(.48,.86,metal)*.42,0.,1.));
  pigment*=.78+.32*metal+.18*grit+.10*micro;

  vec3 H=normalize(L+eye);
  float spec=pow(max(0.,dot(n,H)),28.)*(.30+.70*metal)*lit*.44;
  float viewZ=clamp(dot(a,eye),0.,1.);
  float rim=pow(1.-viewZ,3.0);
  vec3 keyCol=mix(vec3(1.16,.84,.60),vec3(1.06,1.08,1.12),clamp(mu+.16,0.,1.));
  vec3 fill=vec3(.036,.054,.078)*(.36+.64*clamp(dot(n,-L),0.,1.));
  vec3 reflected=pigment*(fill+keyCol*pow(lit,.84)*1.24)+vec3(.74,.86,.96)*spec;
  if(layer==3)reflected*=.05;

  float cut=layer==1?.67:.12;
  float branch=(1.-smoothstep(.005,.044,abs(ridge-.50+.16*(fold-.5))))*smoothstep(.34,.82,t.a*.85+fold*.48);
  float hot=clamp(max(smoothstep(cut,.95,t.b),layer==1?0.:branch*.86),0.,1.);
  vec3 slag=vec3(.55,.034,.005);
  vec3 forge=vec3(1.96,.42,.030);
  vec3 coreGold=vec3(2.70,1.42,.38);
  vec3 exposed=mix(slag,forge,smoothstep(.15,.68,hot));
  exposed=mix(exposed,coreGold,smoothstep(.68,.98,hot))*hot;
  exposed+=vec3(.72,.095,.014)*smoothstep(.02,.38,max(t.b,branch*.6));
  if(layer==2)exposed=vec3(0.);
  vec3 atmoRim=vec3(.96,.40,.14)*rim*(.05+.30*(hot+.22))+vec3(.42,.68,.96)*rim*(.03+.30*smoothstep(-.22,.46,mu));
  gl_FragColor=vec4(max(reflected+exposed+(layer==3?vec3(0.):atmoRim),vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
export function buildLava(T,w,star){
 const group=new T.Group();group.position.set(...w.pos);group.name='hephaistos-physical-planet';
 const {sun,east,north}=frame(T,star.clone().sub(group.position));
 const [W,H]=SIZE;
 const map=new T.DataTexture(raster(W,H),W,H,T.RGBAFormat);
 map.wrapS=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
  terrain:{value:map},texel:{value:new T.Vector2(1/W,1/H)},sun:{value:new T.Vector3(1,0,0)},layer:{value:0},
 }});
 const geo=new T.SphereGeometry(w.radius,120,92),p=geo.attributes.position,uv=geo.attributes.uv,v=new T.Vector3(),s=[0,0,0,0];
 for(let i=0;i<p.count;i++){
  sample((uv.getX(i)-.5)*Math.PI*2,(uv.getY(i)-.5)*Math.PI,s);
  v.fromBufferAttribute(p,i).multiplyScalar(1+.034*(s[1]-.38));p.setXYZ(i,v.x,v.y,v.z);
 }
 geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,mat);mesh.name='hephaistos-basalt-and-vents';
 mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(sun,north,east.clone().negate()));
 const inv=mesh.quaternion.clone().invert();
 group.add(mesh);group.userData.planetBody=mesh;
 let layer='natural';
 const keys=Object.keys(LAYERS);
 group.userData.hephaistosLava={
  get surveyAxis(){return sun.clone();},
  get layer(){return layer;},setLayer(key){const j=keys.indexOf(key);if(j<0)return false;layer=key;mat.uniforms.layer.value=j;return true;},
 };
 return {group,mesh,disposables:[map,geo,mat],update(_elapsed,nextSun){mat.uniforms.sun.value.copy(nextSun).applyQuaternion(inv).normalize();}};
}
