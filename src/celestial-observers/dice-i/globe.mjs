import { POLE, surface, limit } from './model.mjs';
let cache;
const W=768,H=384;
function bake(){
 const data=new Uint8Array(W*H*4), normals=new Uint8Array(data.length), height=new Float32Array(W*H);
 const xs=Array.from({length:W},(_,i)=>[-Math.cos((i+.5)*Math.PI*2/W),Math.sin((i+.5)*Math.PI*2/W)]);
 for(let j=0;j<H;j++){const lat=Math.PI*((j+.5)/H-.5),s=Math.sin(lat),c=Math.cos(lat);
  for(let i=0;i<W;i++){const n=j*W+i,p=surface(xs[i][0]*c,s,xs[i][1]*c);height[n]=p.height;
   for(let k=0;k<3;k++)data[n*4+k]=Math.round(p.rgb[k]*255);
   data[n*4+3]=255;
  }
 }
 const cell=(j,i)=>height[limit(j,0,H-1)*W+(i+W)%W];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const a=(cell(j,i-1)-cell(j,i+1))*W/(4*Math.PI*Math.max(.045,Math.sin((j+.5)*Math.PI/H)));
  const b=(cell(j-1,i)-cell(j+1,i))*H/(2*Math.PI),l=Math.hypot(a,b,1),n=(j*W+i)*4;
  normals[n]=Math.round(127.5*(1+a/l));normals[n+1]=Math.round(127.5*(1+b/l));
  normals[n+2]=Math.round(127.5*(1+1/l));normals[n+3]=255;
 }
 return [data,normals];
}
export function createRelayMoon(THREE,radius){
 const mk=(p,space)=>{
  const t=new THREE.DataTexture(p.slice(),W,H,THREE.RGBAFormat);
  t.colorSpace=space;t.wrapS=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  return t;
 };
 const [a,n]=cache??=bake();
 const map=mk(a,THREE.SRGBColorSpace),normalMap=mk(n,THREE.NoColorSpace);
 const m=new THREE.MeshStandardMaterial({map,normalMap,roughness:1,metalness:0,envMapIntensity:0});
 m.normalScale.setScalar(.91);
 const geometry=new THREE.SphereGeometry(radius,144,96);
 const coords=geometry.attributes.position;
 for(let i=0;i<coords.count;i++){
   const x=coords.getX(i), y=coords.getY(i), z=coords.getZ(i);
   // A bounded visible relief displacement, not a change to the collision sphere.
   const height=limit(surface(x/radius,y/radius,z/radius).height,-.022,.027);
   coords.setXYZ(i,x*(1+height),y*(1+height),z*(1+height));
 }
 geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,m);
 mesh.userData.relayPolar=true;
 m.addEventListener('dispose',()=>{map.dispose();normalMap.dispose();});
 return mesh;
}
export function composeRelayMoon(THREE,stage,originX,originZ,aspect){
 const {primary,group}=stage, d=primary.position.distanceTo(new THREE.Vector3(originX,0,originZ));
 const shift=new THREE.Vector3(.10,-.09,-1).setLength(d);
 primary.position.set(originX+shift.x,shift.y,originZ+shift.z);
 primary.quaternion.setFromUnitVectors(new THREE.Vector3(...POLE),new THREE.Vector3(-.22,.18,.955).normalize());
 const companion=group.getObjectByName('grand-orbit-parent:dyson-ice-outpost'),frame=stage.frameParent;
 if(companion&&frame){
  companion.scale.setScalar(.37);
  const origin=new THREE.Vector3(originX,0,originZ);
  stage.frameParent=ratio=>{
   frame(ratio);
   const wide=THREE.MathUtils.smoothstep(ratio,.60,1.40),d=companion.position.distanceTo(origin);
   companion.position.x-=d*(.34+.33*wide);companion.position.y+=d*(.17+.06*wide);
  };
  stage.frameParent(aspect);
 }
}
