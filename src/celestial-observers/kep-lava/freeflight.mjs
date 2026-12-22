import * as T from 'three';
import {F,R,U,stratigraphy} from './terrain.mjs';
import {levels,stoneVertex,stoneFragment,meltVertex,meltFragment} from './native.mjs';
export const isSkylight=(system,id)=>system==='kepler-oceanica' && id==='kep-lava';
export const skylightTag='熔管塌陷天窗 · 熔面与岸阶';

// Same analytic radial field as the survey, evaluated only on a fixed coarse globe.
// The immutable default pool is a child of the low shell: the survey can hide
// and restore both at once via its existing planetBody ownership boundary.
export function makeSkylightGlobe(system,spec,star){
  if(!isSkylight(system,spec?.id)||!star?.isVector3||!Array.isArray(spec.pos)||
     spec.pos.length!==3||!spec.pos.every(Number.isFinite)||!(spec.radius>0)||!Number.isFinite(spec.radius))return null;
  const r=spec.radius,root=new T.Group();root.position.fromArray(spec.pos);
  const sun=star.clone().sub(root.position).normalize();
  const geo=new T.SphereGeometry(1,110,49),pos=geo.attributes.position,alt=new Float32Array(pos.count);
  const v=new T.Vector3(),sm=T.MathUtils.smoothstep;
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();
    const a=Math.atan2(v.dot(R),v.dot(F)), b=Math.asin(T.MathUtils.clamp(v.dot(U),-1,1));
    const h=stratigraphy(a,b)*sm(Math.cos(b),.005,.27)*sm(Math.PI-Math.abs(a),0,.35);
    alt[i]=h;v.multiplyScalar(r*(1+h));pos.setXYZ(i,v.x,v.y,v.z);
  }
  geo.setAttribute('altitude',new T.BufferAttribute(alt,1));geo.computeVertexNormals();geo.computeBoundingSphere();
  const shell=new T.Mesh(geo,new T.ShaderMaterial({vertexShader:stoneVertex,fragmentShader:stoneFragment,side:T.DoubleSide,uniforms:{sun:{value:sun}}}));
  const pool=new T.Mesh(new T.SphereGeometry(r,88,48),new T.ShaderMaterial({vertexShader:meltVertex,fragmentShader:meltFragment,
    uniforms:{axisF:{value:F},axisR:{value:R},axisU:{value:U}}}));
  pool.scale.setScalar(levels[0]);shell.name='Kepler skylight free-flight crust';pool.name='Kepler free-flight high reservoir';
  shell.add(pool);root.add(shell);root.userData.planetBody=shell;root.userData.sunDir=sun;
  root.userData.fixedSun=Boolean(spec.planetStarPos);
  return root;
}
