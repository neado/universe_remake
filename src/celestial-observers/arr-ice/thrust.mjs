// Fictional imbricated ice at one thrust toe. Angular coordinates in radians,
// heights scaled by host radius; no textured cards or screen-space geometry.
import {BufferGeometry,Float32BufferAttribute,Mesh,ShaderMaterial} from 'three';
import {dir,surface,trace,rafts} from './terrain.mjs';
const layers=[
 [.820,.099,.052,-.007,.012,[[-1,-.26],[-.73,-.83],[-.41,-.91],[-.10,-.78],[.18,-.96],[.37,-.86],[.85,-.72],[1,-.14],[.85,.57],[.45,.82],[-.08,.97],[-.56,.74],[-.87,.48]]],
 [.833,.088,.045,.006,.023,[[-.94,-.52],[-.79,-.70],[-.55,-1.05],[-.17,-.81],[.18,-.86],[.50,-.63],[.80,-.69],[.90,-.18],[.95,.43],[.5,.76],[.12,.91],[-.43,.89],[-.81,.55],[-1,.13]]],
 [.842,.060,.032,.015,.034,[[-1,-.24],[-.76,-.76],[-.46,-.79],[-.25,-1.05],[.18,-.83],[.52,-.80],[.86,-.49],[.94,.04],[.75,.61],[.35,.80],[-.15,.89],[-.63,.67],[-.86,.23]]]
];
const S=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
export function thrust(R,sun){
 const vertices=[],colors=[],parts=[];
 function tri(a,b,c,id){for(const p of [a,b,c]){vertices.push(...p[0]);colors.push(...p[1]);}parts.push(id);}
 function vertex(u,v,h,c){const q=dir(u,v);return [q.map(x=>R*x*(1+surface(...q).exposed+h)),c];}
 for(const [id,[center,length,width,offset,height,polygon]] of layers.entries()){
  const make=([x,y],r,l,face)=>{const a=x*r,b=y*r,u=center+a*length,v=trace(rafts[4],u).zc+offset+b*width-.010*a;
   const roof=height*(.57+.43*S((.87-a)/1.25))+.0035*(1-b)*(.6+.4*(1-r))+.0015*Math.sin(27*u+18*v+id),base=[-.002,.001,.0045][id];
   const brightness=[.96,1.02,.90][id]*(1+.06*Math.sin(11*u-12*v+id));
   const tint=(face===0?[.36,.44,.42]:face===1?[.25,.32,.32]:[.105,.15,.16]).map(x=>x*brightness);
   return vertex(u,v,base+(roof-base)*l,tint);};
  let last;const n=polygon.length;
  for(let k=0;k<=12;k++){
   const cur=polygon.map(p=>make(p,k/12,1,0));
   if(k)for(let j=0;j<n;j++){const i=(j+1)%n;tri(last[j],cur[i],cur[j],id);if(k>1)tri(last[j],last[i],cur[i],id);}
   last=cur;
  }
  last=polygon.map(p=>make(p,1,1,1));
  for(const [r,l,f] of [[1.028,.82,1],[1.014,.39,1],[.964,.17,2],[.94,0,2]]){
   const cur=polygon.map(p=>make(p,r,l,f));
   for(let j=0;j<n;j++){const i=(j+1)%n;tri(last[j],cur[i],cur[j],id);tri(last[j],last[i],cur[i],id);}last=cur;
  }
 }
 let seed=5971164;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
 for(let n=0;n<82;n++){const t=rnd(),s=rnd()-.5,branch=n%4===0?-1:1,u=.867-.040*t+s*(.007+.031*t)+.008*branch*t,
  v=trace(rafts[3],Math.min(.871,u)).zc-.009+.037*t+.013*s+.003*branch,du=(.0015+.0033*rnd())*(1.2-.55*t),dv=du*(.35+.5*rnd()),yaw=rnd()*3.14,
  al=.24+.2*rnd(),c=[al*.93,al*1.12,al*1.13],lo=[],hi=[];
  for(let j=0;j<5;j++){const a=(j+.20*rnd())*2*Math.PI/5,x=du*Math.cos(a),y=dv*Math.sin(a),xx=x*Math.cos(yaw)-y*Math.sin(yaw),yy=x*Math.sin(yaw)+y*Math.cos(yaw);
   lo.push(vertex(u+xx,v+yy,-.0006,c.map(x=>.56*x)));hi.push(vertex(u+.82*xx,v+.82*yy,du*(.18+.25*rnd()),c));}
  for(let j=0;j<5;j++){const k=(j+1)%5;tri(lo[j],hi[k],lo[k],3);tri(lo[j],hi[j],hi[k],3);if(j>0&&j<4)tri(hi[0],hi[k],hi[j],3);}
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(vertices,3));g.setAttribute('tint',new Float32BufferAttribute(colors,3));g.computeVertexNormals();
 const m=new ShaderMaterial({uniforms:{sun:{value:sun}},vertexShader:`attribute vec3 tint; varying vec3 c,n,p;
 void main(){c=tint;n=normalize(mat3(modelMatrix)*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 sun;varying vec3 c,n,p;
 float h(vec3 p){p=fract(p*.31831+vec3(.3,.41,.71));p+=dot(p,p.yzx+17.0);return fract((p.x+p.y)*p.z);}
 float noise3(vec3 p){vec3 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(mix(h(a),h(a+vec3(1,0,0)),b.x),mix(h(a+vec3(0,1,0)),h(a+vec3(1,1,0)),b.x),b.y),mix(mix(h(a+vec3(0,0,1)),h(a+vec3(1,0,1)),b.x),mix(h(a+vec3(0,1,1)),h(a+vec3(1)),b.x),b.y),b.z);}
 void main(){vec3 q=normalize(p),N=normalize(n);float k=noise3(q*65.),m=noise3(q*233.+2.*k),v=abs(noise3(q*37.+m*.37)-.49);
 float weather=.72+.26*k+.19*m-.19*(1.-smoothstep(.008,.052,v));gl_FragColor=vec4(c*weather*(vec3(.13,.16,.17)+max(dot(N,normalize(sun)),0.)*vec3(1.07,1.02,.95)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const mesh=new Mesh(g,m);mesh.name='arr-ice:imbricated-toe';mesh.userData.groupAtTriangle=parts;return mesh;
}
