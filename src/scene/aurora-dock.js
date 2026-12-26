import * as THREE from 'three';
import { blade, portFinishes, solid, twinArc } from './port-forms.js';

// Markings are painted into the existing 8.72 m deck. The centreline points
// down local -Z and the three seats match the skiff's actual support centres.
function marsDeck() {
  const m=new THREE.MeshStandardMaterial({roughness:.81,metalness:.17});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vDeck;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvDeck=position;');
    shader.fragmentShader='varying vec3 vDeck;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      vec2 p=vDeck.xz;
      float r=length(p);
      float aa=max(.004,fwidth(r)*.62);
      float groove=abs(fract(r*1.36)-.5);
      float seam=abs(sin(6.*atan(p.x,p.y)))*r;
      vec3 paint=mix(vec3(.107,.116,.119),vec3(.199,.197,.174),smoothstep(.6,4.2,r));
      paint*=.60+.40*smoothstep(.0,.023+aa,min(seam,groove)+aa*.74);
      float arc=max(abs(r-3.2)-.083,.23-seam);
      float edge=max(abs(r-4.02)-.18,seam-.13);
      float stripe=max(abs(abs(p.x)-.36)-.052,abs(p.y)-2.04);
      float foot=min(length(vec2(abs(p.x)-.98,p.y-1.35)),length(p-vec2(0.,-2.38)));
      float white=1.-smoothstep(-aa,aa,min(arc,min(stripe,abs(foot-.44)-.058)));
      float amber=1.-smoothstep(-aa,aa,min(edge,abs(r-3.71)-.056));
      paint=mix(paint,vec3(.79,.745,.597),white);
      paint=mix(paint,vec3(.94,.44,.085),amber);
      diffuseColor.rgb=vDeck.y>.275?paint:vec3(.05,.042,.037);
      `);
  };
  return m;
}

export function createAuroraDock(ship, mars=false) {
  const root=new THREE.Group();
  root.name='Aurora pearl landing dock';
  const f=portFinishes();
  // Keep the original contact plane. Both runway edges are outside the gear.
  solid(root,new THREE.CylinderGeometry(4.36,4.46,.56,96),mars ? marsDeck() : f.base,0,-.14);
  const edges=twinArc(root,f,{span:4.96,bow:4.61,width:.51,depth:.12,
    roll:Math.PI/2,gap:.13,name:'Apron'});
  for(const edge of edges) edge.position.y=.04;
  ship.position.y=.72;
  root.add(ship);

  const terminal=new THREE.Group();
  terminal.name='Aurora split relay';
  solid(terminal,new THREE.CylinderGeometry(1.02,1.16,.45,64),f.base,0,-.06);
  for (const s of [-1,1]){
    blade(terminal,f,t=>[s*(.43+.49*Math.sin(3.75*t)),t*(s<0?3.52:3.08),.18*s],
      .245,.38,{name:'Relay vane',root:1});
  }
  const signal=solid(terminal,new THREE.CylinderGeometry(.018,.045,2.24,12),f.guide,0,1.27);
  signal.name='Relay signal';
  return {root,terminal,update(power,time,reduced){
    const pulse=reduced?0:Math.sin(time*1.6)*.025;
    signal.scale.y=.42+.58*power+pulse;
    signal.position.y=.15+1.12*signal.scale.y;
    signal.material.color.setHex(power>.5?0xffce86:0x78dfff);
  }};
}
