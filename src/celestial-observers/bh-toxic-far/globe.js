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
  // NASA 拂晓号 Akatsuki 巨型行星“Y”字暗紫外吸收波（强化正视黄金昼面弧形对比度！）+ 万公里弓形重力驻波 + 双极云领
  float yFork=exp(-pow((abs(adv.y)-0.13-0.56*smoothstep(-0.58,0.62,adv.x))/0.135,2.0))*smoothstep(-0.74,0.52,adv.x);
  float yStem=exp(-pow(adv.y/0.145,2.0))*(1.-smoothstep(-0.16,0.34,adv.x));
  float yAbsorb=clamp((yFork*0.98+yStem*0.90)*(0.68+0.32*smoothstep(-0.25,0.35,coarse)),0.,1.);
  // 拂晓号 10,000 km 级横跨半球的超级弓形大气驻波（Giant Stationary Bow Wave）+ 细腻平行重力波涟漪
  float bowArch=adv.x+0.12-0.46*adv.y*adv.y;
  float giantBow=exp(-pow(bowArch/0.072,2.0))*exp(-pow(adv.y/0.78,2.0));
  float bowRipples=sin(bowArch*56.0+slow.x*4.5)*exp(-pow(bowArch/0.26,2.0))*exp(-pow(adv.y/0.72,2.0))*0.078;
  // 极区双极高速亮云领（Polar Collar）与深暗极涡
  float polarCollar=exp(-pow((abs(p.y)-0.78)/0.075,2.0))*(0.68+0.32*smoothstep(-0.2,0.3,jet));
  float polarCap=smoothstep(0.84,0.98,abs(p.y));

  float smoothCloud=clamp(0.56+(wide-0.50)*0.66+fine*0.42+wisps*0.20-yAbsorb*0.62+giantBow*0.36+bowRipples*1.25+polarCollar*0.26-polarCap*0.30,0.,1.);
  // 极具纵深层次的卡西尼土卫六 × 金星紫外焦糖蜜糖琥珀色板（深邃焦糖紫褐 Y-波槽 <-> 璀璨蜜糖金云流 <-> 奶白高空卷云峰）
  vec3 c=mix(vec3(.13,.06,.025),vec3(.52,.28,.09),smoothstep(.04,.46,smoothCloud));
  c=mix(c,vec3(.88,.63,.24),smoothstep(.38,.78,smoothCloud));
  c=mix(c,vec3(.98,.91,.68),smoothstep(.70,1.0,smoothCloud+0.12*wisps+0.10*giantBow));
  // 强化巨型 Y-吸收波的暗焦糖—紫褐光化学色差，一眼分辨与旧版代差！
  c=mix(c,vec3(.22,.10,.085),yAbsorb*0.58);
  c*=.88+.22*smoothstep(-.22,.28,fibre+wisps*.40+giantBow*.30);
  if(uAmberBand>.5){
    float response=uAmberBand<1.5?wide+.17*fine:.50+.38*(wide-.50)+1.14*fine;
    c=vec3(clamp(response,.043,.96));
  }
  float phase=smoothstep(-.16,.14,p.z);
  float twilight=pow(max(.001,(p.z+.16)/1.16),.56)*phase;
  float falloff=.54+.46*sqrt(cosView);
  // 卡西尼号土卫六巅峰级冷暖双层大气奇观：温润金琥珀主云盖外缘浮起一圈晶莹空灵的冷冰蓝光化学独立薄霾（Detached Blue Haze）！
  float limb=pow(1.-cosView,2.4);
  float detachedHaze=pow(1.-cosView,3.4);
  vec3 warmMist=uAmberBand<.5?vec3(.96,.76,.44):vec3(.82);
  vec3 blueDetached=uAmberBand<.5?vec3(.34,.68,.98):vec3(.82);
  c=mix(c,warmMist,.16*limb+.015);
  c*=twilight*falloff*1.20;
  // 外缘独立冷蓝光化学散射光环（昼面边缘呈晶莹天蓝、晨昏过渡带泛青紫、夜缘微光流淌！）
  float twilightBand=exp(-pow((p.z+0.02)/0.22,2.0));
  c+=mix(warmMist*0.24,blueDetached*0.66,smoothstep(0.12,0.85,detachedHaze+0.35*twilightBand))*phase*detachedHaze*0.86;
  c+=blueDetached*0.20*twilightBand*pow(1.-cosView,2.2);
  // 克制深邃的夜面云隙深层高压热辐射微辉（金星 2.3um 穿透云缝感，微暗琥珀红脉动，不刺眼成亮带）
  float cloudGap=smoothstep(0.30,0.82,0.58-smoothCloud+0.20*yAbsorb+0.24*abs(fibre));
  float nightVis=1.-smoothstep(-0.26,0.06,p.z);
  vec3 deepThermal=mix(vec3(.42,.07,.01),vec3(.78,.24,.035),smoothstep(0.35,0.92,cloudGap));
  c+=deepThermal*pow(cloudGap,1.75)*nightVis*(0.35+0.65*cosView)*0.26;
  c+=vec3(.012,.024,.046)*(1.-phase)*(.25+.75*limb);
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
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
