import * as THREE from 'three';
import { IO_PELE, IO_RADIUS_KM, ioDirection } from './io-natural-surface.js';

// One shell for the observed umbrella morphology, not a live eruption map.
const SLICES = 44;
const STEPS = 26;
export function createIoPelePlume(radius, sunUniform) {
  const direction=new THREE.Vector3(...ioDirection(IO_PELE));
  const e=new THREE.Vector3(0,1,0).cross(direction).normalize();
  const n=direction.clone().cross(e);
  const positions=[],coords=[],indices=[];
  const h=IO_PELE.plumeHeightKm/IO_RADIUS_KM, lateral=IO_PELE.falloutRadiusKm/IO_RADIUS_KM;
  const bearing=new THREE.Vector3(),point=new THREE.Vector3();
  for(let y=0;y<=STEPS;y++){
    const t=y/STEPS;
    for(let j=0;j<=SLICES;j++){
      const a=2*Math.PI*j/SLICES;
      const density=1+.045*Math.sin(5*a+.35)+.025*Math.cos(8*a-.4);
      const spread=lateral*t*density;
      bearing.copy(e).multiplyScalar(Math.cos(a)).addScaledVector(n,Math.sin(a));
      const extent=1+4*h*t*(1-t)*(1+.045*Math.sin(3*a+1.1));
      point.copy(direction).multiplyScalar(Math.cos(spread))
        .addScaledVector(bearing,Math.sin(spread)).multiplyScalar(extent*radius);
      positions.push(point.x,point.y,point.z);
      coords.push(j/SLICES,t);
      if(y<STEPS&&j<SLICES){
        const a0=y*(SLICES+1)+j,b=a0+SLICES+1;
        indices.push(a0,b,a0+1,b,b+1,a0+1);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  geometry.setIndex(indices);
  const t={value:0};
  const material=new THREE.ShaderMaterial({
    uniforms:{uRadius:{value:radius},uTime:t,uLight:sunUniform??{value:new THREE.Vector3(1,0,0)}},
    vertexShader:/* glsl */ `
      uniform float uRadius;
      varying vec2 vUv; varying vec3 vRadial; varying vec3 vEye;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.);
        mat3 orientation=mat3(modelMatrix);
        vRadial=orientation*(position/uRadius)/max(length(orientation[0]),.0001);
        vEye=normalize(cameraPosition-wp.xyz);
        vUv=uv;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:/* glsl */ `
      uniform float uTime;
      uniform vec3 uLight;
      varying vec2 vUv; varying vec3 vRadial; varying vec3 vEye;
      void main(){
        vec3 L=normalize(uLight);
        float hit=-dot(vRadial,L);
        float b2=max(0.,dot(vRadial,vRadial)-hit*hit);
        float sun=hit>0. ? smoothstep(.986,1.012,sqrt(b2)) : 1.;
        float a=vUv.x*6.2831853;
        float r=vUv.y;
        float fade=smoothstep(.055,.25,r)*(1.-smoothstep(.52,1.,r));
        float local=a+.22*sin(5.*a+r*8.)+.13*cos(3.*a-r*12.);
        float strands=.56+.12*sin(7.*local+r*23.)+.09*cos(21.*local-35.*r+uTime*.68)
                         +.049*sin(37.*a+46.*r-uTime*.42);
        float scatter=.52+.48*pow(max(0.,dot(-L,normalize(vEye))),2.);
        float opacity=clamp(.45*fade*strands*scatter*sun,0.,.23);
        if(opacity<.002) discard;
        gl_FragColor=vec4(mix(vec3(.35,.47,.60),vec3(.61,.72,.77),fade),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent:true, side:THREE.DoubleSide, depthWrite:false, forceSinglePass:true,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='io-pele-ballistic-canopy';
  return {mesh,update(time,reduced){ if (!reduced && Number.isFinite(time)) t.value=time; }};
}
