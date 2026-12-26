import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { siteDistance } from '../aurora-survey.js';

// Earth has a small instrument plinth and a walk-up berth. Other locations
// retain the double-arc landing deck and powered sky dome.
export function createCourtyardDock(ship, pad) {
  const root = new THREE.Group(), terminal = new THREE.Group(), cradle = new THREE.Group();
  root.name = 'Courtyard • berth A';
  terminal.name = 'Courtyard • resonance terminal';
  root.add(cradle);
  const enamel = new THREE.MeshStandardMaterial({color:0xe9f4f4, metalness:.28, roughness:.28});
  const trim = new THREE.MeshStandardMaterial({color:0xe5b468, metalness:.68, roughness:.3});
  const dark = new THREE.MeshStandardMaterial({color:0x133044, metalness:.42, roughness:.36});
  const glass = new THREE.MeshStandardMaterial({color:0x145572, emissive:0x0a3246, roughness:.14});
  const lamp = new THREE.MeshBasicMaterial({color:0x83fff5});
  const gateLight = lamp.clone();
  function part(parent, geometry, material, x,y,z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x,y,z);
    mesh.castShadow = !material.isMeshBasicMaterial;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const block = (parent, mat, x,y,z, w,h,d, bevel=.025) =>
    part(parent,new RoundedBoxGeometry(w,h,d,2,bevel),mat,x,y,z);
  const drum = (parent, mat, y, r, h, top=r) =>
    part(parent,new THREE.CylinderGeometry(top,r,h,48),mat,0,y,0);

  drum(terminal,dark,.08,1.06,.28,.94);
  drum(terminal,trim,.24,.96,.045);
  drum(terminal,enamel,.68,.77,.84,.46);
  drum(terminal,glass,1.16,.49,.28,.77);
  drum(terminal,trim,1.31,.78,.05);
  drum(terminal,dark,1.35,.72,.06);
  const prism = part(terminal,new THREE.OctahedronGeometry(.345),lamp,0,1.9,0);
  prism.scale.y = 1.57;
  const indicators = [];
  for (let i=-1; i<=1; ++i) {
    const dial = block(terminal,glass.clone(),i*.32,1.4,.32,.245,.048,.25);
    indicators.push(dial);
  }
  for (const side of [-1,1]) {
    const rib = part(terminal,new THREE.TorusGeometry(.86,.065,8,36,Math.PI*.83),enamel,0,1.84,0);
    rib.rotation.z = (side > 0 ? -.415 : .585)*Math.PI;
    rib.scale.y = 1.32;
    block(terminal,trim,side*.86,1.89,0,.16,.14,.16);
  }

  drum(root,dark,-.058,3.58,.18,3.53);
  drum(root,enamel,.035,3.38,.025);
  drum(root,dark,.052,3.29,.022);
  for (let i=0; i<8; ++i) {
    const mark = part(root,new THREE.TorusGeometry(3.12,.029,6,18,Math.PI*.202),i%2 ? trim : lamp,0,.07,0);
    mark.rotation.set(-Math.PI/2,0,i*Math.PI/4+.08);
  }
  ship.position.y = 1.38;
  cradle.add(ship);
  const shell = part(cradle,new THREE.SphereGeometry(1,40,18),enamel,0,.95,.02);
  shell.scale.set(1.39,.79,1.68);
  const window = part(cradle,new THREE.SphereGeometry(1,36,16),glass,0,1.32,-.42);
  window.scale.set(1.14,.58,1.23);
  drum(cradle,trim,.29,1.21,.09,.99);
  const door = new THREE.Group();
  door.name = 'Berth A • forward hatch';
  door.position.z = pad.hatch.z - pad.z + 1.57;
  cradle.add(door);
  block(door,dark,0,1,.16,1.44,1.86,.68,.32);
  block(door,enamel,0,1,.08,1.5,1.98,.5,.29);
  // Recessed threshold, guide rails and nested bulkheads give the open
  // aperture depth even when the frame is entirely in shadow.
  const liner = new THREE.MeshBasicMaterial({ color:0x12354b });
  const inset = new THREE.MeshBasicMaterial({ color:0x29617a });
  const doorSkin = new THREE.MeshStandardMaterial({color:0x427a92, metalness:.46, roughness:.26, emissive:0x132e43});
  block(door,liner,0,1,-.183,1.23,1.76,.05,.18);
  block(door,inset,0,1.11,-.212,.86,1.33,.014,.1);
  block(door,liner,0,1.12,-.224,.77,1.21,.012,.08);
  for (const s of [-1,1]) {
    for (const [x,h,z] of [[.55,1.52,-.213],[.431,1.24,-.229],[.334,.95,-.24]]) {
      block(door, x > .5 ? gateLight : lamp,s*x,1.05,z,.018,h,.012,.006);
    }
    const outer = block(door,enamel,s*.805,1.02,.12,.3,1.7,.65,.13);
    outer.rotation.z = s*.16;
    const strut = block(door,trim,s*.81,1.02,-.212,.042,1.46,.045);
    strut.rotation.z = s*.16;
    const cheek = part(cradle,new THREE.SphereGeometry(1,24,14),enamel,s*1.18,.72,-.28);
    cheek.scale.set(.45,.49,1.2);
    const port = part(cradle,new THREE.SphereGeometry(1,20,12),glass,s*1.28,.92,-.47);
    port.scale.set(.29,.21,1.01);
  }
  for (const [h,width,z] of [[1.77,1.06,-.225],[1.65,.85,-.237],[1.51,.67,-.246]]) {
    block(door,gateLight,0,h,z,width,.023,.013,.006);
  }
  block(door,inset,0,.195,-.43,1.08,.078,.45);
  for (let i=0;i<3;i++) block(door,lamp,0,.24,-.32-i*.14,.83+i*.05,.015,.021,.006);
  const emblem = part(door,new THREE.TorusGeometry(.113,.011,5,28),trim,0,1.15,-.256);
  const jewel = part(door,new THREE.OctahedronGeometry(.062),lamp,0,1.15,-.257);
  jewel.scale.y=1.46;
  const panels = [];
  for (const side of [-1,1]) {
    const panel = new THREE.Group();
    door.add(panel);
    block(panel,doorSkin,0,.99,-.318,.55,1.68,.072,.045);
    block(panel,glass,0,1.26,-.359,.42,.65,.03,.08);
    block(panel,enamel,0,.63,-.367,.405,.52,.031,.04);
    block(panel,gateLight,side*.218,1.05,-.376,.024,1.34,.018);
    block(panel,trim,-side*.187,.79,-.377,.032,.24,.018);
    for (let j=0;j<3;j++) {
      const vent = block(panel,dark,0,.56+j*.081,-.39,.22,.019,.016);
      vent.rotation.z = side*.22;
    }
    panels.push({panel,side});
    block(root,gateLight,side*.69,.085,-2.56,.04,.025,1.36);
    block(cradle,trim,side*.92,.23,.64,.13,.38,.18);
  }
  block(door,gateLight,0,1.94,-.15,.69,.045,.06);
  for (let j=0;j<3;j++) block(cradle,enamel,0,.1+j*.043,-2.47+j*.26,1.31,.064,.24);
  let opening = 0;
  return { root, terminal, update(power,time,reduced,field,player,dt) {
    cradle.visible = !player.flying;
    const d = siteDistance(player,pad);
    const open = Number(d <= pad.range);
    opening = reduced ? open : THREE.MathUtils.damp(opening,open,8,dt);
    for (const {panel,side} of panels) {
      panel.position.x = side*(.285 + .58*opening);
      panel.rotation.y = -side*.28*opening;
    }
    emblem.rotation.z = opening*Math.PI*.5;
    gateLight.color.setHex(open ? 0xffd793 : 0x70ffff);
    lamp.color.setHex(power ? 0xffcf87 : field.syncing ? 0xa4ffef : 0x61dafa);
    prism.position.y = 1.92 + (reduced ? 0 : .068*Math.sin(time*2.3));
    prism.rotation.y = reduced ? 0 : time*.86;
    indicators.forEach((mesh,i) => mesh.material.emissive.setHex(power || i < field.match ? 0xefa03b : 0x0e687e));
  }};
}
