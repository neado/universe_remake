import {basis,ID,MODES} from './model.js';
import {bake,W,H} from './terrain.js';

const vertexShader=`
 varying vec2 vMap;
 varying vec3 vLocal;
 void main(){
  vMap=uv;vLocal=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;
const fragmentShader=`
 uniform sampler2D uRock;
 uniform vec2 uStep;
 uniform vec3 uStar;
 uniform int uRiftLakeMode;
 varying vec2 vMap;
 varying vec3 vLocal;
 float hash31(vec3 p){
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
 }
 float rocky(vec3 p){
  vec3 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),u.x),
                 mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),u.x),u.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),u.x),
                 mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),u.x),u.y),u.z);
 }
 // Unit sphere; stratified rough rock, never a specular lobe or an atmospheric halo.
 void main(){
  vec3 axis=normalize(vLocal);
  vec3 east=normalize(cross(vec3(.000001,1.,-.000002),axis)),north=cross(axis,east);
  vec4 src=texture2D(uRock,vMap);
  float dx=texture2D(uRock,vMap+vec2(uStep.x,0.)).g-texture2D(uRock,vMap-vec2(uStep.x,0.)).g;
  float dy=texture2D(uRock,vMap+vec2(0.,uStep.y)).g-texture2D(uRock,vMap-vec2(0.,uStep.y)).g;
  float chip=rocky(axis*84.);
  float fleck=rocky(axis*213.+vec3(5.5,-.4,7.));
  float rockGap=1.-smoothstep(.01,.092,abs(chip-.45+(fleck-.5)*.24));
  float grit=(chip-.5)*.22+(fleck-.5)*.28-.075*rockGap;
  vec3 n=normalize(axis-5.2*(dx*east+dy*north));
  float incidence=dot(axis,uStar);
  float light=max(0.,dot(n,uStar))*smoothstep(-.044,.105,incidence);
  float vale=clamp(.062+src.r*.78+grit,0.,1.);
  vec3 pigment=mix(vec3(.010,.014,.020),vec3(.330,.232,.156),vale*vale);
  vec3 ash=mix(vec3(.004,.007,.012),vec3(.319,.345,.354),vale*vale);
  pigment=mix(pigment,ash,smoothstep(.43,.69,src.g)*.86);
  float pocket=1.-smoothstep(.16,.36,src.g);
  pigment*=mix(vec3(1.),vec3(.58,.70,.83),pocket);
  vec3 reflected=pigment*(vec3(.034,.049,.076)+vec3(1.09,1.,.84)*(.86*light+.22*max(incidence,0.)));
  float h=smoothstep(.095,.97,src.b)*clamp(.88+.54*(fleck-.5)-.28*rockGap,.38,1.);
  vec3 flame=vec3(1.31*h,.276*pow(h,1.82),.044*pow(h,3.5));
  flame+=vec3(.045,.005,.001)*smoothstep(.036,.40,src.a);
  vec3 radiance=reflected;
  if(uRiftLakeMode==0)radiance+=flame;
  if(uRiftLakeMode>=2){
   // One transfer curve for both proxy layers. No brightness renormalization.
   float s=uRiftLakeMode==2?src.b:src.a;
   vec3 signal=mix(vec3(.0015,.003,.010),vec3(.054,.013,.090),smoothstep(.01,.13,s));
   signal=mix(signal,vec3(.62,.042,.023),smoothstep(.09,.34,s));
   signal=mix(signal,vec3(1.35,.43,.059),smoothstep(.33,.62,s));
   signal=mix(signal,vec3(2.9,1.61,.94),smoothstep(.59,1.,s));
   radiance=signal;
  }
  gl_FragColor=vec4(radiance,1.);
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
