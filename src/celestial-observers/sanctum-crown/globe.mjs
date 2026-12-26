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
float scHash(vec3 p){
 p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
float scNoise(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(scHash(i),scHash(i+vec3(1,0,0)),f.x),mix(scHash(i+vec3(0,1,0)),scHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(scHash(i+vec3(0,0,1)),scHash(i+vec3(1,0,1)),f.x),mix(scHash(i+vec3(0,1,1)),scHash(i+1.),f.x),f.y),f.z);
}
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
 // 叠加无接缝 3D 丝绸珠白香槟涡旋云流与翡翠极涡，呼应苍穹白玉星门
 float shear=scNoise(p*vec3(8.,22.,8.))-.5;
 float curl=scNoise(p*vec3(22.,58.,22.)+shear*2.6)-.5;
 float silk=scNoise(p*vec3(54.,132.,54.)+curl*2.2)-.5;
 vec2 warpedUV=stampUV+vec2(shear*.020+curl*.007,curl*.008);
 vec3 baseTex=texture2D(uCloud,warpedUV).rgb;
 float band=sin((p.y+shear*.09+curl*.03)*28.)*.5+.5;
 vec3 champagne=mix(vec3(.52,.36,.20),vec3(.96,.92,.82),smoothstep(.15,.88,band+curl*.45+silk*.25));
 vec3 spectrum=mix(baseTex,champagne,.52);
 float polar=smoothstep(.76,.95,abs(p.y)+shear*.06);
 spectrum=mix(spectrum,vec3(.24,.48,.52),polar*.62);
 spectrum*=0.88+0.24*smoothstep(-.22,.28,silk+curl*.5);
 float shade=.034+( .96*pow(max(0.,sun),.78)+.16*lit )*ringShade(p,l);
 vec3 color=spectrum*shade;
 color+=vec3(.95,.82,.58)*pow(1.-view,3.1)*(.08+.62*lit)*.42;
 color+=vec3(.38,.74,.86)*pow(1.-view,3.6)*polar*.26;
 color=color*(.88+.12*view);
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
