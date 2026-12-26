import {ID,wedgeBasis} from './model.js';
import {bakeWedgeFloor,RELIEF} from './terrain.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';
const shared=/* glsl */`
uniform sampler2D uWedgeMap;
uniform float uGap;
varying vec3 wP,wSun,wEye;
const float relief=${RELIEF};
vec2 mapUV(vec3 p){return vec2(atan(p.x,p.z)*.159154943+.5,asin(clamp(p.y,-1.,1.))*.318309886+.5);}
vec4 band(vec3 p){
 float center=-.065+.18*p.y+.091*sin(3.7*p.y+.51)+.019*sin(11.*p.y-1.18)+.0055*sin(37.*p.y+.39);
 float extent=smoothstep(-.88,-.67,p.y)*(1.-smoothstep(.48,.83,p.y))*smoothstep(.19,.58,p.z);
 float halfWidth=uGap*extent*(.118+.053*cos(3.7*p.y+.79)+.026*sin(7.*p.y+.1))*(1.+.090*sin(24.*p.y+.4)+.049*cos(71.*p.y+.6));
 float delta=p.x-center;
 float fill=(1.-smoothstep(-.014,.013,abs(delta)-halfWidth))*smoothstep(.002,.016,halfWidth);
 return vec4(delta,halfWidth,fill,extent);
}
vec4 oldIce(vec3 p,vec4 a){
 float didMove=sign(a.x)*min(abs(a.x),a.y)*(1.-smoothstep(.36,.72,abs(a.x)));
 float xx=p.x-didMove;
 if(a.w>0.)p=vec3(xx,p.y,sqrt(max(.0001,1.-xx*xx-p.y*p.y)));
 return texture2D(uWedgeMap,mapUV(p));
}
float strata(vec3 p,vec4 a){
 return sin(87.*a.x + 1.75*sin(p.y*7.3) + .62*sin(p.y*21.))* .68
       + sin(157.*a.x + 1.21*sin(p.y*9.3+1.4))* .32;
}
`;
const vertex=/* glsl */`
${shared}
uniform vec3 uLight;
void main(){
 wP=normalize(position);
 vec4 a=band(wP), c=oldIce(wP,a);
 float h=mix(c.r-.45,-.195+.050*strata(wP,a)+.09*(c.r-.49),a.z);
 vec4 wp=modelMatrix*vec4(position*(1.+relief*h),1.);
 mat3 base=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 vec3 eye=cameraPosition-wp.xyz;
 wEye=vec3(dot(eye,base[0]),dot(eye,base[1]),dot(eye,base[2]));
 wSun=vec3(dot(uLight,base[0]),dot(uLight,base[1]),dot(uLight,base[2]));
 gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
const fragment=/* glsl */`
${shared}
${ARTISAN_DETAIL_GLSL}
void main(){
 vec3 p=normalize(wP), L=normalize(wSun), eye=normalize(wEye);
 vec4 a=band(p),t=oldIce(p,a),nativeGrain=texture2D(uWedgeMap,mapUV(p));
 float rim=abs(a.x)-a.y;
 float textureBand=strata(p,a)*(.31+.69*smoothstep(.34,.64,nativeGrain.g));
 float rubble=clamp(.66*nativeGrain.g+.34*nativeGrain.r,0.,1.);
 float shelf=exp(-pow((rim-.015)/.018,2.))*smoothstep(.004,.023,a.y);
 vec3 tang=normalize(cross(abs(p.y)<.998?vec3(0.,1.,0.):vec3(1.,0.,0.),p)), meridian=cross(p,tang);
 vec3 mGrad=artMicroGrad(p,tang,meridian);
 float grit=artN3(p*78.)-.5, micro=artN3(p*192.)-.5;
 float vein=artStone(p*11.0+artWarp(p)*1.8);
 vec2 slope=t.ba-.5;
 slope.x=mix(slope.x,.065*textureBand,a.z)+shelf*sign(a.x)*.22;
 vec3 n=normalize(p-tang*slope.x-meridian*slope.y-mGrad*.60);
 vec3 cold=mix(vec3(.068,.152,.242),vec3(.78,.89,.94),clamp((t.g-.20)*1.50+.18*(vein-.5),0.,1.));
 vec3 infill=mix(vec3(.11,.086,.078),vec3(.52,.36,.27),clamp(.36+.18*textureBand+1.55*(rubble-.47)+.22*grit,0.,1.));
 float variance=smoothstep(.36,.68,t.g+.15*(vein-.5));
 infill=mix(infill,vec3(.36,.28,.24)*(1.+.16*textureBand),.28*variance);
 vec3 color=mix(cold,infill,a.z*.88);
 color=mix(color,vec3(.76,.74,.68),shelf*(.14+.16*rubble));
 float irregularEdge=(1.-smoothstep(.004,.039,abs(rim)))*smoothstep(.03,.12,a.y);
 color*=1.-irregularEdge*.15*smoothstep(.40,.68,rubble);
 color*=.90+.18*grit+.09*micro;

 float mu=dot(p,L), incident=max(0.,dot(n,L)), day=smoothstep(-.07,.07,mu), facing=max(.05,dot(p,eye));
 float matte=day*(.78*incident+.30*incident/max(.30,facing+incident));
 vec3 H=normalize(L+eye);
 float glint=pow(max(0.,dot(n,H)),34.)*(1.-a.z*.78)*day*.54;
 float limb=pow(1.-facing,3.1);
 vec3 keyCol=mix(vec3(1.12,.90,.74),vec3(.96,1.08,1.18),clamp(mu+.18,0.,1.));
 vec3 lit=color*(.038+1.22*matte*keyCol)+vec3(.74,.92,1.0)*glint;
 lit+=color*vec3(.04,.09,.18)*(.32+.68*clamp(dot(n,-L),0.,1.));
 lit+=vec3(.32,.72,1.0)*limb*(.06+.48*smoothstep(-.20,.46,mu));
 lit+=vec3(.88,.54,.30)*limb*(.02+.22*day);
 gl_FragColor=vec4(max(lit,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function buildCarinaWedge(T,spec,star){
 const {width,height,pixels}=bakeWedgeFloor();
 const map=new T.DataTexture(pixels,width,height,T.RGBAFormat);
 map.wrapS=T.RepeatWrapping;map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 const group=new T.Group();group.position.set(...spec.pos);group.name='carina-wedge-native-node';
 const sun=star.clone().sub(group.position).normalize();
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
  uWedgeMap:{value:map},uGap:{value:1},uLight:{value:sun.clone()},
 }});
 mat.addEventListener('dispose',()=>map.dispose());
 const Geo=new T.SphereGeometry(spec.radius,168,112);
 Geo.computeBoundingSphere();Geo.boundingSphere.radius=spec.radius*1.026;
 const body=new T.Mesh(Geo,mat);body.name='carina-wedge-native-terrain';group.add(body);group.userData.planetBody=body;
 const orientation=new T.Matrix4();
 const update=(_time,dir)=>{
  if(!dir?.isVector3||dir.lengthSq()<1e-8)return;
  const {x,y,z}=wedgeBasis(T,dir);
  body.quaternion.setFromRotationMatrix(orientation.makeBasis(x,y,z));mat.uniforms.uLight.value.copy(dir);
 };
 group.userData.carinaWedge={id:ID,set(value){
  if(!Number.isFinite(value)||value<0||value>1)return false;
  mat.uniforms.uGap.value=value;return true;
 }};
 update(0,sun);return {group,body,update};
}
