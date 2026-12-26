import * as THREE from 'three';
import { createFlypastCraftGeometry } from './flypast-craft.js';

// Small craft need a readable underside even in scenes without a key light.
// The rim and lit hemisphere turn with the local star, not the camera.
const solidVertex = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vAlbedo, vNormal, vEye, vLocal;
  void main(){
    vLocal = position;
    vec4 p = modelMatrix * instanceMatrix * vec4(position,1.);
    vAlbedo = color * instanceColor;
    mat3 m = mat3(instanceMatrix);
    vec3 scale2 = vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    vNormal = normalize(m * (normal / max(scale2,vec3(1.e-8))));
    vEye = cameraPosition-p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
    #include <logdepthbuf_vertex>
  }`;
const solidFragment = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec3 sun;
  varying vec3 vAlbedo, vNormal, vEye, vLocal;
  float hashRock(vec3 p) {
    p=fract(p*.1031);
    p+=dot(p,p.zyx+31.32);
    return fract((p.x+p.y)*p.z);
  }
  float vein(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    vec2 w=mix(vec2(hashRock(i),hashRock(i+vec3(0,0,1))),
               vec2(hashRock(i+vec3(1,0,0)),hashRock(i+vec3(1,0,1))),f.x);
    vec2 e=mix(vec2(hashRock(i+vec3(0,1,0)),hashRock(i+vec3(0,1,1))),
               vec2(hashRock(i+vec3(1,1,0)),hashRock(i+1.)),f.x);
    vec2 a=mix(w,e,f.y);
    return mix(a.x,a.y,f.z);
  }
  void main() {
    #include <logdepthbuf_fragment>
    vec3 eye = normalize(vEye), n = normalize(vNormal);
    if(!gl_FrontFacing) n=-n;
    float rim = pow(1.-clamp(dot(n,eye),0.,1.),3.);
    float incidence = max(dot(n,sun),0.);
    float glint = pow(max(dot(normalize(eye+sun),n),0.),27.);
    vec3 c = vAlbedo * (vec3(.14,.19,.29) + vec3(1.22,1.10,.96)*incidence);
    c += vec3(.66,.85,1.)*rim*.34 + glint*vec3(.8,.72,.62);
    #ifdef ARRAY_WING
      float windowMask = smoothstep(.25,.52,vAlbedo.g-vAlbedo.r);
      c += vAlbedo * (.24 + 2.1*windowMask);
      c += vec3(.9,.64,.32)*rim*.16;
    #elif defined(CABIN)
      vec2 panel=abs(vLocal.xz);
      float shell=smoothstep(.17,.36,panel.x);
      float line=abs(fract(9.*panel.x+sin(vLocal.z*5.)*.28)-.5);
      c *= 1.-shell*(1.-smoothstep(.006,.012+fwidth(line),line))*.46;
      float band=abs(vLocal.z-.29*panel.x-.64*panel.x*panel.x+.24);
      c=mix(c,vec3(.026,.058,.082),shell*(1.-smoothstep(.029,.034,band)));
      c+=vec3(.2,.93,1.)*shell*(1.-smoothstep(.002,.008,band));
      c += vAlbedo * (.12+2.75*smoothstep(.24,.57,vAlbedo.g-vAlbedo.r));
    #else
      // Object-space veins stay fixed on a tumbling fragment. Fade fine
      // grains as the pixel footprint grows to keep distant chips stable.
      vec3 p=vLocal*3.6;
      float lod=1.-smoothstep(.012,.083,length(fwidth(vLocal)));
      float base=vein(p);
      float ridge=vein(p*3.1+base*1.8);
      float chip=vein(p*10.5+ridge*1.7);
      float grain=vein(p*37.+base);
      float relief=.39*base+.29*ridge+.19*chip+.13*grain;
      float crack=abs(ridge-.43+.25*(base-.5)+.09*(chip-.5));
      float shade=mix(.8,smoothstep(.003,.043,crack),lod);
      float frost=smoothstep(.46,.68,relief);
      float edge=clamp((dFdx(relief)-dFdy(relief))*3.8,-.44,.62);
      c *= (.21+.83*frost+.32*chip+edge*lod)*(.43+.57*shade);
      c += vAlbedo * (.075+.37*incidence)*frost*grain*lod;
    #endif
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function breccia() {
  const rock = new THREE.IcosahedronGeometry(1,4);
  const pos = rock.attributes.position, colors = [];
  // Deform shared corners identically so separate facets still meet.
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const r=.96+.116*Math.sin(6*x+2*y)*Math.cos(5*z-y)+.078*Math.sin(9*y+x)
      +.046*Math.sin(y*19-x*3)*Math.cos(z*12);
    pos.setXYZ(i,x*r*1.14,y*r,z*r);
    const seam=.58+.32*Math.sin(y*16+z*3+x*5);
    colors.push(seam,seam,seam);
  }
  rock.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  rock.computeVertexNormals();
  const n=rock.attributes.normal;
  const normal=new THREE.Vector3();
  for(let i=0;i<n.count;i++){
    normal.fromBufferAttribute(n,i).multiplyScalar(.44);
    normal.x+=pos.getX(i)*.52;normal.y+=pos.getY(i)*.66;normal.z+=pos.getZ(i)*.66;
    normal.normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return rock;
}

export function solidBatch(craft,count,sun,wing=null) {
  const mat=new THREE.ShaderMaterial({
    vertexColors:true, side:THREE.DoubleSide,
    defines:wing?{ARRAY_WING:1}:craft?{CABIN:1}:{},uniforms:{sun:{value:sun}},
    vertexShader:solidVertex, fragmentShader:solidFragment,
  });
  return new THREE.InstancedMesh(wing ?? (craft ? createFlypastCraftGeometry() : breccia()),mat,count);
}

// Local X follows a field line. Local Y is a thin luminous sheet. The two
// offset filaments and the central fold have independent flow velocities.
export function filamentBatch(count,time,passage) {
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    blending:THREE.AdditiveBlending,
    uniforms:{time, bend:{value:passage?.bend ?? .46}, drift:{value:passage?.drift ?? 1},
      pulse:{value:passage?.pulse ?? 0}},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 coord;
      varying vec3 tint;
      uniform float bend;
      void main(){
        coord=uv;
        tint=instanceColor;
        float x=position.x;
        vec3 p=vec3(x,position.y+bend*(1.-x*x),.11*sin(x*4.));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 coord;
      varying vec3 tint;
      uniform float time, drift, pulse;
      void main(){
        #include <logdepthbuf_fragment>
        float x=coord.x, y=coord.y-.5;
        float phase=x*12.-time*1.65*drift;
        float fold=y+.045*sin(phase);
        float feather=max(.003,fwidth(fold));
        float spine=1.-smoothstep(.0,.009+feather,abs(fold));
        float flow=.62+.38*sin(phase*.8+sin(phase*1.9));
        float outer=abs(y-.13*sin(x*9.+time*.42));
        float v=.48*spine + .17*exp(-abs(fold)*23.) + .24*flow*exp(-outer*56.);
        v+=.105*exp(-abs(y)*6.)*(.7+.3*sin(phase*5.+y*3.));
        if(pulse>0.){
          float braid=y-.078*cos(phase*.73+y*1.3);
          float knot=.5+.5*cos(phase*.55-time*pulse*3.2);
          float thread=exp(-abs(braid)*41.);
          v+=thread*(.09+.31*knot*knot)+.072*exp(-abs(braid)*8.)*knot;
          v*=1.04+.38*knot;
        }
        float envelope=smoothstep(0.,.28,x)*smoothstep(0.,.28,1.-x);
        gl_FragColor=vec4(tint,envelope*v);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(2,1,28,1),mat,count);
}

// Dust and twin engine trails use one depth-tested draw call. Velocities are
// measured in the local orbital frame, so a stationary ship sees no streaks.
export function trailBatch(capacity) {
  const geometry=new THREE.BufferGeometry();
  for(const name of ['position','color']) {
    geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(capacity*6),3)
      .setUsage(THREE.DynamicDrawUsage));
  }
  return new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,vertexColors:true,
    toneMapped:false,
  }));
}
