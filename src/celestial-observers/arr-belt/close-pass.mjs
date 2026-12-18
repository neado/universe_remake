// One repeating close-pass fragment, not a camera-following clearance mask.
import * as T from 'three';
export const CLOSE_INDEX=12;
const expected=new T.Vector3(1636.57675,26.84067,440.28317);
// Transform the sample's local illumination into the inertial game frame once.
const key=new T.Vector3(-.71,.72,.45).normalize().applyEuler(new T.Euler(-.10,.45,-.19,'YXZ'));
function rubble(){
 const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=1+.07*Math.sin(3*x+4*z)*Math.cos(4*y-x)+.035*Math.cos(8*x-5*y+2*z);
  const edge=Math.min(1,.78/Math.max(.001,.65*x-.55*y+.52*z),.86/Math.max(.001,-.53*x+.77*y-.28*z));
  p.setXYZ(i,(x*r+.12*y)*edge,y*.77*r*edge,z*.87*r*edge);
 }
 g.computeVertexNormals();return g;
}
function finish(){
 return new T.ShaderMaterial({name:'Quarry · chipped rind, common light',uniforms:{key:{value:key.clone()}},
 vertexShader:`#include <common>
 varying vec3 P,N;void main(){vec4 b=vec4(position,1.);vec3 n=normal;
 #ifdef USE_INSTANCING
 b=instanceMatrix*b;mat3 inst=mat3(instanceMatrix);
 n=inst*(n/vec3(dot(inst[0],inst[0]),dot(inst[1],inst[1]),dot(inst[2],inst[2])));
 #endif
 P=position;N=inverseTransformDirection(normalMatrix*n,viewMatrix);gl_Position=projectionMatrix*modelViewMatrix*b;}`,
 fragmentShader:`varying vec3 P,N;uniform vec3 key;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec2 p=P.xy+vec2(.26,.39)*P.z;float bed=.65*field(p*3.2)+.35*field(P.zy*4.+.7),chip=field(p*14.+bed),dust=field(p*73.);
 float crack=(1.-smoothstep(.006,.042,abs(bed+.25*chip-.64)))*smoothstep(.41,.67,chip);
 vec3 rock=mix(vec3(.04,.026,.019),vec3(.218,.119,.067),smoothstep(.33,.86,bed+.15*(chip-.5)));
 rock*=(.82+.24*chip+.08*dust)*(1.-.46*crack);float light=.23+.78*max(0.,dot(normalize(N),key));gl_FragColor=vec4(rock*light,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
}
// Fingerprint the original transform: if upstream changes the distribution,
// never silently apply the one-body exception to a different indexed rock.
export function fitClosePass(stock){
 const mat=new T.Matrix4();stock.getMatrixAt(CLOSE_INDEX,mat);
 const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();mat.decompose(p,q,s);if(p.distanceTo(expected)>.02)return null;
 const chip=new T.Mesh(rubble(),finish());chip.name='arr-belt:survey-fragment-12';
 chip.position.copy(p);chip.position.y-=46; // unchanged orbital radius/longitude; lower survey stratum
 chip.quaternion.copy(q).multiply(new T.Quaternion().setFromEuler(new T.Euler(.34,-.28,.21)));
 chip.scale.copy(s);stock.setMatrixAt(CLOSE_INDEX,new T.Matrix4().makeScale(0,0,0));stock.instanceMatrix.needsUpdate=true;stock.add(chip);
 return {chip,dispose(){stock.setMatrixAt(CLOSE_INDEX,mat);stock.instanceMatrix.needsUpdate=true;chip.removeFromParent();chip.geometry.dispose();chip.material.dispose();}};
}
export function surveySpalls(n){return new T.InstancedMesh(rubble(),finish(),n);}
