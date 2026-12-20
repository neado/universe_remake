import * as T from 'three';
import {id,route,systemId,surface,basis} from './terrain.mjs';
const V=`attribute vec3 shut,shutN,unit;attribute vec4 field;uniform float opening;varying vec3 P,N,U;varying vec2 marks;
void main(){vec3 v=mix(shut,position,opening);P=(modelMatrix*vec4(v,1.)).xyz;N=normalize(mat3(modelMatrix)*mix(shutN,normal,opening));U=unit;marks=mix(field.zw,field.xy,opening);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
const F=`uniform vec3 sun;uniform sampler2D grain;varying vec3 P,N,U;varying vec2 marks;
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xy+vec2(39.,21.)*i.z+f.xy;return mix(texture2D(grain,(a+.5)/256.).r,texture2D(grain,(a+vec2(39.5,21.5))/256.).r,f.z);}
void main(){vec3 d=normalize(U),nn=normalize(N);float broad=n(d*4.1)+.44*n(d*12.+2.4),mixing=n(d*19.+broad*1.9);
 float chips=n(d*68.+2.*mixing);float fine=n(d*281.+1.4*chips);
 float snow=smoothstep(.28,1.08,.61*broad+.27*mixing+.18*chips);
 vec3 ice=mix(vec3(.096,.224,.274),vec3(.68,.81,.81),snow);
 float a=dot(d,vec3(2.7,-2.2,1.9))+.57*n(d*4.6)+.036*n(d*26.);
 float old=min(abs(a-.31),min(abs(a-.42),abs(a+.61)));float fiss=1.-smoothstep(.002,.021,old);
 float bx=dot(d,vec3(-.92,2.12,1.64))+.43*n(d*8.2)+.035*chips;
 float crossF=1.-smoothstep(.001,.013,min(abs(bx-.58),abs(bx+.24)));
 float hair=1.-smoothstep(.002,.024,abs(n(d*vec3(41.,36.,92.)+.78*mixing)-.52));
 ice=mix(ice,vec3(.032,.115,.16),(.37*fiss+.28*crossF)*(1.-.65*marks.y));ice*=1.-.075*hair*smoothstep(.50,.77,mixing);
 vec3 brine=mix(vec3(.006,.038,.064),vec3(.057,.193,.23),.45*mixing+.35*chips);
 float mineral=smoothstep(.44,.71,mixing+.15*chips)*marks.y;
 ice=mix(ice,vec3(.46,.35,.29),min(.55,mineral*.61));ice=mix(ice,vec3(.75,.87,.86),marks.y*.25*snow);
 ice=mix(ice,brine,smoothstep(.03,.82,marks.x));ice*=.88+.17*fine;
 float relief=.018*chips+.007*fine-.003*hair;vec3 qx=dFdx(P),qy=dFdy(P),sx=cross(qy,nn),sy=cross(nn,qx);float det=dot(qx,sx);
 if(abs(det)>1.e-12)nn=normalize(abs(det)*nn-sign(det)*(dFdx(relief)*sx+dFdy(relief)*sy));
 vec3 L=normalize(sun),eye=normalize(cameraPosition-P);float lit=max(0.,dot(nn,L)),light=smoothstep(-.11,.17,dot(d,L));
 float spec=pow(max(0.,dot(nn,normalize(eye+L))),27.+15.*snow)*light;
 vec3 rgb=ice*(vec3(.076,.11,.157)+vec3(1.,.96,.90)*lit*.99)+spec*vec3(.12,.16,.18)*(.3+marks.x);
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
function texture(){let seed=93804;const a=new Uint8Array(65536);for(let i=0;i<a.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;a[i]=seed>>>24}const t=new T.DataTexture(a,256,256,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;}
const owns=new WeakSet();
export function active(s){return s?.currentSystemId===systemId&&s.wonderDive?.bodyId===id&&s.wonderDive.active&&s.wonderMeshes.some(w=>w.spec.id===id&&owns.has(w.mesh));}
export function hold(s){const h=s.nativeObservationHold,d=s.wonderDive;if(!h||h.dive!==d||!d?.active||!d.paused||d.bodyId!==id||s.currentSystemId!==systemId||s.warpState!=='idle')return false;
 if(h.iceCuspPhase!==d.u){h.iceCuspPhase=d.u;return false;}const t=s.clock.elapsedTime;s.clock.getDelta();s.clock.elapsedTime=t;return s.renderSnapshotFrame();}
function mount(body,r,lite){const src=body.userData.planetBody,t=texture(),g=surface(r,lite);const U={sun:{value:body.userData.sunDir},opening:{value:1},grain:{value:t}};
 const m=new T.ShaderMaterial({name:lite?'Vela: distant frost fractures':'Vela: arched double ridge and refrozen throat',uniforms:U,vertexShader:V,fragmentShader:F});
 const shell=new T.Mesh(g,m);shell.name=lite?'VelaIceDistantShell':'VelaIceSurveyShell';body.add(shell);const prev=src.layers.mask;src.layers.mask=0; // Suppress only stock globe draws; its polar-plume descendants must still traverse.
 let disposed=false;return {U,g,shell,dispose(){if(disposed)return;disposed=true;shell.removeFromParent();src.layers.mask=prev;m.dispose();g.dispose();t.dispose();}};}
export function createDistantShell(ctx){if(ctx?.id!==id||ctx.systemId!==systemId||!ctx.body?.userData.planetBody||!ctx.body.userData.sunDir||!(ctx.radius>0)||ctx.body.userData.velaIceDistant)return null;
 const d=mount(ctx.body,ctx.radius,true);ctx.body.userData.velaIceDistant=d.shell;return {dispose(){delete ctx.body.userData.velaIceDistant;d.dispose();}};}
export function createNativeEffect(ctx={}){const {body,radius}=ctx;if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route||!body?.userData.planetBody||!body.userData.sunDir||!(radius>0)||owns.has(body))return null;
 const o=mount(body,radius,false),far=body.userData.velaIceDistant,visible=far?.visible;if(far)far.visible=false;owns.add(body);let mode=0,dead=false;
 const p0=o.g.getAttribute('position'),p1=o.g.getAttribute('shut');let peak=0,which=0;for(let i=0;i<p0.count;i++){const d=Math.abs(Math.hypot(p0.getX(i),p0.getY(i),p0.getZ(i))-Math.hypot(p1.getX(i),p1.getY(i),p1.getZ(i)));if(d>peak){peak=d;which=i}}
 function getReadout(){if(dead)return null;const p=mode?p1:p0;const stock=body.userData.planetBody,anchors=stock.userData.stockIcePlumeAnchors||[];const stockVents=stock.visible?anchors.filter(a=>a.visible&&a.parent===stock&&a.children.some(c=>c.visible&&c.layers.isEnabled(0))).length:0;return {mode,arcs:4,stockVents,vertices:p.count,triangles:o.g.index.count/3,probeVertex:which,probeRadiusR:Math.hypot(p.getX(which),p.getY(which),p.getZ(which))/radius,opening:o.U.opening.value,label:mode?'合拢参照 · 两侧脊靠拢，窄缝冻结':'张开参照 · 双脊错接，深色再冻槽露出'};}
 const setMode=m=>{if(!dead&&(m===0||m===1)){mode=m;o.U.opening.value=1-m}return getReadout();};
 return {getReadout,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode),update(){},dispose(){if(dead)return;dead=true;o.dispose();if(far)far.visible=visible;owns.delete(body);}};}
