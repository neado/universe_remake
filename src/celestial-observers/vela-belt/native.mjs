import * as T from 'three';
// The two lines sample different cooling zones in the same broken shell.
// Angular coordinate is physical azimuth, not normalized screen position.
const id0='vela-belt',sys='vela-pulsar',route0='deep-approach:'+id0,owners=new WeakSet();
const sin=Math.sin,cos=Math.cos,pi=Math.PI;
function rng(s){return()=>{s|=0;s=s+0x6d2b79f5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function flamePoint(a,v,k,b){
 const t=3.9*a+k*.67;
 const fold=sin(t+.69*sin(2.2*t))+.26*sin(3.4*t+.7*sin(4.6*t));
 const r=473+74*k+45*fold+b*(11+14*sin(t+2*k))+v*9;
 return [cos(a)*r,45*fold+26*sin(2.6*a+k*1.22)+18*(k-1)+v*15+b*(7+8*cos(t)),sin(a)*r];
}
// Strand groups share a deformed shock surface, not coplanar ribbons.
// Dense H clouds lag the fold, whereas forbidden oxygen traces isolated thin cooling rims.
export function fractureGeometry(b){
 const rand=rng(47517+b*209),pos=[],uv=[],param=[],index=[];let count=0;
 const complexes=[[-.83,.63,2],[-.48,.38,0],[-.22,.55,1],[.01,.63,2],[.23,.58,0],[.31,.30,3],[.53,.57,1],[.76,.49,2],[.98,.72,0],[1.23,.34,3],[1.44,.83,1],[1.67,.47,2],[2.01,.46,0],[2.28,.63,2],[2.57,.55,1]];
 for(const [center,span,k] of complexes){
  const knot=rand()*6.28;
  for(let family=0;family<(b?3:4);family++){
   const mid=center+(rand()-.48)*span*.94+(b?.055*sin(knot):0),size=span*(.18+.88*rand())*(b?.45:1),amp=(12+48*rand())*(rand()>.46?1:-1);
   const radius=(rand()-.47)*59,dy=(rand()-.5)*56+b*8, freq=.72+rand()*.87, twist=rand()*5;
   for(let f=0;f<(b?2:4);f++){
    const phase=rand()*6, offset=rand()*.21-.105;
    const w=(f===0?(b?8.7:22):(b?2.2:3.6))*(.65+rand()*.86);
    const extent=f===0?1:.39+.57*rand(),tail=(1-extent)*rand();
    const zoff=(rand()-.5)*10,seed=21*rand(),gain=(f===0?.89:.22)+.28*rand(),hue=rand();
    const start=pos.length/3,nx=Math.max(22,Math.ceil(152*size));
    for(let i=0;i<=nx;i++){
     const u=i/nx,h=tail+u*extent;
     const a=mid+(h-.5)*size+(b?.017*sin(2*h*pi+twist):0);
     const warp=sin(twist+freq*2*pi*h+.56*sin(2.9*pi*h+phase*.14));
     const chaotic=2.1*sin(19*h+knot)+1.08*sin(46*h+twist+.5*sin(21*h))+ .6*sin(81*h+phase);
     const arc=amp*(sin(pi*h)**2)*(.62+.39*warp)+(b?7:3)*sin((b?19:9)*h+twist+sin(11*h+knot));
     const drift=dy+arc+(f*(2.6+2.6*warp)+chaotic+3*sin(8*h+phase))+offset*(30+45*warp);
     const base=flamePoint(a,0,k,b);
     const rr=radius+15*warp+10*sin(pi*h)*sin(7*h+twist)+zoff+f*1.4;
     for(const v of [-1,1]){
      const rad=rr+v*w*(.14+.44*warp);
      pos.push(base[0]+cos(a)*rad,base[1]+drift+v*w,base[2]+sin(a)*rad);uv.push(u,v);param.push(seed,gain,hue);
     }
     if(i<nx){let j=start+2*i;index.push(j,j+2,j+1,j+1,j+2,j+3);}
    }
    count++;
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('lightKey',new T.Float32BufferAttribute(param,3));g.setIndex(index);g.computeBoundingSphere();g.userData.strands=count;return g;
}
const vs='attribute vec3 lightKey;varying vec2 q; varying vec3 key;void main(){q=uv;key=lightKey;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fs=`varying vec3 key;varying vec2 q;uniform float band;
float H(vec2 a){return fract(sin(dot(a,vec2(67.11,123.63)))*23451.516);}
float N(vec2 a){vec2 i=floor(a),u=fract(a);u=u*u*(3.-2.*u);return mix(mix(H(i),H(i+vec2(1,0)),u.x),mix(H(i+vec2(0,1)),H(i+1.),u.x),u.y);}
void main(){
 float s=key.x,x=q.x,y=q.y;
 vec2 p=vec2(x*(band>.5?5.9:4.8)+s,y*.91+s*.44);
 vec2 w=vec2(N(p*1.37),N(p*1.57+vec2(9.,17.)))-.5;
 float v=N(p*2.8+3.49*w),v2=N(6.1*p+4.3*w+v);
 float micro=N(p*18.+9.*w+3.*v2);
 float grain=.53*v+.27*v2+.20*micro;
 float lobes=N(vec2(x*(band>.5?8.:5.)+s*1.73,0.5*y+s))+ .28*grain;
 float gap=smoothstep(.40+.09*band,.76,lobes);
 float fade=smoothstep(0.,.19,x)*smoothstep(0.,.23,1.-x)*smoothstep(0.,.38,1.-abs(y));
 float folded=y+.84*w.y+.53*(v-.5)+.29*(v2-.5)+.105*(micro-.5);
 float d=folded+.17*sin(23.*x+s)+.10*sin(46.*x+1.7*s);
 float aa=clamp(fwidth(d)*.35,.01,.14);
 float edge=exp(-abs(d)/(.034+.018*band+aa));
 float rip=exp(-abs(folded+.31+.34*w.x-.27*(micro-.5))/(aa+.029));
 float cells=cos(21.*grain+1.4*w.y);
 float lace=smoothstep(.46,.96,cells)*smoothstep(.24,.61,v2)*(.33+.67*micro);
 float knot=smoothstep(.37,.78,grain)*exp(-1.6*abs(y+.09));
 float glow=.25*edge+.14*rip+.61*lace*knot+.54*knot;
 float alpha=clamp(fade*gap*key.y*(.9*edge+.55*rip+1.4*lace*knot+ .80*knot),0.,.94);
 if(alpha<.008)discard;
 vec3 neutral=vec3(.053,.079,.095);
 vec3 base=mix(mix(vec3(.28,.037,.017),vec3(.53,.095,.031),key.z),mix(vec3(.017,.14,.17),vec3(.035,.28,.24),key.z),band);
 base=mix(neutral,base,clamp(.15+.81*v,0.,1.));
 vec3 hot=mix(vec3(1.,.65,.37),vec3(.49,.88,.91),band);
 gl_FragColor=vec4(mix(base,hot,clamp(1.45*glow*glow+.23*edge,0.,1.)),alpha);
 #include <colorspace_fragment>
}`;
class Inertial extends T.Group{updateMatrix(){if(this.parent)this.quaternion.copy(this.parent.quaternion).invert();super.updateMatrix();}}
function lineExposure(star){
 const shafts=[];star?.traverse(o=>{if(o.geometry?.type==='ConeGeometry'&&o.material?.isShaderMaterial&&o.material.fragmentShader.includes('float coreBeam'))shafts.push(o);});
 const save=shafts.map(o=>{const m=o.material,c=m.clone();c.uniforms=m.uniforms;c.fragmentShader=c.fragmentShader.replace('vec4(col, clamp(a, 0.0, 0.85))','vec4(col, clamp(a, 0.0, 0.85)*0.088)');o.material=c;return [o,m,c];});
 return ()=>save.forEach(([o,m,c])=>{if(o.material===c)o.material=m;c.dispose();});
}
export function createNativeEffect({body,id,radius,systemId,route,pulsar}={}){
 if(id!==id0||route!==route0||systemId!==sys||radius!==850||body?.userData?.rockInst?.count!==440||!body.userData.rockInst.isInstancedMesh||owners.has(body))return null;
 owners.add(body);const group=new Inertial();group.name='vela-belt:fracture-fans';const undo=lineExposure(pulsar);
 const layers=[0,1].map(b=>new T.Mesh(fractureGeometry(b),new T.ShaderMaterial({uniforms:{band:{value:b}},vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})));group.add(...layers);layers[1].visible=false;body.add(group);let alive=true,mode=0;
 const getReadout=()=>alive?{mode,band:mode?'O III':'Hα',channel:'main-renderer',strands:layers[mode].geometry.userData.strands,retainedStockRocks:440,label:mode?'[O III] · 断续的冷却前缘':'Hα · 氢丝与结团'}:null;
 const setMode=i=>{if(!alive||!(i===0||i===1))return null;layers[0].visible=!i;layers[1].visible=!!i;mode=i;return getReadout();};
 return{getReadout,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode),update(){},dispose(){if(!alive)return;alive=false;undo();group.removeFromParent();layers.forEach(o=>{o.geometry.dispose();o.material.dispose()});group.clear();owners.delete(body);}};
}
