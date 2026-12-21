import {SphereGeometry, ShaderMaterial, Mesh, Float32BufferAttribute} from 'three';

export const route='deep-approach:arr-ice', system='arrakis-dune';
import {surface,dir,spine} from './terrain.mjs';
import {thrust} from './thrust.mjs';
export {surface} from './terrain.mjs';
const owners=new WeakSet();
const vs=`
attribute vec4 geology; attribute vec2 deposits; attribute float hostBed;
varying vec2 sediment; varying float bedSurface;
varying vec4 g;
varying vec3 norm,axis,eye;
void main(){
  g=geology; sediment=deposits; bedSurface=hostBed; axis=normalize(position);
  vec4 p=modelMatrix*vec4(position,1.);
  norm=normalize(mat3(modelMatrix)*normal); eye=cameraPosition-p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fs=`
uniform vec3 sun;
uniform float covered; varying vec2 sediment; varying float bedSurface;
varying vec4 g; varying vec3 norm,axis,eye;
float h3(vec3 a){a=fract(a*.3183+vec3(.19,.63,.31));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
float n3(vec3 p){vec3 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(mix(h3(a),h3(a+vec3(1,0,0)),u.x),mix(h3(a+vec3(0,1,0)),h3(a+vec3(1,1,0)),u.x),u.y),mix(mix(h3(a+vec3(0,0,1)),h3(a+vec3(1,0,1)),u.x),mix(h3(a+vec3(0,1,1)),h3(a+vec3(1)),u.x),u.y),u.z);}
void main(){
  vec3 p=normalize(axis), N=normalize(norm), L=normalize(sun), V=normalize(eye);
  float l=dot(N,L), sky=.5+.5*N.y;
  float coarse=n3(8.*p+vec3(.7,2.,1.));
  float middle=n3(31.*p+1.4*coarse), fine=n3(96.*p+2.1*middle);
  float gravel=n3(235.*p+.8*fine);
  float anast=abs(n3(17.*p+vec3(.64*middle,.25*fine,.32*coarse))-.49);
  float hairline=(1.-smoothstep(.004,.027+fwidth(anast),anast))*smoothstep(.41,.76,coarse);
  float depth=clamp(g.y,0.,1.), ridge=clamp(g.x,0.,1.);
  float silt=g.z*(.20+.58*middle+.22*fine);
  vec3 plate=mix(vec3(.105,.245,.283),vec3(.49,.55,.49),smoothstep(.08,.93,.60*coarse+.35*middle+.12*fine));
  vec3 weather=mix(plate,vec3(.21,.105,.044),.78*silt);
  weather*=1.-.29*hairline;
  weather*=.89+.15*fine+.06*gravel;
  weather=mix(weather,vec3(.115,.165,.172),sediment.y*.76);
  float spall=clamp(.48*middle+.52*gravel,0.,1.);
  vec3 wall=mix(weather,mix(vec3(.46,.54,.50),vec3(.76,.76,.66),spall),ridge*.79);
  wall=mix(wall,vec3(.52,.61,.61),.33*sediment.x*(.65+.35*fine));
  vec3 ice=mix(wall,vec3(.042,.11,.13)*( .74+.45*coarse),depth*.95);
  float fill=covered*clamp(.76*depth+.98*sediment.x,0.,1.);
  ice=mix(ice,mix(vec3(.55,.69,.67),vec3(.88,.89,.80),fine),fill);
  // Unresolved debris roughness comes from the surface, not screen-space stripes.
  float veins=abs(n3(47.*p+vec3(.25*fine,.95*middle,.5*coarse))-.52);
  float breccia=(1.-smoothstep(.002,.026+fwidth(veins),veins))*smoothstep(.36,.78,middle);
  ice*=1.-breccia*(.14+.29*g.z)*(1.-.82*fill);
  float grain=n3(490.*p+.71*gravel);
  ice*=.88+.15*gravel+.11*grain;
  vec3 wp=eye,dx=dFdx(-wp),dy=dFdy(-wp),r1=cross(dy,N),r2=cross(N,dx);
  float det=dot(dx,r1);float bump=.013*(.73*fine+.32*gravel-.38*breccia);
  if(abs(det)>1.e-8){
    vec3 bedNormal=N;
    N=normalize(abs(det)*N-sign(det)*(r1*dFdx(bump)+r2*dFdy(bump)));
    if(bedSurface>.5){
      // Local derivative microrelief can read as terraces in this trough.
      // Dampen only the added normal perturbation: real slope and frost
      // remain, and the soft footprint retains microtexture at its borders.
      float u=atan(p.z,p.x)+1.1975449614470288;
      float v=asin(clamp(p.y,-1.,1.));
      float attenuation=.72*smoothstep(.640,.660,u)*(1.-smoothstep(.790,.811,u))
                         *smoothstep(.072,.086,v)*(1.-smoothstep(.148,.164,v));
      if(attenuation>0.)N=normalize(mix(N,bedNormal,attenuation));
    }
  }
  l=dot(N,L);
  float ambientOcclusion=1.-(.28*depth+.12*g.z)*(1.-.72*fill);
  vec3 lit=ice*(vec3(.074,.095,.106)*ambientOcclusion+max(0.,l)*vec3(1.12,1.04,.90));
  lit+=vec3(.18,.24,.24)*pow(max(dot(N,normalize(L+V)),0.),44.)*(.18+.48*ridge)*(1.-.75*fill);
  // Bounded contact attenuation; zero away from protruding overhangs.
  lit*=1.-g.w*(1.-fill*.75);
  gl_FragColor=vec4(lit,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createNativeEffect({body,id,radius,systemId,route:entry}={}) {
  const planet=body?.userData?.planetBody,light=body?.userData?.sunDir;
  if (id!=='arr-ice'||systemId!==system||entry!==route||!Number.isFinite(radius)||radius<=0||
      !planet?.isMesh||planet.parent!==body||!light?.isVector3||light.lengthSq()<1e-8||owners.has(planet)) return null;
  const W=408,H=210,geom=new SphereGeometry(1,W,H), positions=geom.attributes.position;
  // Focus vertices (not pixels) around the surveyed hemisphere, retaining
  // a closed globe. Along-strike rows resolve each sidewall separately.
  const warp=(t,knots)=>{for(let j=1;j<knots.length;j++){const [b,v]=knots[j], [a,w]=knots[j-1];if(t<=b)return w+(v-w)*(t-a)/(b-a);}return knots.at(-1)[1];};
  const lonKnots=[[0,-Math.PI],[.14,-.85],[.25,.06],[.76,1.55],[1,Math.PI]];
  const latKnots=[[0,-Math.PI/2],[.16,-.52],[.35,-.13],[.69,.15],[.88,.58],[1,Math.PI/2]];
  for(let row=0;row<=H;row++)for(let col=0;col<=W;col++){
    const u=warp(1-col/W,lonKnots),v=warp(1-row/H,latKnots);
    const offset=spine(u)*Math.cos(v)**4*(.99-.99*Math.min(1,Math.max(0,(Math.abs(u)-1.7)/1.0)));
    const xyz=dir(u,v+offset);positions.setXYZ(row*(W+1)+col,...xyz);
  }
  const states=[new Float32Array(positions.count*3), new Float32Array(positions.count*3)];
  const field=new Float32Array(positions.count*4), deposits=new Float32Array(positions.count*2);
  let maxFill=0,maxIndex=-1;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const s=surface(x,y,z);
    field.set([s.crest,s.floor,s.apron,0],i*4);deposits.set([s.fan,s.old],i*2);
    for(let m=0;m<2;m++){
      const r=radius*(1+s.exposed+m*s.snow);
      states[m].set([r*x,r*y,r*z],i*3);
    }
    if(s.snow>maxFill){maxFill=s.snow;maxIndex=i;}
  }
  geom.setAttribute('deposits',new Float32BufferAttribute(deposits,2));
  geom.setAttribute('geology',new Float32BufferAttribute(field,4));
  const normalStates=[];
  for(let m=0;m<2;m++){
    positions.array.set(states[m]);geom.computeVertexNormals();
    // Reconcile duplicate longitude/pole normals on Three's UV sphere.
    const n=geom.attributes.normal;
    for(let row=0;row<=H;row++){
      const step=row===0||row===H?1:W;let x=0,y=0,z=0;
      for(let j=0;j<=W;j+=step){const i=row*(W+1)+j;x+=n.getX(i);y+=n.getY(i);z+=n.getZ(i);}
      const len=Math.hypot(x,y,z)||1;for(let j=0;j<=W;j+=step)n.setXYZ(row*(W+1)+j,x/len,y/len,z/len);
    }
    normalStates[m]=n.array.slice();
  }
  const mat=new ShaderMaterial({name:'Argent paired ridges',uniforms:{sun:{value:light},covered:{value:0}},vertexShader:vs,fragmentShader:fs});
  // Query the same triangles actually drawn by the bed. Keep strata, weathering
  // coordinates and normals in phase at the contact instead of painting the
  // added geometry with a second palette. The original survey is unchanged.
  const inverse=(v,knots)=>warp(v,knots.map(([t,x])=>[x,t]));
  function onBed(u,latitude){
    const a=(1-inverse(u,lonKnots))*W;
    // Near this one junction lat+spine(u)*cos(lat)^4 is monotone.
    let v=latitude-spine(u);for(let k=0;k<4;k++)v=latitude-spine(u)*Math.cos(v)**4;
    const b=(1-inverse(v,latKnots))*H,col=Math.floor(a),row=Math.floor(b),x=a-col,y=b-row;
    const tl=col+row*(W+1),tr=tl+1,bl=tl+W+1,br=bl+1;
    const corners=x>=y?[[tl,1-x],[tr,x-y],[br,y]]:[[tl,1-y],[bl,y-x],[br,x]];
    const sample=(values,n)=>Array.from({length:n},(_,j)=>corners.reduce((s,[i,w])=>s+values[i*n+j]*w,0));
    return {n:sample(normalStates[0],3),g:sample(field,4),d:sample(deposits,2)};
  }
  const shell=new Mesh(geom,mat);const plates=thrust(radius,mat,onBed);shell.add(plates);
  // The formations share this material, but keep their original roughness.
  geom.setAttribute('hostBed',new Float32BufferAttribute(new Float32Array(positions.count).fill(1),1));
  plates.geometry.setAttribute('hostBed',new Float32BufferAttribute(new Float32Array(plates.geometry.attributes.position.count),1));
  // Soft finite contact belts on the host underneath the lowest exposed lips.
  // Measured anchors follow the real contour; not a screen-aligned dark halo.
  const anchors=plates.userData.contactAnchors, ca=geom.getAttribute('geology');
  for(let row=0;row<=H;row++)for(let col=0;col<=W;col++){
    const i=row*(W+1)+col,u=warp(1-col/W,lonKnots);if(u<.70||u>.95)continue;
    const lat=warp(1-row/H,latKnots),v=lat+spine(u)*Math.cos(lat)**4;if(v<-.08||v>.21)continue;
    let ao=0;for(const [au,av,weight] of anchors){const d2=(u-au)**2+(v-av)**2;
      if(d2<.00015)ao=Math.max(ao,weight*Math.exp(-d2/.000022));}
    ca.setW(i,ao);
  }
  ca.needsUpdate=true;
  shell.name='arr-ice:double-ridge-sheet';let disposed=false,mode=0,draws=0,drawnMode=null;
  function setMode(m){
    if(disposed||!(m===0||m===1))return false;
    positions.array.set(states[m]);positions.needsUpdate=true;
    geom.attributes.normal.array.set(normalStates[m]);geom.attributes.normal.needsUpdate=true;
    mat.uniforms.covered.value=m;mode=m;return true;
  }
  // Slight conservative bound valid for both filled and exposed solutions.
  geom.computeBoundingSphere(); geom.boundingSphere.radius=radius*1.085;
  shell.onAfterRender=(_r,_s,_c,_g,drawMat)=>{if(!disposed&&drawMat===mat){draws++;drawnMode=mode;}};
  // This native geological pass resolves the ground. Stock animated ice cloud
  // and coloured limb layers mask trenches; park just those identified shells,
  // restoring their exact incoming visibility at route exit.
  const overlays=body.children.filter(o=>['PlanetaryDynamicCloudShell','PlanetaryAtmosphereLimbShell','PlanetaryPolarAuroraShell'].includes(o.name)).map(o=>[o,o.visible]);for(const [o] of overlays)o.visible=false;
  setMode(0);body.add(shell);owners.add(planet);
  return {
    resetDefault:()=>setMode(0),setMode,toggle:()=>setMode(1-mode),update(){},
    getReadout(){
      if(disposed)return null;
      const i=maxIndex;
      return {id,mode,label:mode?'远轨冰原 · 霜层填沟 / Frost infill':'远轨冰原 · 裸露双脊 / Exposed ridges',
        channel:'main-renderer',vertexCount:positions.count,draws,drawnMode,
        sampleVertex:i,sampleRadius:Number(Math.hypot(positions.getX(i),positions.getY(i),positions.getZ(i)).toFixed(6)),
        frostUniform:mat.uniforms.covered.value};
    },
    dispose(){if(!disposed){disposed=true;owners.delete(planet);for(const [o,visible] of overlays)o.visible=visible;plates.removeFromParent();plates.geometry.dispose();shell.removeFromParent();geom.dispose();mat.dispose();}}
  };
}
