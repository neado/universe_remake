import * as T from 'three';

export const target = 'kep-icegiant';
export const study = Object.freeze({system:'kepler-oceanica', route:'deep-approach:'+target, tau:[.055,1.65]});
const owners=new WeakSet();
const vs=`
varying vec2 localXY;
varying vec3 wPos;
void main(){
  localXY=position.xy;
  vec4 p=modelMatrix*vec4(position,1.);
  wPos=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fs=`
uniform float tau,radius;
uniform vec3 center,norm,star;
varying vec2 localXY;
varying vec3 wPos;
float sq(float v){return v*v;}
float arc(float a,float mid,float width){return exp(-sq((2.-2.*cos(a-mid))/(width*width)));}
float ribbon(float x,float mid,float w,float footprint){
  float gap=abs(x-mid);
  return 1.-smoothstep(max(0.,w-footprint*.6),w+footprint*.7,gap);
}
void main(){
  float r=length(localXY)/radius, a=atan(localXY.y,localXY.x);
  float px=max(.00018,fwidth(r));
  float inner=1.-step(1.6,r), hf=a*7.+.46*sin(3.*a);
  // Longitude-asymmetric arcs (wrapped smoothly across ±pi). The source body
  // and its axial tilt are real scene objects; no screen-space band or mask.
  float envelope=max(max(arc(a,.56,.59),arc(a,2.62,.42)),max(arc(a,-1.22,.70),arc(a,-2.61,.39)));
  float radial= mix(2.562,1.201,inner) + .011*cos(a-.24) + .0023*sin(hf);
  float body=ribbon(r,radial,mix(.023,.038,inner)*(.55+.45*envelope),px);
  float strand=ribbon(r,radial+.048+.005*sin(5.*a),.0055,px);
  float braid =ribbon(r,radial-.045+.007*sin(hf),.0075,px);
  float groove=ribbon(r,radial+.004*sin(6.*a+.5),.006,px);
  float knot=.62+.23*cos(9.*a+.63*sin(4.*a))+.15*cos(23.*a+.49*sin(6.*a));
  float base=body*(1.-.50*groove) + .66*strand+.50*braid;
  float spiral=.5+.5*cos(300.*(r-radial)+5.*a+1.2*sin(11.*a));
  float fines=mix(1.,.62+.38*spiral,1.-smoothstep(.002,.01,px));
  float cloudlets=.83+.17*sin(67.*a+.9*sin(40.*a))*cos(91.*(r-radial));
  float density=base*(.022+.978*envelope)*(.47+.53*knot)*fines*cloudlets;
  vec3 viewDir=normalize(cameraPosition-wPos);
  float mu=max(.16,abs(dot(viewDir,norm)));
  float opacity=1.-exp(-tau*density/mu);
  if(opacity < .0015) discard;
  vec3 rel=(wPos-center)/radius;
  float along=dot(-rel,star);
  float b=length(rel+along*star);
  float shade=along>0. ? mix(.16,1.,smoothstep(.94,1.06,b)):1.;
  float scatter=dot(star,-viewDir)*.5+.5;
  // Intercept background light, add light scattered by the dust. Different
  // longitude segments have different exposure to the finite planet shadow.
  vec3 dust=mix(vec3(.015,.053,.078),vec3(.24,.46,.49),shade*(.33+.67*scatter));
  dust=mix(dust,vec3(.52,.72,.69),shade*(.09+.24*scatter)*strand);
  gl_FragColor=vec4(dust,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createNativeEffect({body,id,radius,systemId,route}={}){
  if(id!==target||systemId!==study.system||route!==study.route||!Number.isFinite(radius)||radius<=0||!body?.isObject3D||owners.has(body))return null;
  const ring=body.children.find(o=>o.isMesh&&o.geometry?.type==='RingGeometry');
  const planet=body.userData.planetBody,starDir=body.userData.sunDir;
  if(!ring||!planet?.isMesh||!starDir?.isVector3||starDir.lengthSq()<1e-10)return null;
  const uniforms={tau:{value:study.tau[0]},radius:{value:radius},center:{value:new T.Vector3()},norm:{value:new T.Vector3()},star:{value:new T.Vector3()}};
  const mat=new T.ShaderMaterial({name:'Oceanica · resonant arc optical depth',vertexShader:vs,fragmentShader:fs,uniforms,side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:false,forceSinglePass:true});
  const geometry=(inner,outer)=>new T.RingGeometry(radius*inner,radius*outer,384,1);
  const strips=[[1.118,1.29],[2.48,2.65]].map(([a,b],i)=>{
    const mesh=new T.Mesh(geometry(a,b),mat);
    mesh.name=i?'Oceanica detached arc':'Oceanica shepherded arc';
    mesh.renderOrder=2; ring.add(mesh); return mesh;
  });
  let mode=0,disposed=false;
  function update(){
    if(disposed)return;
    ring.getWorldPosition(uniforms.center.value);
    uniforms.norm.value.set(0,0,1).transformDirection(ring.matrixWorld);
    uniforms.star.value.copy(starDir).normalize();
  }
  function getReadout(){
    if(disposed)return null;
    const t=uniforms.tau.value;
    return {mode,normalOpticalDepth:t,normalTransmissionReference:Math.exp(-t),centerR:[1.201,2.562],
      radius, ringWorld:ring.matrixWorld.toArray(),
      label:'虚构 · 窄环弧掩光 / '+(mode?'稠密':'稀薄')+'   τ₀ '+t.toFixed(3)+' · 单位柱透射 '+(100*Math.exp(-t)).toFixed(1)+'%'};
  }
  function setMode(m){
    if(disposed||!Number.isInteger(m)||m<0||m>=study.tau.length)return null;
    uniforms.tau.value=study.tau[m];mode=m;return getReadout();
  }
  function dispose(){
    if(disposed)return;disposed=true;
    for(const mesh of strips){mesh.removeFromParent();mesh.geometry.dispose();}
    mat.dispose(); owners.delete(body);
  }
  owners.add(body);update();
  return {getReadout,setMode,toggle:()=>setMode(1-mode),update,dispose};
}
