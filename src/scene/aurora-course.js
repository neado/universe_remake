import * as THREE from 'three';
import { twinArc } from './port-forms.js';
import {
  createElysanthemCeramic,
  createElysanthemSubframe,
  createElysanthemGoldTrim,
  createElysanthemGuideLight,
} from './elysanthem-palette.js';

// Six stable landing surfaces. Decorative parts stay below the contact plane;
// the perimeter is drawn just inside the motion system's exact radius.
export function createParkourCourse() {
  const group = new THREE.Group();
  const pearl = createElysanthemCeramic();
  const graphite = createElysanthemSubframe();
  const gold = createElysanthemGoldTrim();
  const cyan = createElysanthemGuideLight();
  function mesh(root, geometry, material, y) {
    const object = new THREE.Mesh(geometry, material);
    object.position.y = y;
    root.add(object);
    return object;
  }
  function ring(root, radius, tube, y, material, segments=64) {
    const object = mesh(root, new THREE.TorusGeometry(radius, tube, 6, segments), material, y);
    object.rotation.x = Math.PI / 2;
    return object;
  }
  const template = new THREE.Group();
  const lip = [[0,-.28],[.56,-.28],[.72,-.25],[.85,-.19],[.96,-.10],
    [.993,-.045],[.986,-.023],[.934,-.009],[.848,-.006],[.814,-.052]];
  mesh(template,new THREE.LatheGeometry(lip.map(([r,y])=>new THREE.Vector2(r,y)),64),pearl,0);
  mesh(template,new THREE.CylinderGeometry(.858,.846,.045,64),graphite,-.0225);
  const rails=twinArc(template,{pearl,trim:gold,glass:graphite},{
    span:.89,bow:.89,width:.064,depth:.024,roll:Math.PI/2,name:'Landing guide',
  });
  for(const rail of rails) rail.position.y=-.016;
  const rim = ring(template,.982,.018,0,cyan,72);
  const units = Array.from({length:6}, () => {
    const node = template.clone(true);
    const edge = node.children[template.children.indexOf(rim)];
    edge.material = cyan.clone();
    group.add(node);
    return {node,edge};
  });

  const target = new THREE.Group();
  group.add(target);
  const pointer=mesh(target,new THREE.ConeGeometry(.12,.31,4),gold,1.44);
  pointer.rotation.x=Math.PI;
  group.visible = false;

  // Clip the horizontal camera-to-player segment to the disc. Test the full
  // vertical span from boot to helmet over that interval, including low lips.
  function occludes(pad, eye, p, feetY, marker = false) {
    if (!eye || !p || !Number.isFinite(feetY)) return false;
    const ox = eye.x - pad.x, oz = eye.z - pad.z;
    const dx = p.x - eye.x, dz = p.z - eye.z;
    const r = marker ? .61 : pad.r;
    const a = dx*dx + dz*dz;
    const b = ox*dx + oz*dz;
    const c = ox*ox + oz*oz - r*r;
    const det = b*b - a*c;
    if (det < 0 || (a < 1e-8 && c > 0)) return false;
    const root = Math.sqrt(det);
    const enter = a < 1e-8 ? 0 : Math.max(0, (-b-root)/a);
    const leave = a < 1e-8 ? 1 : Math.min(1, (-b+root)/a);
    if (leave < enter) return false;
    const boots = feetY + .05 - eye.y;
    const head = feetY + 1.9 - eye.y;
    const low = eye.y + Math.min(enter*boots, leave*boots);
    const high = eye.y + Math.max(enter*head, leave*head);
    return marker ? high >= pad.y + 1.11 && low <= pad.y + 1.79
      : high >= pad.y - .3 && low <= pad.y + .02;
  }

  return {group, update(course, time=0, player, feetY, cameraPosition, reduced=false) {
    group.visible = !!course;
    if (!course) return;
    const {pads=[],index=0} = course;
    for (let i=0;i<units.length;i++) {
      const {node,edge} = units[i];
      const pad = pads[i];
      if (!pad) { node.visible=false; continue; }
      node.position.set(pad.x,pad.y,pad.z);
      node.scale.set(pad.r,1,pad.r);
      edge.material.color.setHex(i < index ? 0x69f8de : i === index ? 0xffc360 : 0x8299ac);
      node.visible = !occludes(pad,cameraPosition,player,feetY);
    }
    target.visible = index < pads.length;
    if (target.visible) {
      const pad = pads[index];
      target.position.set(pad.x,pad.y,pad.z);
      target.rotation.y = reduced ? 0 : time*.22;
      pointer.position.y=1.44+(reduced?0:Math.sin(time*1.5)*.045);
      target.visible = units[index].node.visible && !occludes(pad,cameraPosition,player,feetY,true);
    }
  }};
}
