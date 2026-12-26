import {basis,ID,MODES} from './model.js';
import {bake,W,H} from './terrain.js';
import {ARTISAN_DETAIL_GLSL} from '../../scene/celestial-primitives.js';

const vertexShader=`
 varying vec2 vMap;
 varying vec3 vLocal;
 varying vec3 vLocalEye;
 void main(){
  vMap=uv;vLocal=position;
  vec4 wp=modelMatrix*vec4(position,1.);
  mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  vec3 toEye=cameraPosition-wp.xyz;
  vLocalEye=vec3(dot(toEye,basis[0]),dot(toEye,basis[1]),dot(toEye,basis[2]));
  gl_Position=projectionMatrix*viewMatrix*wp;
 }
`;
const fragmentShader=`
 ${ARTISAN_DETAIL_GLSL}
 uniform sampler2D uRock;
 uniform vec2 uStep;
 uniform vec3 uStar;
 uniform int uRiftLakeMode;
 varying vec2 vMap;
 varying vec3 vLocal;
 varying vec3 vLocalEye;
 void main(){
  vec3 axis=normalize(vLocal), eye=normalize(vLocalEye), L=normalize(uStar);
  vec3 east=normalize(cross(abs(axis.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),axis)), north=cross(axis,east);
  vec4 src=texture2D(uRock,vMap);
  float dx=texture2D(uRock,vMap+vec2(uStep.x,0.)).g-texture2D(uRock,vMap-vec2(uStep.x,0.)).g;
  float dy=texture2D(uRock,vMap+vec2(0.,uStep.y)).g-texture2D(uRock,vMap-vec2(0.,uStep.y)).g;

  // 融合 3D 连续域扭曲构造微法线（对齐 crab-anvil 级精细褶皱）
  vec3 mGrad=artMicroGrad(axis,east,north);
  vec3 n=normalize(axis-4.6*(dx*east+dy*north)-mGrad*.68);
  vec3 pw=axis+artWarp(axis)*.18;
  float fold=artStone(pw*7.2+2.4);
  float ridge=1.-abs(2.*artStone(pw*18.5+fold*2.1)-1.);
  float grit=artN3(axis*76.)-.5, micro=artN3(axis*190.)-.5;

  float incidence=dot(axis,L);
  float lambert=mix(max(0.,incidence),max(0.,dot(n,L)),.78)*smoothstep(-.12,.16,incidence);
  float metal=clamp(.30+.46*ridge+.24*fold,0.,1.);
  // 铁镍黑曜褶皱壳 + 暖赭高地 + 冷青钢岩裂谷壁
  vec3 obsidian=vec3(.032,.036,.048);
  vec3 ochre=vec3(.26,.145,.092);
  vec3 alloy=vec3(.12,.175,.225);
  vec3 pigment=mix(obsidian,ochre,clamp(.22+.55*(1.-metal)+.32*src.r+.20*grit,0.,1.));
  pigment=mix(pigment,alloy,smoothstep(.38,.78,src.g+.24*(metal-.5))*.72);
  pigment*=.78+.32*metal+.18*grit+.10*micro;

  vec3 H=normalize(L+eye);
  float spec=pow(max(0.,dot(n,H)),28.)*(.32+.68*metal)*lambert*.42;
  float viewZ=clamp(dot(axis,eye),0.,1.);
  float rim=pow(1.-viewZ,3.0);
  vec3 keyCol=mix(vec3(1.18,.82,.56),vec3(1.06,1.08,1.12),clamp(incidence+.16,0.,1.));
  vec3 fill=vec3(.038,.056,.082)*(.36+.64*clamp(dot(n,-L),0.,1.));
  vec3 reflected=pigment*(fill+keyCol*pow(lambert,.84)*1.24)+vec3(.68,.86,.96)*spec;

  // 主双湾熔岩湖 + 3D 精细支脉火网（无缝熔接无像素马赛克）
  float branchVein=(1.-smoothstep(.005,.046,abs(ridge-.50+.18*(fold-.5))))*smoothstep(.26,.78,src.a*1.4+fold*.45);
  float lakeHeat=smoothstep(.08,.96,src.b)*clamp(.88+.28*grit,.55,1.15);
  float heat=clamp(max(lakeHeat,branchVein*.88),0.,1.);
  vec3 slag=vec3(.52,.032,.005);
  vec3 forge=vec3(1.92,.40,.028);
  vec3 coreGold=vec3(2.65,1.38,.36);
  vec3 flame=mix(slag,forge,smoothstep(.16,.70,heat));
  flame=mix(flame,coreGold,smoothstep(.70,.98,heat))*heat;
  flame+=vec3(.78,.10,.016)*smoothstep(.02,.42,max(src.a,branchVein*.65));
  vec3 atmoRim=vec3(.96,.42,.14)*rim*(.06+.32*(heat+.25))+vec3(.32,.64,.92)*rim*(.04+.36*smoothstep(-.22,.46,incidence));

  vec3 radiance=reflected+atmoRim;
  if(uRiftLakeMode==0)radiance+=flame;
  if(uRiftLakeMode>=2){
   float s=uRiftLakeMode==2?src.b:src.a;
   vec3 signal=mix(vec3(.0015,.003,.010),vec3(.054,.013,.090),smoothstep(.01,.13,s));
   signal=mix(signal,vec3(.62,.042,.023),smoothstep(.09,.34,s));
   signal=mix(signal,vec3(1.35,.43,.059),smoothstep(.33,.62,s));
   signal=mix(signal,vec3(2.9,1.61,.94),smoothstep(.59,1.,s));
   radiance=signal;
  }
  gl_FragColor=vec4(max(radiance,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
export function buildRiftLake(T,spec,star){
 const group=new T.Group();group.position.set(...spec.pos);group.name='dyson-patera';
 const {sun,east,north}=basis(T,star.clone().sub(group.position)),data=bake();
 const tex=new T.DataTexture(data.map,W,H,T.RGBAFormat);
 tex.wrapS=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
  uRock:{value:tex},uStep:{value:new T.Vector2(1/W,1/H)},uRiftLakeMode:{value:0},uStar:{value:new T.Vector3(1,0,0)},
 }});
 const geo=new T.SphereGeometry(spec.radius,240,136),p=geo.attributes.position,uv=geo.attributes.uv;
 for(let i=0;i<p.count;i++){
  const x=(W+Math.floor(uv.getX(i)*W))%W,y=Math.min(H-1,Math.floor(uv.getY(i)*H));
  const d=1+.045*(data.map[4*(y*W+x)+1]/255-.46);
  p.setXYZ(i,p.getX(i)*d,p.getY(i)*d,p.getZ(i)*d);
 }
 const mesh=new T.Mesh(geo,mat);mesh.name='dyson-lake-native-terrain';
 mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(sun,north,east.clone().negate()));
 const inv=mesh.quaternion.clone().invert();
 group.add(mesh);group.userData.planetBody=mesh;
 group.userData.riftLake={id:ID,get axis(){return sun.clone();},
  fine:data.fine,coarse:data.coarse,
  set(key){if(!Object.hasOwn(MODES,key))return false;mat.uniforms.uRiftLakeMode.value=MODES[key][0];return true;}};
 return {group,mesh,disposables:[tex,geo,mat],update(_time,light){mat.uniforms.uStar.value.copy(light).applyQuaternion(inv).normalize();}};
}
