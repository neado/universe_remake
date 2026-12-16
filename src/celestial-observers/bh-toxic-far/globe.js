import {frame,MODES} from './model.js';

// One tiny repeatable vector field. Smooth samples provide advection at coarse
// scales; linear mipmaps suppress unresolved fibres in a departing camera.
function turbulence(T){
  const size=256,pixels=new Uint8Array(size*size*4);
  let state=0x5bd24721;
  for(let i=0;i<pixels.length;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    pixels[i]=state>>>24;
  }
  const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.needsUpdate=true;
  return texture;
}

const vertexShader=`
varying vec3 localPoint,localEye;
void main(){
  localPoint=position;
  vec3 offset=cameraPosition-modelMatrix[3].xyz;
  localEye=vec3(dot(modelMatrix[0].xyz,offset),dot(modelMatrix[1].xyz,offset),dot(modelMatrix[2].xyz,offset));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const fragmentShader=`
varying vec3 localPoint,localEye;
uniform sampler2D weather;
uniform float uAmberBand;
float bell(float x,float width){float a=x/width;return exp(-a*a);}
vec4 winds(vec2 p){
  vec2 t=fract(p);t=t*t*(3.-2.*t);
  return texture2D(weather,(floor(p)+t+.5)/256.)-.5;
}
vec2 vortex(vec2 pos, vec2 center, vec2 axes, float turn){
  vec2 v=(pos-center)/axes;
  float theta=turn*exp(-dot(v,v));
  float c=cos(theta),s=sin(theta);
  return center+axes*(mat2(c,s,-s,c)*v);
}
void main(){
  vec3 p=normalize(localPoint);
  float cosView=clamp(dot(p,normalize(localEye-localPoint)),0.,1.);
  // Use a tangent chart limited to the illuminated sector, never a cut
  // through the visible hemisphere or a latitude/longitude polar singularity.
  vec2 q=vec2(p.x,p.y)*(1.+.46*(1.-p.z));
  vec2 w=q;
  // Eddy borders shed wisps at several scales before the clouds are wound
  // into the large-scale circulation. A separate higher deck crosses it.
  w+=.024*winds(w*vec2(8.,14.)+.51).xy;
  w+=.012*winds(w*vec2(18.,34.)+8.2).wz;
  w+=.004*winds(w*vec2(52.,97.)+4.7).yx;
  w+=.002*winds(w*vec2(108.,196.)+.8).xz;
  vec2 v=vortex(w,vec2(.51,.58),vec2(.36,.27),-3.60);
  v=vortex(v,vec2(-.75,-.31),vec2(.32,.19),2.6);
  v=vortex(v,vec2(.32,-.5),vec2(.17,.12),-2.1);
  vec2 adv=v;
  adv+=.11*winds(adv*vec2(4.,6.)+9.4).xy;
  adv+=.041*winds(adv*vec2(11.,21.)-2.87).zw;
  adv+=.013*winds(adv*vec2(38.,57.)).wy;
  adv+=.005*winds(adv*vec2(97.,133.)).xz;
  // Stretch latitude along each side of the asymmetric fork and advect the
  // same streamlines through the rolled-up northern end of the bright front.
  float mid=.043-.10*adv.x+.082*sin(2.6*adv.x+.44);
  float y=adv.y-mid;
  float fan=.053+.66*log(1.+exp(6.3*(adv.x+.24)))/6.3;
  float span=fan*(1.+.22*tanh(10.*y));
  float a=sqrt(y*y+.00036)-span;
  float branch=bell(a,.12)*(.58+.38*smoothstep(-.83,.10,adv.x));
  float under=bell(a+.076,.076)*smoothstep(-.8,.3,adv.x);
  float tongue=bell(y,(.09+.75*fan))*bell(adv.x-.03,.79);
  float bar=bell(adv.y+.68-.24*adv.x,.072)*bell(adv.x+.41,.84);
  float north=bell(adv.y-.74+.09*adv.x,.14);
  float drift=adv.y-.92*span*tanh(4.2*y);
  vec2 streamline=vec2(adv.x,drift);
  vec4 slow=winds(streamline*vec2(3.45,9.2)+2.);
  vec4 roll=winds(streamline*vec2(6.1,27.8)+3.7*slow.x);
  vec4 thread=winds(streamline*vec2(13.,106.)+roll.zy*.53);
  vec4 tendril=winds(streamline*vec2(32.,271.)+.85*thread.zx);
  vec4 scud=winds(streamline*vec2(85.,550.)+.65*tendril.yw);
  float coarse=slow.z+.42*slow.y+.52*roll.x;
  float strands=.5*thread.r+.31*tendril.z+.20*scud.y;
  float fibre=.24*roll.z+.58*strands;
  float overhang=bell(a-.02-.025*roll.x,.036)*(.64+.64*slow.x);
  vec2 haze=w+vec2(0.,.10*sin(w.x*4.4+w.y*2.7)+.24*w.x*w.y);
  vec4 veil=winds(haze*vec2(7.,26.)+12.);
  vec4 tracer=winds(haze*vec2(13.,68.)+veil.zw);
  vec4 flock=winds(haze*vec2(35.,155.)+tracer.xy);
  vec4 tufts=winds(haze*vec2(88.,341.)+flock.yw);
  vec4 mistlet=winds(haze*vec2(235.,652.)+tufts.yz);
  float jet=.29*veil.w+.23*tracer.y+.23*flock.y+.18*tufts.x+.13*mistlet.w;
  float wisps=smoothstep(.03,.30,abs(jet+.10*veil.x));
  float wide=.53-.345*tongue+.17*branch-.14*under+.15*bar+.18*north+.19*coarse+.25*jet;
  float fine=.28*branch+.25*overhang-.20*under-.05+fibre*(.93+.68*branch)+.39*jet+.14*wisps;
  float shade=clamp(wide+.50*fine+.08*wisps,0.,1.);
  vec3 c=mix(vec3(.047,.032,.042),vec3(.29,.142,.043),smoothstep(.02,.47,shade));
  c=mix(c,vec3(.54,.332,.103),smoothstep(.39,.69,shade));
  c=mix(c,vec3(.77,.654,.43),smoothstep(.62,1.,shade));
  // This is a synthetic contrast experiment, NOT a radiative transfer
  // inversion. Keep the transfer, light and camera identical in both views.
  if(uAmberBand>.5){
    float response=uAmberBand<1.5?wide+.17*fine:.50+.38*(wide-.50)+1.14*fine;
    c=vec3(clamp(response,.043,.96));
  }
  float phase=smoothstep(-.11,.115,p.z);
  float twilight=pow(max(.001,(p.z+.11)/1.11),.49)*phase;
  float falloff=.42+.58*sqrt(cosView);
  vec3 mist=uAmberBand<.5?vec3(.94,.78,.49):vec3(.82);
  c=mix(c,mist, .23*pow(1.-cosView,2.5));
  c*=twilight*falloff*1.15;
  c+=mist*.017*phase*pow(1.-cosView,5.);
  c+=vec3(.002,.0025,.004)*(1.-phase);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function buildAmber(T,spec,star){
  const flow=turbulence(T),group=new T.Group(),axes=new T.Matrix4();
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{uAmberBand:{value:0},weather:{value:flow}},
  });
  const body=new T.Mesh(new T.SphereGeometry(spec.radius,144,92),material);
  body.name='bh-toxic-far:forked-cloud-deck';
  group.position.set(...spec.pos);group.add(body);group.userData.planetBody=body;
  let mode='amber';
  group.userData.amberClouds={
    body,get mode(){return mode;},
    setMode(next){
      if(!Object.hasOwn(MODES,next))return false;
      mode=next;material.uniforms.uAmberBand.value=MODES[next][2];return true;
    },
  };
  const update=(_elapsed,direction)=>{
    const {x,north,z}=frame(T,direction);
    body.quaternion.setFromRotationMatrix(axes.makeBasis(x,north,z));
  };
  update(0,star.clone().sub(group.position));
  return {group,update,disposables:[flow]};
}
