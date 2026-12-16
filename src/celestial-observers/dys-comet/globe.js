import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { LIGHT, MODES, frame } from './model.js';

const field = new ImprovedNoise();
const surfaceFeatures = [
  // Direction, angular radius (chord), relief, floor extent and ellipticity.
  [-.24,.18,.96, .378,.25,.77,1.28],
  [.245,.44,.85, .211,.148,.65,1.15],
  [-.60,-.27,.75, .168,.103,.38,.87],
  [-.69,.56,.40, .181,.148,.61,1],
  [.55,-.25,.80, .308,.185,.66,1.03],
  [-.89,.05,.44, .187,.14,.72,1],
  [-.88,-.42,-.25, .155,.090,.39,1],
  [.35,.77,-.57, .288,.145,.55,1],
  [.18,-.56,.76, .138,.112,.37,1.12],
  [.05,-.91,.39, .205,.091,.67,1],
  [-.32,-.66,.67, .109,.082,.55,.94],
  [.13,.06,.99, .084,.073,.49,.90],
  [-.91,.28,.31, .083,.093,.62,1],
  [.87,.49,.06, .147,.088,.50,.91],
  [.67,-.65,.20, .205,.119,.51,1],
].map(([x,y,z,r,h,a,s])=>{
  const n=1/Math.hypot(x,y,z); return [x*n,y*n,z*n,r,h,a,s];
});
function smooth(a,b,x) {
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

// One irregular body. Depressions actually cut the silhouette, not painted
// rings. Intersect the plateau with a plane, then feather into a steep scarp.
export function point(x,y,z) {
  const m=1/Math.hypot(x,y,z);x*=m;y*=m;z*=m;
  const f=k=>field.noise(6.24+x*k,-1.51+y*k,9.35+z*k);
  const broad=f(2), meso=f(5.7), split=f(13.5), grit=f(31);
  const table=Math.min(1.045, 1+.229*broad+.08*meso+.039*split+.020*grit);
  let height=table, shelter=0;
  for (const [i,j,k,r,depth,flat,s] of surfaceFeatures) {
    const d=(x-i)*(x-i)+(y-j)*(y-j)*s*s+(z-k)*(z-k);
    if (d>r*r*1.8) continue;
    const rim=Math.sqrt(d)/r+.128*meso+.111*split+.058*grit;
    const weight=1-smooth(flat,1.03,rim);
    const floor=(1-depth+.041*meso+.016*split+.012*grit)/(i*x+j*y+k*z);
    height=Math.min(height,table+(floor-table)*weight);
    shelter=Math.max(shelter,weight);
  }
  // Two offset cliffs, one broken spur and a broad oblique shear plane.
  const notch=Math.max(0, x*.67+y*.89+z*.12-.835);
  height-=notch*.85;
  height+=.126*smooth(.978,1,-.85*x+.42*y+.32*z);
  let px=x*.94*height, py=y*.713*height, pz=z*.625*height;
  py+=.162*px-.058*px*px;
  pz+=.12*px*px-.055*px+.041*py;
  return [px,py,pz,shelter];
}

// Bake one orthographic depth texture locally, no extra render pass or global
// shadow settings. Rasterize actual triangles to keep steep, thin cliffs from
// producing vertex-sized sawteeth across otherwise flat floors.
function bakedLight(T,geo,light) {
  const p=geo.attributes.position,idx=geo.index.array;
  const side=light.clone().cross(new T.Vector3(0,1,0)).normalize();
  const up=light.clone().cross(side);
  const size=384,depth=new Uint8Array(size*size);
  const x=new Float32Array(p.count),y=new Float32Array(p.count),z=new Float32Array(p.count);
  const v=new T.Vector3();
  for (let i=0;i<p.count;i++) {
    v.fromBufferAttribute(p,i);
    x[i]=size*(.5+.41*v.dot(side))-.5;
    y[i]=size*(.5+.41*v.dot(up))-.5;
    z[i]=255*(.5+.41*v.dot(light));
  }
  for (let t=0;t<idx.length;t+=3) {
    const a=idx[t],b=idx[t+1],c=idx[t+2];
    const bx=x[b]-x[a],by=y[b]-y[a],cx=x[c]-x[a],cy=y[c]-y[a];
    const det=bx*cy-cx*by;
    if (det<.00001) continue;
    const minX=Math.ceil(Math.min(x[a],x[b],x[c])),maxX=Math.floor(Math.max(x[a],x[b],x[c]));
    const minY=Math.ceil(Math.min(y[a],y[b],y[c])),maxY=Math.floor(Math.max(y[a],y[b],y[c]));
    for (let j=minY;j<=maxY;j++) for (let i=minX;i<=maxX;i++) {
      const u=((i-x[a])*cy-(j-y[a])*cx)/det;
      const w=((j-y[a])*bx-(i-x[a])*by)/det;
      if (u<0||w<0||u+w>1) continue;
      const k=i+size*j;
      depth[k]=Math.max(depth[k],Math.round((1-u-w)*z[a]+u*z[b]+w*z[c]));
    }
  }
  const tex=new T.DataTexture(depth,size,size,T.RedFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return {tex,side,up};
}
const noise=`
float hash3(vec3 p) {
  p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yxz+19.19);
  return fract((p.x+p.z)*p.y);
}
float nv(vec3 p) {
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec3 dx=vec3(1,0,0),dy=vec3(0,1,0),dz=vec3(0,0,1);
  return mix(mix(mix(hash3(i),hash3(i+dx),f.x),mix(hash3(i+dy),hash3(i+dx+dy),f.x),f.y),
             mix(mix(hash3(i+dz),hash3(i+dx+dz),f.x),mix(hash3(i+dy+dz),hash3(i+dx+dy+dz),f.x),f.y),f.z);
}
`;
function nucleus(T,radius,light,gain) {
  const geo=new T.SphereGeometry(1,218,138);
  const p=geo.attributes.position;
  const pit=new Float32Array(p.count);
  for (let i=0;i<p.count;i++) {
    const [x,y,z,depth]=point(p.getX(i),p.getY(i),p.getZ(i));
    p.setXYZ(i,x,y,z);pit[i]=depth;
  }
  geo.setAttribute('shelter',new T.BufferAttribute(pit,1));
  geo.computeVertexNormals();
  const {tex,side,up}=bakedLight(T,geo,light);
  const material=new T.ShaderMaterial({
    uniforms:{uDysRockGain:gain,light:{value:light},uSunDepth:{value:tex},uSide:{value:side},uUp:{value:up}},
    vertexShader:`
      attribute float shelter;
      varying vec3 P, N;
      varying float floorWeight;
      void main(){
        P=position;N=normal;floorWeight=shelter;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float uDysRockGain;
      uniform vec3 light,uSide,uUp;
      uniform sampler2D uSunDepth;
      varying vec3 P,N;
      varying float floorWeight;
      ${noise}
      void main(){
        vec3 n=normalize(N);
        float mass=nv(P*4.1);
        float rubble=nv(P*15.7+mass*.77);
        float chip=nv(P*41.+rubble*.72);
        float scale=length(fwidth(P));
        float grit=mix(nv(P*108.),.5,smoothstep(.004,.016,scale));
        float fleck=mix(nv(P*219.),.5,smoothstep(.002,.008,scale));
        float hollow=smoothstep(.57,.83,chip*.68+grit*.32);
        float crust=smoothstep(.36,.75,mass+.41*(rubble-.5));
        float groove=1.-smoothstep(.012,.075,abs(rubble-.46+chip*.10));
        float strata=dot(P,vec3(6.,-16.,13.))+.71*mass+.22*rubble+.06*grit;
        float seam=pow(1.-abs(fract(strata)-.5)*2.,6.)*smoothstep(.26,.65,chip);
        float shale=.34*rubble+.18*chip+.091*grit+.025*fleck-.115*hollow-.075*seam-.07*groove;
        vec3 px=dFdx(P),py=dFdy(P),r=cross(py,n),s=cross(n,px);
        float det=dot(px,r);
        vec3 normalFine=n;
        if(abs(det)>.00000002) normalFine=normalize(abs(det)*n-sign(det)*(.081-.043*floorWeight)*(dFdx(shale)*r+dFdy(shale)*s));
        float sun=dot(light,n);
        vec2 proj=.5+.41*vec2(dot(P,uSide),dot(P,uUp));
        float gap=texture2D(uSunDepth,proj).r-(.5+.41*dot(P,light));
        float visibility=1.-smoothstep(.006,.018,gap);
        float lit=pow(max(0.,dot(normalFine,light)),.86)*smoothstep(-.08,.22,sun)*smoothstep(.06,.84,visibility);
        vec3 stone=mix(vec3(.159,.147,.136),vec3(.322,.263,.206),crust);
        stone*=.58+.43*chip+.46*grit+.16*fleck-.34*hollow-.21*groove-.26*seam;
        float occlusion=1.-.40*floorWeight-.19*hollow;
        vec3 shade=vec3(.007,.010,.015)*occlusion*(.31+.45*mass+.60*grit+.45*visibility);
        // A synthetic detector response, including saturation at long exposure.
        vec3 radiance=(stone*(1.77*lit+.046*occlusion)+shade)*uDysRockGain;
        gl_FragColor=vec4(min(radiance,vec3(1.)),1.);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose',()=>tex.dispose());
  const mesh=new T.Mesh(geo,material);mesh.scale.setScalar(radius);mesh.name='dys-comet:terraces';
  return mesh;
}

// Translucent *sheets* on flared cones: near-tangency increases column density.
// Depth testing against the relief keeps hidden roots below the limb. All
// emitters share one geometry/material, including the diffuse dust envelope.
function ejection(T,spec,light,gain) {
  const positions=[], normals=[], uv=[], attrs=[],indices=[];
  const radius=spec.radius;
  function fan(root,dir,length,angle,brightness,seed,kind=0) {
    const axis=new T.Vector3(...dir).normalize();
    const e=axis.clone().cross(new T.Vector3(0,0,1)).normalize(),v=axis.clone().cross(e);
    const base=new T.Vector3(...root).multiplyScalar(radius);
    const slices=25, sides=42;
    const p=new T.Vector3(),radial=new T.Vector3();
    for (let j=0;j<=slices;j++) {
      const t=(j/slices)**1.44;
      for (let q=0;q<=sides;q++) {
        const theta=2*Math.PI*q/sides;
        const idx=positions.length/3;
        radial.copy(e).multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta));
        const w=(kind?1.52:.064)+length*angle*(t**.88)*(1+.072*Math.cos(seed+3*theta+t*3));
        p.copy(base).addScaledVector(axis,length*t).addScaledVector(radial,w);
        p.addScaledVector(e,(kind===1?.181:.012)*length*t*t);
        positions.push(p.x,p.y,p.z);
        radial.addScaledVector(axis,-angle).normalize();
        normals.push(radial.x,radial.y,radial.z);uv.push(t,theta);
        attrs.push(brightness,seed,kind);
        if (j && q) indices.push(idx-sides-2,idx-sides-1,idx,idx-sides-2,idx,idx-1);
      }
    }
  }
  const jet=(source,dir,len,width,gain,seed)=>fan(point(...source).slice(0,3),dir,len,width,gain,seed);
  jet([-.69,.56,.40],[-.64,.91,.05],19,.184,.72,1);
  jet([-.75,.61,.36],[-.46,.89,.10],17,.316,.23,10);
  jet([-.67,.62,.41],[-.39,.85,.13],14,.087,.55,3);
  jet([-.92,.28,.32],[-.96,.15,.23],15,.205,.27,4);
  jet([-.88,-.42,-.25],[-.83,-.28,-.17],13,.135,.21,5);
  jet([.18,.80,.59],[.22,.84,.40],11,.19,.27,6);
  jet([.36,.67,-.63],[.57,.96,-.60],14,.100,.12,7);
  jet([-.45,.19,.85],[-.75,.52,.63],12,.091,.35,8);
  jet([-.31,.71,-.77],[-.88,.25,-.50],16,.115,.34,9);
  const away=light.clone().negate().toArray();
  fan([0,0,0],away,spec.tailLen,.16,.36,12,1);
  fan([0,0,0],away,spec.tailLen*.82,.081,.38,15,1);
  fan([0,0,0],away,spec.tailLen,.027,.31,22,2);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('dust',new T.Float32BufferAttribute(attrs,3));geo.setIndex(indices);
  const material=new T.ShaderMaterial({
    uniforms:{uDysJetGain:gain},
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 dust;
      varying vec3 data;
      varying vec2 coord;
      varying float edge,range;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        coord=uv;data=dust;range=length(p.xyz);
        edge=dot(normalize(normalMatrix*normal),normalize(-p.xyz));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 data;
      varying vec2 coord;
      varying float edge,range;
      uniform float uDysJetGain;
      ${noise}
      void main(){
        float t=coord.x;
        vec2 theta=vec2(cos(coord.y),sin(coord.y));
        float grain=nv(vec3(theta*2.7,t*3.2+data.y));
        float streak=nv(vec3(theta*10.+grain*.83,t*4.+data.y));
        float thread=pow(smoothstep(.14,.89,.66*streak+.34*grain),2.);
        bool tail=data.z>.5;
        // A finite layer thickness softens tangency: do not turn the
        // boundary of a mathematical cone into a hard theatrical spotlight.
        float column=abs(edge);
        float density=smoothstep(.01,.65,column)*(.35+.65*exp(-2.*column*column));
        density*=.11+.79*thread+.58*grain;
        density*=smoothstep(.001,.022,t)*pow(max(0.,1.-t),tail?1.6:2.14);
        density*=tail?mix(.035,1.,smoothstep(27.,98.,range)):1.;
        float alpha=density*data.x*uDysJetGain*(tail?.095:.152);
        vec3 dust=data.z>1.5?vec3(.37,.57,.76):vec3(.93,.84,.72);
        gl_FragColor=vec4(dust,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const sheet=new T.Mesh(geo,material);sheet.name='dys-comet:dust-sheets';return sheet;
}

export function buildDysonComet(T,spec,starPos) {
  const group=new T.Group();
  group.position.set(...spec.pos);
  const light=new T.Vector3(...LIGHT).normalize();
  const rock={value:1}, dust={value:10};
  const core=nucleus(T,spec.radius,light,rock), plume=ejection(T,spec,light,dust);
  group.add(core,plume);
  let mode='composite';
  group.userData.dysonComet={
    core,plume,
    get mode(){return mode;},
    setMode(key){
      if (!Object.hasOwn(MODES,key)) return false;
      mode=key;rock.value=MODES[key][1];dust.value=MODES[key][2];return true;
    },
  };
  const update=(_elapsed,toStar)=>{
    if (toStar) group.quaternion.copy(frame(T,toStar));
  };
  update(0,starPos.clone().sub(group.position));
  return {group,update};
}
