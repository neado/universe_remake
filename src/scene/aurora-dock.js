import * as THREE from 'three';
import { blade, portFinishes, solid, twinArc } from './port-forms.js';

export function createAuroraDock(ship) {
  const root=new THREE.Group();
  root.name='Aurora pearl landing dock';
  const f=portFinishes();
  // Keep the original contact plane. Both runway edges are outside the gear.
  solid(root,new THREE.CylinderGeometry(4.36,4.46,.56,96),f.base,0,-.14);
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
