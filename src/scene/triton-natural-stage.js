import * as THREE from 'three';

export const TRITON_RADIUS_KM = 1353.4;
// Presentation axes for the Voyager-inspired side, not IAU coordinates or a
// boundary of the spacecraft's actual survey. Nine locally aligned *deposits*.
export const TRITON_STREAK_PROFILES=Object.freeze([
  [-.56,-.381,.058,.0057,.73],
  [-.36,-.421,.087,.0051,.91],
  [-.21,-.508,.054,.0041,.66],
  [ .045,-.438,.067,.0041,.84],
  [ .176,-.477,.087,.0055,.88],
  [ .298,-.579,.076,.0046,.62],
  [-.411,-.597,.064,.0037,.60],
  [ .076,-.683,.060,.0044,.66],
  [-.103,-.759,.081,.0047,.68],
].map(Object.freeze));
const scalar=v=>v.toFixed(6);
const marks=TRITON_STREAK_PROFILES.map(([x,y,length,width,m])=>
  "stains=max(stains,deposition(q,vec2("+scalar(x)+","+scalar(y)+"),"+
    [length,width,m].map(scalar).join(",")+"));").join("\n          ");

export function makeNaturalTritonGlobe(radius){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,88,60),new THREE.ShaderMaterial({
    uniforms:{uLight:{value:new THREE.Vector3(1,0,0)}},extensions:{derivatives:true},
    vertexShader:/* glsl */ `
      varying vec3 vHome,vNormal,vEye;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vHome=normalize(position);
        vNormal=normalize(mat3(modelMatrix)*normal);
        vEye=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      varying vec3 vHome,vNormal,vEye;
      float square(float x){return x*x;}
      vec2 hash22(vec2 q){
        vec3 a=fract(vec3(q.xyx)*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.xx+a.yz)*a.zy);
      }
      float grain(vec2 uv){
        vec2 b=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        float a=mix(hash22(b).x,hash22(b+vec2(1,0)).x,f.x);
        float c=mix(hash22(b+vec2(0,1)).x,hash22(b+vec2(1,1)).x,f.x);
        return mix(a,c,f.y);
      }
      // Shallow closed depressions with shared raised collars, not impact
      // craters with central peaks. Cells are in a single geological province.
      vec3 cantaloupe(vec2 q){
        vec2 id=floor(q),f=fract(q);
        float collar=0.,depth=0.,rough=0.;
        for(int j=-1;j<=1;j++){
          for(int i=-1;i<=1;i++){
            vec2 offset=vec2(float(i),float(j));
            vec2 r=hash22(id+offset);
            vec2 pos=offset+.5+(r-.5)*.53-f;
            vec2 axis=normalize(vec2(.71+r.x*.38,(r.y-.5)*1.85));
            vec2 d=vec2(dot(pos,axis),dot(pos,vec2(-axis.y,axis.x)));
            d.y+=d.x*d.x*(r.y-.5)*.67;
            d.x*=.78+.46*r.y;
            float distanceToFloor=length(d);
            float reach=.405+.215*r.x;
            // Vary the oval floor and interrupt collars instead of drawing
            // the straight borders of a Voronoi grid like cracks in a tile.
            float cup=(1.-smoothstep(reach*.26,reach*.99,distanceToFloor))*(.62+.38*r.y);
            float rim=exp(-square((distanceToFloor-reach*.88)/(reach*.28)));
            float pinch=smoothstep(-.23,.26,d.y+.28*d.x+(r.x-.5)*.35);
            collar=max(collar,rim*(.27+.45*pinch));
            depth=max(depth,cup);
            rough=max(rough,rim*(.34+.33*r.y));
          }
        }
        return vec3(collar,depth,rough);
      }
      float deposition(vec2 q,vec2 origin,float run,float width,float weight){
        vec2 d=q-origin;
        if(dot(d,d)>square(run+.019))return 0.;
        // Local westward-looking axis in this artistic projection.
        const vec2 wind=vec2(-.965,.262);
        float x=dot(d,wind),t=dot(d,vec2(-wind.y,wind.x));
        float a=clamp(x/run,0.,1.);
        float lane=exp(-square((t-.004*a*a)/(width*(1.+.82*a))));
        float falloff=smoothstep(-.006,.012,x)*(1.-smoothstep(run*.42,run,x));
        float source=exp(-dot(d,d)/square(width*.89));
        return weight*clamp(.28*source+falloff*lane,0.,1.);
      }
      void main(){
        vec3 p=normalize(vHome),N=normalize(vNormal),L=normalize(uLight),V=normalize(vEye);
        const vec3 surveyFace=vec3(-.611,0.,.791);
        const vec3 east=vec3(.791,0.,.611);
        vec2 q=vec2(dot(p,east),p.y);
        float seenSide=smoothstep(.07,.48,dot(p,surveyFace));
        float coldFrost=.52+.22*sin(6.1*p.x-2.84*p.y+4.07*p.z)+.116*sin(6.*p.z+1.7*p.y-1.6*p.x);
        float young=grain(q*6.6+vec2(3.8,11.2));
        vec2 globe=vec2(dot(p,vec3(.73,.27,-.62)),dot(p,vec3(.34,.79,.53)));
        float mottled=grain(globe*7.0+vec2(-3.,11.));
        float slabs=grain(globe*19.3+vec2(8.4,1.6));
        float fineIce=grain(globe*vec2(46.,35.)+vec2(4.4,2.9));
        float mantle=smoothstep(.23,.77,.53*mottled+.36*young+.11*slabs);
        float fadeFoot=max(length(dFdx(q)),length(dFdy(q)));
        float frostGrainFade=1.-smoothstep(.0026,.013,fadeFoot);
        float lighterEquator=exp(-square((q.y+.035+.052*sin(q.x*5.4))/.185));
        // Nitrogen-rich frost looks like a thin, uneven screen over another
        // geological unit. Its perimeter need not coincide with the relief.
        float frostEdge=-.315+.083*sin(q.x*7.1+.52)+.030*sin(q.x*19.7)+.129*(young-.5)+.07*(slabs-.5);
        float cap=(1.-smoothstep(frostEdge-.063,frostEdge+.040,p.y));
        float capDetail=cap*seenSide;
        float facing=clamp(dot(N,V),0.,1.);
        float solar=dot(N,L);
        vec2 maskP=(q-vec2(-.255,.128))/vec2(.493,.326);
        float province=(1.-smoothstep(.739,1.132,length(maskP)+.24*(young-.5)))*seenSide;
        float resolution=1.-smoothstep(.128,.533,fadeFoot*37.);
        vec2 bend=vec2(grain(q*10.4+vec2(7.,4.)),grain(q*10.8+vec2(-4.,8.)))-.5;
        vec3 cellular=vec3(.29,.22,.42);
        if(province*resolution>.003 && solar>-.15){
          vec2 local=q+vec2(.46*q.y,-.18*q.x)*.29+bend*.018;
          // Interleave a nearly periodic arrangement with noncircular local
          // distortion, then resolve it only when the footprint allows.
          cellular=mix(cellular,cantaloupe(local*vec2(33.5,35.2)),resolution);
        }
        float tonalDetail=grain(q*37.8+vec2(16.,7.))-.5;
        float relief=province*(cellular.x*.00063-cellular.y*.00088);
        relief+=province*cellular.x*(young-.5)*.00027+province*(slabs-.5)*.00024;
        // A nearly quiet remote side, not made-up mapped features.
        relief+=seenSide*(young-.5)*.00061+seenSide*tonalDetail*.00021;
        // The unsurveyed side has general frosted-ice texture, but no
        // named, globe-spanning or fingerprint-like geological mapping.
        relief+=(fineIce-.5)*(.00021+.00022*seenSide)*frostGrainFade;
        relief+=(slabs-.5)*(.00033+.00028*seenSide);
        vec3 dx=dFdx(N),dy=dFdy(N),sx=cross(dy,N),sy=cross(N,dx);
        float area=dot(dx,sx);
        vec3 stepGrad=(dFdx(relief)*sx+dFdy(relief)*sy)*sign(area);
        vec3 surface=normalize(N-stepGrad/max(abs(area),.000001)*.92);
        float mu=max(0.,dot(surface,L));
        float groundLight=mix(mu,min(1.,2.*mu/max(.26,mu+facing+.27)),.38)
          *smoothstep(-.039,.164,solar);
        vec3 unchartedIce=mix(vec3(.61,.626,.627),vec3(.85,.855,.832),
            clamp(.16+.51*mantle+.19*slabs+.12*coldFrost+.10*(fineIce-.5),0.,1.));
        vec3 mottledIce=mix(vec3(.52,.57,.572),vec3(.87,.865,.816),
            clamp(.12+.79*mantle+.13*tonalDetail,0.,1.));
        vec3 shelf=mix(unchartedIce,mottledIce,seenSide);
        shelf=mix(shelf,vec3(.686,.753,.756),.36*lighterEquator*seenSide);
        float ridgeGrade=clamp(.59+.34*cellular.x-.37*cellular.y+tonalDetail*.15+.17*(slabs-.5),0.,1.);
        vec3 hardIce=mix(vec3(.45,.504,.528),vec3(.763,.793,.763),ridgeGrade);
        vec3 crust=mix(shelf,hardIce,province*.77);
        // Restrained variation inside the nitrogen-rich frosts; the regional
        // material changes are visible without Voyager's artificial colors.
        float pale=smoothstep(.24,.76,.45*mantle+.27*slabs+.11*young+.17*fineIce);
        vec3 polar=mix(vec3(.736,.593,.568),vec3(.881,.826,.781),.25+.72*pale);
        vec3 albedo=mix(crust,polar,(.21+.73*seenSide)*cap);
        albedo*=.952+.086*young*seenSide+.045*(1.-seenSide)*coldFrost;
        albedo*=1.+.085*(fineIce-.5)*frostGrainFade;
        float stains=0.;
        if(capDetail>.15 && fadeFoot<.028){
          ${marks}
        }
        stains*=capDetail*(1.-smoothstep(.006,.028,fadeFoot));
        albedo=mix(albedo,vec3(.276,.261,.255),stains*.72);
        float quietRim=1.-facing;
        vec3 H=(L+V)/max(length(L+V),.00001);
        float sheen=.022*pow(max(0.,dot(surface,H)),15.)*smoothstep(.08,.40,solar);
        vec3 light=albedo*(vec3(.009,.011,.014)+groundLight*(.964+.036*facing));
        light+=vec3(.90,.947,.955)*sheen*(.6+.4*quietRim)*(1.-.4*cap);
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='triton-voyager-inspired-surface';
  mesh.userData.naturalTritonTerrain=true;
  return mesh;
}

