import {cloudColor,TAU} from './atmosphere.mjs';
const W=1024,H=512;
let template;
function textureBuffer(){
 const out=new Uint8Array(W*H*4);
 const mer=Array.from({length:W},(_,i)=>[-Math.cos(TAU*(i+.5)/W),Math.sin(TAU*(i+.5)/W)]);
 for(let j=0;j<H;j++){
   const lat=Math.PI*((j+.5)/H-.5),c=Math.cos(lat),s=Math.sin(lat);
   for(let i=0;i<W;i++){
    const rgb=cloudColor(mer[i][0]*c,s,mer[i][1]*c),v=(j*W+i)*4;
    out[v]=Math.round(255*rgb[0]);out[v+1]=Math.round(255*rgb[1]);out[v+2]=Math.round(255*rgb[2]);out[v+3]=255;
   }
 }
 return out;
}
const VERT=`
uniform vec3 uLight;
varying vec2 stampUV;
varying vec3 hullPosition;
varying vec3 bodyLight;
varying vec3 lookDirection;
varying vec3 outsideNormal;
void main(){
 stampUV=uv; hullPosition=normalize(position);
 vec4 world=modelMatrix*vec4(position,1.);
 bodyLight=vec3(dot(normalize(modelMatrix[0].xyz),uLight),dot(normalize(modelMatrix[1].xyz),uLight),dot(normalize(modelMatrix[2].xyz),uLight));
 outsideNormal=normalize(mat3(modelMatrix)*normal);
 lookDirection=cameraPosition-world.xyz;
 gl_Position=projectionMatrix*viewMatrix*world;
}
`;
const FRAG=`
uniform sampler2D uCloud;
uniform vec2 uRingSpan;
varying vec2 stampUV;
varying vec3 hullPosition;
varying vec3 bodyLight;
varying vec3 lookDirection;
varying vec3 outsideNormal;
float ringShade(vec3 p,vec3 l){
 if(uRingSpan.y<=0. || abs(l.y)<.0004)return 1.;
 float t=-p.y/l.y;
 if(t<=0.)return 1.;
 float f=(length((p+l*t).xz)-uRingSpan.x)/uRingSpan.y;
 float band=smoothstep(0.,.05,f)*(1.-smoothstep(.92,1.,f));
 float gaps=smoothstep(.53,.57,f)*(1.-smoothstep(.61,.64,f));
 return 1.-band*(.45+.32*sin(11.*f)*sin(11.*f))*(1.-.9*gaps);
}
void main(){
 vec3 p=normalize(hullPosition),l=normalize(bodyLight);
 float sun=dot(p,l), view=max(0.,dot(normalize(outsideNormal),normalize(lookDirection)));
 float lit=smoothstep(-.24,.21,sun);
 vec3 spectrum=texture2D(uCloud,stampUV).rgb;
 float shade=.050 +( .64*sqrt(max(0.,sun))+.235*lit )*ringShade(p,l);
 vec3 color=spectrum*shade;
 color+=vec3(.097,.088,.057)*pow(1.-view,3.4)*lit;
 color=color*(.83+.17*view);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;

export function makeCrownGlobe(THREE,radius){
 template??=textureBuffer();
 const tex=new THREE.DataTexture(template.slice(),W,H,THREE.RGBAFormat);
 tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=4;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 const material=new THREE.ShaderMaterial({uniforms:{
   uCloud:{value:tex},uLight:{value:new THREE.Vector3(-.65,.36,.70).normalize()},uRingSpan:{value:new THREE.Vector2()},
 },vertexShader:VERT,fragmentShader:FRAG});
 material.addEventListener('dispose',()=>tex.dispose());
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,120,80),material);
 mesh.userData.crownWeather=true;
 return mesh;
}

export function frameCrownOrbit(THREE,stage,originX,originZ){
 const {primary}=stage,dist=primary.position.distanceTo(new THREE.Vector3(originX,0,originZ));
 const offset=new THREE.Vector3(-.035,-.15,-1).setLength(dist);
 primary.position.set(originX+offset.x,offset.y,originZ+offset.z);
 // One tilt for both planet and existing equatorial rings. The northern cap
 // turns toward the ship while keeping the rings recognizable, not hidden.
 primary.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(-.18,.74,.65).normalize());
 primary.rotateY(.28);
 const haze=primary.getObjectByName('grand-orbit-atmosphere');
 // Preserve the stage's normal atmosphere ownership but keep the broad shell
 // out of the crater-free cloud silhouette; the globe retains its own limb.
 if(haze){haze.visible=false;}
}
