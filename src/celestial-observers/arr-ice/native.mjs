import {SphereGeometry, ShaderMaterial, Mesh, Float32BufferAttribute} from 'three';

export const route='deep-approach:arr-ice', system='arrakis-dune';
const owners=new WeakSet(), gauss=x=>Math.exp(-x*x);

// Great-circle normal coordinates bend across the poles without a UV seam.
// Three ridge families with different offsets and kinks cut each other.
export function surface(x,y,z) {
  const bend=.32*Math.sin(4*x-2*y+3*z)+.17*Math.sin(8*z+6*y);
  const a=Math.abs(Math.sin(6.6*(.80*x+.45*y+.39*z)+bend+.3*Math.sin(4*z)-.65));
  const b=Math.abs(Math.sin(5.1*(-.28*x+.75*y+.60*z)+.55*Math.sin(3*x+2*z)-1.1))*1.25;
  const c=Math.abs(Math.sin(3.3*(-.45*x-.36*y+.82*z)+.30*Math.sin(5*x-4*z)+.45))*1.6;
  const d=Math.min(a,b,c);
  const crest=gauss((d-.23)/.094),floor=gauss(d/.167),apron=gauss(d/.36);
  const stria=.5+.5*Math.sin(23*x+7*z+2*Math.sin(15*y)+2*Math.sin(17*z));
  const hummock=(.5+.5*Math.sin(10*x-8*z+2*Math.sin(9*y)))*(.5+.5*Math.sin(11*y+9*z));
  // All values fractions of catalogue radius; exaggeration for legibility.
  const exposed=.004+.009*(1-floor)+.010*crest+.0020*hummock;
  const snow=.0095*floor*(.80+.20*stria)+.0021*apron+.0005*hummock;
  return {exposed,snow,crest,floor,apron,stria};
}

const vs=`
attribute vec4 geology;
varying vec4 g;
varying vec3 norm,axis,eye;
void main(){
  g=geology; axis=normalize(position);
  vec4 p=modelMatrix*vec4(position,1.);
  norm=normalize(mat3(modelMatrix)*normal); eye=cameraPosition-p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fs=`
uniform vec3 sun;
uniform float covered;
varying vec4 g; varying vec3 norm,axis,eye;
void main(){
  vec3 p=normalize(axis), N=normalize(norm), L=normalize(sun), V=normalize(eye);
  float l=dot(N,L), sky=.5+.5*N.y;
  float w=sin(dot(p,vec3(103.,216.,161.))+3.*sin(dot(p,vec3(51.,19.,42.))));
  float frostgrain=.5+.5*w*(1.-smoothstep(.15,1.8,fwidth(w)));
  float deposit=clamp(.16+.76*g.z+.08*g.w,0.,1.)*covered;
  vec3 plates=mix(vec3(.115,.31,.48),vec3(.34,.59,.66),g.w*.63+frostgrain*.37);
  vec3 trough=mix(vec3(.013,.042,.079),vec3(.13,.17,.19),g.w*frostgrain);
  vec3 pigment=mix(plates,trough,clamp(g.y*1.15,0.,1.));
  pigment=mix(pigment,vec3(.56,.75,.81),g.x*.82);
  pigment=mix(pigment,mix(vec3(.60,.77,.80),vec3(.94,.96,.91),frostgrain),deposit);
  float direct=max(0.,l);
  float glint=pow(max(dot(reflect(-L,N),V),0.),38.)*(1.-.87*deposit);
  vec3 lit=pigment*(vec3(.15,.19,.23)*(.74+.26*sky)+direct*vec3(1.17,.98,.82));
  lit+=direct*glint*vec3(.29,.38,.43);
  gl_FragColor=vec4(lit,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createNativeEffect({body,id,radius,systemId,route:entry}={}) {
  const planet=body?.userData?.planetBody,light=body?.userData?.sunDir;
  if (id!=='arr-ice'||systemId!==system||entry!==route||!Number.isFinite(radius)||radius<=0||
      !planet?.isMesh||planet.parent!==body||!light?.isVector3||light.lengthSq()<1e-8||owners.has(planet)) return null;
  const geom=new SphereGeometry(1,240,144), positions=geom.attributes.position;
  const states=[new Float32Array(positions.count*3), new Float32Array(positions.count*3)];
  const field=new Float32Array(positions.count*4);
  let maxFill=0,maxIndex=-1;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const s=surface(x,y,z);
    field.set([s.crest,s.floor,s.apron,s.stria],i*4);
    for(let m=0;m<2;m++){
      const r=radius*(1+s.exposed+m*s.snow);
      states[m].set([r*x,r*y,r*z],i*3);
    }
    if(s.snow>maxFill){maxFill=s.snow;maxIndex=i;}
  }
  geom.setAttribute('geology',new Float32BufferAttribute(field,4));
  const normalStates=[];
  for(let m=0;m<2;m++){
    positions.array.set(states[m]);geom.computeVertexNormals();
    // Reconcile duplicate longitude/pole normals on Three's UV sphere.
    const n=geom.attributes.normal;
    for(let row=0;row<=144;row++){
      const step=row===0||row===144?1:240;let x=0,y=0,z=0;
      for(let j=0;j<=240;j+=step){const i=row*241+j;x+=n.getX(i);y+=n.getY(i);z+=n.getZ(i);}
      const len=Math.hypot(x,y,z)||1;for(let j=0;j<=240;j+=step)n.setXYZ(row*241+j,x/len,y/len,z/len);
    }
    normalStates[m]=n.array.slice();
  }
  const mat=new ShaderMaterial({name:'Argent paired ridges',uniforms:{sun:{value:light},covered:{value:0}},vertexShader:vs,fragmentShader:fs});
  const shell=new Mesh(geom,mat);
  shell.name='arr-ice:double-ridge-sheet';let disposed=false,mode=0,draws=0,drawnMode=null;
  function setMode(m){
    if(disposed||!(m===0||m===1))return false;
    positions.array.set(states[m]);positions.needsUpdate=true;
    geom.attributes.normal.array.set(normalStates[m]);geom.attributes.normal.needsUpdate=true;
    mat.uniforms.covered.value=m;mode=m;return true;
  }
  // Slight conservative bound valid for both filled and exposed solutions.
  geom.computeBoundingSphere(); geom.boundingSphere.radius=radius*1.05;
  shell.onAfterRender=(_r,_s,_c,_g,drawMat)=>{if(!disposed&&drawMat===mat){draws++;drawnMode=mode;}};
  setMode(0);planet.add(shell);owners.add(planet);
  return {
    setMode,toggle:()=>setMode(1-mode),update(){},
    getReadout(){
      if(disposed)return null;
      const i=maxIndex;
      return {id,mode,label:mode?'远轨冰原 · 霜层填沟 / Frost infill':'远轨冰原 · 裸露双脊 / Exposed ridges',
        channel:'main-renderer',vertexCount:positions.count,draws,drawnMode,
        sampleVertex:i,sampleRadius:Number(Math.hypot(positions.getX(i),positions.getY(i),positions.getZ(i)).toFixed(6)),
        frostUniform:mat.uniforms.covered.value};
    },
    dispose(){if(!disposed){disposed=true;owners.delete(planet);shell.removeFromParent();geom.dispose();mat.dispose();}}
  };
}
