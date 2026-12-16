import {INNER,OUTER,POLAR,MARK,MODES,depth,frame,sine,shadow} from './model.js';

// Local X points along the illumination meridian, Z north. Both shaders
// sample the very same optical-depth strip; no shadow painted into albedo.
const vertex=`
uniform float radius;
varying vec3 p,eye;
void main(){
 p=position/radius;
 vec3 v=cameraPosition-modelMatrix[3].xyz;
 eye=vec3(dot(v,modelMatrix[0].xyz),dot(v,modelMatrix[1].xyz),dot(v,modelMatrix[2].xyz))/radius;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const shared=`
uniform sampler2D umbraColumn;
uniform float umbraElevation;
uniform vec2 umbraAzimuth;
varying vec3 p,eye;
const float polar=${POLAR};
vec3 lightDir(){return vec3(umbraAzimuth*sqrt(max(0.,1.-umbraElevation*umbraElevation)),umbraElevation);}
float column(float r){
 float u=(r-${INNER})/${OUTER-INNER};
 return texture2D(umbraColumn,vec2(u,.5)).r*2.8;
}
float bell(float x,float w){x/=w;return exp(-x*x);}
`;
const globeF=shared+`
uniform float umbraCast;
float hash(vec3 p){
 p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yxz+19.19);
 return fract((p.x+p.y)*p.z);
}
float n(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
// Warp the sample domain, not the colour. A few folded vortices pull
// filaments out of the neighbouring belts rather than stamping an oval.
vec2 vortex(vec2 xy,vec2 c,vec2 span,float strength){
 vec2 a=(xy-c)/span;
 float r2=dot(a,a),k=strength*exp(-1.38*r2);
 return c+span*(mat2(cos(k),sin(k),-sin(k),cos(k))*a);
}
vec3 deck(vec3 q){
 float lat=asin(clamp(q.z,-1.,1.)),lon=atan(q.y,q.x);
 vec2 v=vec2(lon,lat);
 v=vortex(v,vec2(.34,.265),vec2(.45,.156),4.2);
 v=vortex(v,vec2(-.255,.16),vec2(.142,.072),-2.6);
 v=vortex(v,vec2(-.56,-.36),vec2(.49,.159),-3.7);
 v=vortex(v,vec2(1.08,-.31),vec2(.25,.088),2.3);
 v=vortex(v,vec2(1.48,.407),vec2(.31,.115),-3.5);
 vec3 w=vec3(cos(v.x)*cos(v.y),sin(v.x)*cos(v.y),sin(v.y));
 float storm=n(w*vec3(7.,7.,18.))-.5;
 float curl=n(w*vec3(19.,19.,40.)+3.2*storm)-.5;
 float small=n(w*vec3(44.,44.,121.)+2.3*curl)-.5;
 float haze=n(w*vec3(115.,115.,220.)+2.7*small)-.5;
 float b=v.y+.048*storm+.036*curl+.012*small+.006*haze
   +cos(lat)*(.017*sin(6.*v.x+12.*v.y)+.009*cos(13.*v.x-21.*v.y));
 vec3 a=vec3(w.xy*28.,b*127.);
 float thread=n(a+vec3(3.*curl,3.*storm,3.*small));
 float fine=n(a*2.8+vec3(0.,0.,3.*haze));
 float frost=clamp(.5+.21*cos(b*32.+.8*sin(12.*b))+.16*sin(74.*b+1.3*sin(18.*b))+
   .065*cos(b*222.+thread)+.28*(thread-.5)+.23*(fine-.5)+.29*small+.22*curl+.14*haze,0.,1.);
 vec3 shale=mix(vec3(.014,.024,.044),vec3(.185,.244,.305),frost);
 vec3 ochre=mix(vec3(.074,.029,.018),vec3(.62,.365,.162),frost);
 float honey=.81*bell(b-.19,.154)+.68*bell(b+.305,.11)+.84*bell(b+.72,.09);
 float pearl=.76*bell(b+.06,.139)+.54*bell(b-.45,.08)+.5*bell(b+.45,.05);
 vec3 albedo=mix(shale,ochre,clamp(honey+.21*curl+.12*storm,0.,1.));
 albedo=mix(albedo,vec3(.83,.687,.49)*(.23+.82*frost),pearl);
 albedo=mix(albedo,vec3(.026,.079,.099),smoothstep(.91,1.51,abs(b))*.72);
 return albedo;
}
void main(){
 vec3 L=lightDir(),N=normalize(vec3(p.xy,p.z/(polar*polar))),V=normalize(eye-p);
 vec3 q=normalize(vec3(p.xy,p.z/polar));
 vec3 P=vec3(q.xy,q.z*polar);
 float mu=dot(N,L),incidence=abs(L.z),safe=max(.001,incidence);
 float r=length(P.xy-P.z*L.xy/(L.z<0.?-safe:safe));
 float dr=min(.026,max(.0022,.39*fwidth(r)));
 float tr=.5*exp(-column(r)/safe)+.25*(exp(-column(r+dr)/safe)+exp(-column(r-dr)/safe));
 float shadowing=1.-umbraCast*step(.001,incidence)*step(0.,-L.z*P.z)*(1.-tr);
 float limb=pow(clamp(1.-dot(N,V),0.,1.),3.4);
 vec3 clouds=deck(q);
 float day=pow(max(0.,mu),.77);
 vec3 rgb=clouds*(.02+.085*smoothstep(-.15,.13,mu)+1.28*day*(.066+.934*shadowing));
 rgb+=vec3(.122,.196,.27)*limb*(.1+.46*day)*(.33+.67*shadowing);
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const ringF=shared+`
void main(){
 vec3 L=lightDir(),V=normalize(eye-p);
 float r=length(p.xy),dr=min(.029,max(.00061,.42*fwidth(r)));
 float tau=.46*column(r)+.27*(column(r+dr)+column(r-dr));
 if(tau<.002)discard;
 // Ray/spheroid test in stretched space for the planet's shadow on the rings.
 vec3 U=normalize(vec3(L.xy,L.z/polar));
 float t=max(0.,-dot(p,U));
 float lit=smoothstep(.983,1.016,length(p+t*U));
 float mu=max(.029,abs(V.z)),inc=max(.019,abs(L.z));
 float alpha=min(.987,1.-exp(-tau/mu));
 float brightness=inc/(mu+inc)*(1.-exp(-(1./mu+1./inc)*tau))/max(.012,alpha);
 if(V.z*L.z<0.)brightness*=.23+.92*exp(-tau/inc);
 float grain=1.+.083*cos(r*424.+.6*sin(r*37.))+.047*sin(r*140.);
 vec3 dye=mix(vec3(.33,.4,.49),vec3(.66,.47,.273),smoothstep(1.47,1.76,r));
 dye=mix(dye,vec3(.51,.55,.558),smoothstep(1.82,2.14,r));
 vec3 rgb=dye*(.013+.96*brightness)*(.054+.946*lit)*grain;
 gl_FragColor=vec4(rgb,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function buildUmbraRing(T,spec,star){
 const group=new T.Group(),radius=spec.radius;
 group.position.fromArray(spec.pos);
 const {noon,east,north}=frame(T,spec);
 const rig=new T.Group();rig.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(noon,east,north));group.add(rig);
 const size=2048,data=new Uint8Array(size*4);
 for(let i=0;i<size;i++){
  const c=Math.round(255*Math.min(1,depth(INNER+(OUTER-INNER)*(i+.5)/size)/2.8));
  data.set([c,c,c,255],4*i);
 }
 const map=new T.DataTexture(data,size,1);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
 const sharedUniforms={radius:{value:radius},umbraColumn:{value:map},umbraElevation:{value:0},umbraAzimuth:{value:new T.Vector2(1,0)}};
 const cast={value:1};
 const sphere=new T.SphereGeometry(radius,156,112);
 sphere.rotateX(Math.PI/2);sphere.scale(1,1,POLAR);
 const body=new T.Mesh(sphere,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:globeF,uniforms:{...sharedUniforms,umbraCast:cast}}));
 const ring=new T.Mesh(new T.RingGeometry(radius*INNER,radius*OUTER,320),
   new T.ShaderMaterial({vertexShader:vertex,fragmentShader:ringF,uniforms:sharedUniforms,transparent:true,depthWrite:false,side:T.DoubleSide}));
 ring.material.forceSinglePass=true;
 rig.add(body,ring);
 const live=star.clone().sub(group.position).normalize();
 let mode=null;
 const el=sharedUniforms.umbraElevation,az=sharedUniforms.umbraAzimuth.value;
 function natural(){
  mode=null;cast.value=1;el.value=live.dot(north);
  az.set(live.dot(noon),live.dot(east)).normalize();
 }
 function setMode(next){
  mode=Object.hasOwn(MODES,next)?next:'north';
  el.value=sine(mode);az.set(1,0);cast.value=Number(MODES[mode][2]);
 }
 function read(camera){
  if(!mode)return null;
  const predicted=shadow(el.value);
  const project=arr=>body.localToWorld(new T.Vector3(...arr).multiplyScalar(radius)).project(camera).toArray();
  return {mode,sinElevation:el.value,cast:cast.value,radius,ringMarker:MARK,...predicted,
    projected:project(predicted.point),mirror:project(predicted.point.map((a,i)=>i===2?-a:a)),
    center:project([0,0,0]),eye:body.worldToLocal(camera.position.clone()).divideScalar(radius).toArray(),
    globeVisible:body.visible&&ring.visible,commonProfile:ring.material.uniforms.umbraColumn===body.material.uniforms.umbraColumn};
 }
 natural();
 group.userData.planetBody=body;
 group.userData.umbraRing={setMode,mode:()=>mode,reset:natural,read};
 return {group,body,ring,disposables:[map,body.geometry,body.material,ring.geometry,ring.material],
  update(_,sun){if(sun){live.copy(sun);if(!mode)natural();}}};
}
