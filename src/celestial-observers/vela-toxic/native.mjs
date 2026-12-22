import * as T from 'three';
import {field,frontAt,stages} from './front.mjs';
import {readFrontPayload,WIDTH,HEIGHT,SEG_X,SEG_Y} from './packed.mjs';
export const id='vela-toxic',systemId='vela-pulsar',route='deep-approach:'+id;
const mounted=new WeakSet();
export function replacesAutomaticSky(scene){const d=scene?.wonderDive;return !!(d?.active&&!scene.skyPass&&scene.warpState==='idle'&&scene.currentSystemId===systemId&&d.systemId===systemId&&d.bodyId===id&&scene.wonderMeshes?.some(o=>o.spec.id===id&&mounted.has(o.mesh)));}
const vert=`
varying vec2 vU;varying vec3 vN,vP,vCloud;
void main(){vCloud=normalize(position);vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const frag=`
varying vec2 vU;varying vec3 vN,vP,vCloud;uniform sampler2D deck;uniform vec3 star;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP),col=texture2D(deck,vU).rgb;
// Seam-free, body-fixed eddies. Radial map + local shearing follows the closed
// sphere rather than adding screen-space noise or a starfield to the viewport.
vec3 b=normalize(vCloud);vec3 a=b*23.;a+=.9*sin(a.zxy*1.17+.66*sin(a.yzx*1.2));a+=.6*sin(a.yzx*2.1);
float ed=mix(.5,.5+.5*sin(a.x*2.3+a.z+.8*sin(a.y*3.)),.8);
vec3 q=b*94.+2.6*sin(a.yzx*.8)+1.5*sin(a.zxy*1.6);
float f=.54*sin(q.x+1.6*sin(q.z+1.15*sin(q.y)))+.27*sin(1.94*q.y+.78*q.z+1.7*sin(q.x*1.7))+.15*sin(4.1*q.z+2.25*q.x+1.5*sin(q.y*3.3));
float drift=clamp(.44+.52*f+.35*(ed-.5),0.,1.);
float shadow=smoothstep(.38,.84,drift);float lightlip=smoothstep(.38,.64,drift)-smoothstep(.62,.83,drift);
col=col*mix(.73,1.16,drift)*(1.-.09*shadow)+vec3(.024,.020,.011)*lightlip;
float sun=dot(n,star),mu=max(dot(n,v),0.),day=smoothstep(-.19,.58,sun);
vec3 light=mix(vec3(.105,.125,.17),vec3(1.19,1.06,.83),day)*(.72+.39*max(sun,0.));
vec3 rim=vec3(.18,.32,.205)*pow(1.-mu,3.2)*(.21+.88*smoothstep(-.45,.5,sun));
gl_FragColor=vec4(col*light+rim,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function makeDeck(m,r,packed){
 const g=new T.SphereGeometry(r,SEG_X,SEG_Y),p=g.attributes.position,uv=g.attributes.uv;
 const sampleU=0.385,sampleV=.5+frontAt(sampleU*Math.PI*2)/Math.PI;
 let near=Infinity,probe=0,probeId=-1;
 for(let i=0;i<p.count;i++){
  const u=uv.getX(i),v=uv.getY(i);
  const k=packed?packed.factors.getFloat64(8*i,true):1+field(2*Math.PI*u,Math.PI*(v-.5),m).height;p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k);
  const d=(u-sampleU)**2+(v-sampleV)**2;if(d<near){near=d;probeId=i;probe=Math.hypot(p.getX(i),p.getY(i),p.getZ(i))/r;}
 }
 g.computeVertexNormals();g.computeBoundingSphere();
 const width=WIDTH,height=HEIGHT,rgba=packed?packed.rgba:new Uint8Array(width*height*4);
 if(!packed)for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const k=4*(j*width+i),f=field(2*Math.PI*(i+.5)/width,Math.PI*((j+.5)/height-.5),m);
   for(let h=0;h<3;h++)rgba[k+h]=Math.round(255*f.rgb[h]);rgba[k+3]=255;
 }
 const map=new T.DataTexture(rgba,width,height,T.RGBAFormat);map.wrapS=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 return {g,map,probe,probeId};
}
export function createNativeEffect(ctx={}){
 const {body}=ctx;if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route||!body?.isObject3D||mounted.has(body))return null;
 const sphere=body.userData.planetBody,star=body.userData.sunDir;if(!sphere?.isMesh||!star?.isVector3||star.lengthSq()<1e-9)return null;
 const stock=sphere.geometry,original=sphere.material;
 if(!stock.boundingSphere)stock.computeBoundingSphere();const radius=stock.boundingSphere.radius;
 const layers=body.children.concat(sphere.children).filter(x=>x.name==='PlanetaryDynamicCloudShell'||x.name==='PlanetaryPolarAuroraShell');
 const show=layers.map(x=>x.visible);
 // No global preload: only a valid active target reaches this synchronous read. The two
 // RGBA arrays belong to this mount; the Float64 tables are not held after construction.
 const packed=readFrontPayload(typeof document==='undefined'?null:document);
 const decks=[makeDeck(0,radius,packed?.[0]),makeDeck(1,radius,packed?.[1])];
 const shader=new T.ShaderMaterial({name:'Vela: oblique breaking haze front',vertexShader:vert,fragmentShader:frag,uniforms:{deck:{value:decks[0].map},star:{value:star.clone().normalize()}}});
 let mode=0,dead=false;
 const getReadout=()=>dead?null:{mode,modelHours:stages[mode].hours,crestVertex:decks[mode].probeId,actualProbeR:decks[mode].probe,
 vertices:sphere.geometry.attributes.position.count,geometryId:sphere.geometry.uuid,deck:sphere.material===shader,layer:'breaking cloud front',
 label:'云墙卷波 · '+stages[mode].hours+' 模型时 · 固定柱云顶 '+((decks[mode].probe-1)*100).toFixed(2)+'% R（虚构模型）'};
 function setMode(v){if(dead||!(v===0||v===1))return null;mode=v;sphere.geometry=decks[v].g;shader.uniforms.deck.value=decks[v].map;return getReadout();}
 function update(){if(!dead)shader.uniforms.star.value.copy(star).normalize();}
 function dispose(){if(dead)return;dead=true;if(sphere.material===shader)sphere.material=original;if(decks.some(d=>d.g===sphere.geometry))sphere.geometry=stock;
 for(let i=0;i<layers.length;i++)layers[i].visible=show[i];for(const d of decks){d.map.dispose();d.g.dispose();}shader.dispose();mounted.delete(body);}
 mounted.add(body);for(const l of layers)l.visible=false;sphere.material=shader;setMode(0);
 return {toggle:()=>setMode(1-mode),setMode,resetDefault:()=>setMode(0),getReadout,update,dispose};
}
