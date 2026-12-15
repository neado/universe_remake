import * as THREE from 'three';
import { light } from './wild-streams.js';

const wind = {
  geyser: `
    float u=fract(seed.x+t*(.14+.089*seed.w));
    float jet=floor(seed.w*9.);
    float angle=jet*2.4;
    float reach=(.53+.47*fract(5.22*jet))*(1.+burst*.58);
    float h=u*reach*1.41;
    float bend=(.75+sin(angle*3.)*.19);
    vec3 p=vec3(.34,.58,.74)*44.;
    p+=vec3(.34,.58,.74)*h*43.;
    p+=vec3(cos(angle),sin(angle),0.)*(2.+h*12.);
    p+=vec3(cos(a),sin(a),sin(a*5.))*(.28+u*7.)*w;
    p.x+=u*u*bend*12.;
    strength=(1.-u)*(.25+.34*burst);
    size=.09+.68*pow(w,2.);
    color=mix(vec3(.14,.64,1.),vec3(.94,1.12,1.4),seed.w);`,
  eruption: `
    float u=fract(seed.x+t*(.12+.14*seed.w));
    vec3 axis=normalize(vec3(.34,.58,.74));
    vec3 tangent=normalize(cross(axis,vec3(0.,0.,1.)));
    vec3 radial=tangent*cos(a)+cross(axis,tangent)*sin(a);
    float h=sin(3.141593*u)*(.5+.55*seed.w)*(17.+14.*burst);
    vec3 p=axis*(45.+h-7.*u*u)+radial*(.42+u*23.)*(.3+.7*w);
    strength=pow(1.-u,.7)*(.41+.3*burst);
    size=.072+.51*pow(seed.w,2.);
    color=mix(vec3(1.4,.91,.41),hot,clamp(u*2.1,0.,1.));`,
  arches: `
    float u=fract(seed.x+t*.115);
    float loop=floor(seed.w*5.);
    float span=(9.+loop*1.7)*(.61+w*.45);
    float height=(.73+.29*w)*(14.+burst*11.+3.*cos(loop*7.3+t*.21));
    float phase=u*3.141593;
    vec3 p=vec3(40.+height*sin(phase),span*cos(phase)+sin(phase*2.)*2.,0.);
    p.xy=rot(loop==0.?2.32:loop==1.?.39:loop==2.?2.13:loop==3.?-1.31:-2.61)*p.xy;
    p.z+=sin(loop*2.6)*12.+6.*w;
    p+=vec3(sin(a),cos(a),sin(a*3.))*(.29+w*.92);
    strength=(.37+.53*burst)*(1.-.7*w);
    size=.2+.59*pow(w,2.);
    color=vec3(1.24,.23+.51*w,.039);`,
  rings: `
    float r=innerR+(outerR-innerR)*seed.x;
    float angle=a+t*.066*pow(innerR/r,1.5);
    vec3 p=basis*vec3(cos(angle)*r,sin(angle)*r,(w-.5)*2.1);
    strength=(.28+.74*seed.w)*smoothstep(.038,.055,abs(seed.x-.57))*(.76+burst*.57);
    size=.028+.21*pow(seed.w,3.);
    color=mix(vec3(.64,.8,1.),hot,w);`,
  sodium: `
    float u=fract(seed.x+t*(.043+.06*seed.w));
    vec3 p=-sun*176.*u+vec3(34.,12.,29.);
    p+=vec3(sin(a),cos(a),sin(3.*a))*w*(12.+u*21.);
    strength=(1.-u)*(.089+.22*burst);
    size=.12+.94*seed.w;
    color=vec3(1.23,.63,.037);`,
  storm: `
    float u=seed.x;
    float r=1.8+u*14.;
    float angle=a+t*.49*(1.28-u)+7.*u;
    vec3 p=vec3(-9.+cos(angle)*r,2.+sin(angle)*r*.72,46.+4.*w);
    p=normalize(p)*(46.1+pow(w,5.)*(1.4+1.6*burst));
    strength=(1.-u)*(.043+.061*burst);
    size=.055+.42*pow(seed.w,3.);
    color=hot;`,
};

export function particles(mode,body,uniforms,random,extra={}) {
  const count=mode==='arches'||mode==='rings'?33500:18400;
  const geo=new THREE.BufferGeometry();
  const attr=new Float32Array(4*count);
  for(let i=0;i<attr.length;i++)attr[i]=random();
  geo.setAttribute('seed',new THREE.BufferAttribute(attr,4));
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
  const points=new THREE.Points(geo,new THREE.ShaderMaterial({
    ...light,uniforms:{...uniforms,...extra},
    vertexShader:`
      uniform vec2 pixels;
      uniform float seconds, flash, innerR, outerR;
      uniform mat3 basis;
      uniform vec3 hot,sun;
      varying vec3 c;
      attribute vec4 seed;
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float a=seed.y*6.2831853,w=seed.z,t=seconds,burst=flash;
        float size,strength;
        vec3 color;
        ${wind[mode]}
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float pixelSize=size*projectionMatrix[1].y*pixels.y/max(.12,-mv.z);
        gl_PointSize=clamp(pixelSize,1.,95.);
        c=color*strength*min(1.,pixelSize*pixelSize)*smoothstep(.8,5.,-mv.z);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 c;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        gl_FragColor=vec4(c,exp(-dot(p,p)*4.6)*(1.-smoothstep(.6,1.,length(p))));
      }`,
  }));
  points.frustumCulled=false;
  points.position.copy(body.center);
  return points;
}

export function addPlanetRing(group,body,uniforms,effect,random) {
  const vertical=effect==='vertical';
  const axis=vertical?new THREE.Vector3(.95,.13,.27):new THREE.Vector3(-.21,.94,-.17);
  const tilt=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),axis.normalize());
  const span={innerR:{value:body.radius*1.28},outerR:{value:body.radius*2.35},
    basis:{value:new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(tilt))}};
  const disk=new THREE.Mesh(new THREE.RingGeometry(span.innerR.value,span.outerR.value,256),new THREE.ShaderMaterial({
    ...light,blending:THREE.NormalBlending,uniforms:{...uniforms,...span,vertical:{value:vertical}},
    vertexShader:`varying vec2 loc; varying float depth;
      void main(){
        loc=position.xy;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        depth=-mv.z;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float innerR,outerR,flash;
      uniform bool vertical;
      uniform sampler2D field;
      uniform vec3 hot;
      varying vec2 loc;
      varying float depth;
      void main(){
        float u=(length(loc)-innerR)/(outerR-innerR);
        vec3 line=texture2D(field,vec2(u*1.2,.145)).rgb;
        float fine=texture2D(field,vec2(u*4.1,.513)).r;
        float gap=smoothstep(.038,.044,abs(u-.57))*smoothstep(.006,.011,abs(u-.86));
        float lanes=vertical ? pow(.5+.5*sin(69.*u+line.b*.64),6.) : .68+.28*sin(u*17.);
        float a=gap*(.4+.55*line.g+.31*fine)*lanes*smoothstep(.2,12.,depth);
        gl_FragColor=vec4(hot*(.42+.55*line.r+.25*fine+.21*flash),a);
      }`,
  }));
  disk.position.copy(body.center);
  disk.quaternion.copy(tilt);
  group.add(disk,particles('rings',body,uniforms,random,span));
}
