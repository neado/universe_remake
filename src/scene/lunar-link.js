import * as THREE from 'three';
import { blade, portFinishes, solid } from './port-forms.js';
import { createElysanthemWarmWindow } from './elysanthem-palette.js';
import { carriage } from '../lunar-link.js';

export const DECK = .27;

// A physical alighting/boarding marker held by the existing platform culm.
// Geometry etching works offline and in the same low-motion modes as L1.
const L1_GLYPHS = Object.freeze({
  L: [[0,0,0,4],[0,4,2,4]],
  1: [[0,.7,1,0],[1,0,1,4],[0,4,2,4]],
  0: [[0,0,2,0],[0,0,0,4],[2,0,2,4],[0,4,2,4]],
  2: [[0,0,2,0],[2,0,2,2],[0,2,2,2],[0,2,0,4],[0,4,2,4]],
});

function etching(label) {
  const v = [];
  for (let i = 0; i < label.length; i++) for (const [x1,y1,x2,y2] of L1_GLYPHS[label[i]] ?? []) {
    const step = .033, ox = -.271 + i * .112;
    const ax = ox + x1 * step, ay = .153 - y1 * step;
    const bx = ox + x2 * step, by = .153 - y2 * step;
    const norm = .009 / Math.hypot(bx-ax,by-ay), dx = -(by-ay) * norm, dy = (bx-ax) * norm;
    v.push(ax+dx,ay+dy,0,ax-dx,ay-dy,0,bx-dx,by-dy,0,
           ax+dx,ay+dy,0,bx-dx,by-dy,0,bx+dx,by+dy,0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  return g;
}

function platformMarker(root, f, amber, ground, stop, index) {
  const t = .88;
  const base = ground(stop.x+1.21,stop.z+.67);
  const head = new THREE.Group();
  head.name = 'L1 platform 0' + (index + 1) + ' · ' + stop.name;
  head.rotation.y = -Math.PI/2; // face the existing access / exit, not the rail behind
  head.position.set(stop.x+1.21+.41*Math.sin(t*2.8)+.129,base+1.56,stop.z+.67-.24*t);
  root.add(head);

  const profile = new THREE.Shape();
  profile.moveTo(-.366,-.154);
  profile.quadraticCurveTo(-.426,-.105,-.417,.052);
  profile.quadraticCurveTo(-.410,.194,-.314,.198);
  profile.lineTo(.350,.192);
  profile.quadraticCurveTo(.433,.170,.420,.057);
  profile.quadraticCurveTo(.409,-.092,.300,-.160);
  profile.closePath();
  solid(head,new THREE.ExtrudeGeometry(profile,{depth:.055,bevelEnabled:true,bevelThickness:.017,bevelSize:.017,bevelSegments:2,curveSegments:7}),f.pearl);
  const slot = (name,width,height,x,y,depth,material) => {
    const shipyardPart = solid(head,new THREE.BoxGeometry(width,height,depth),material,x,y,.067);
    shipyardPart.name = name;
    return shipyardPart;
  };
  slot('Unlit status recess',.579,.070,-.009,-.064,.018,f.base).castShadow=false;
  const code = new THREE.Mesh(etching('L1 0' + (index+1)),new THREE.MeshBasicMaterial({color:f.base.color}));
  code.position.z = .074;
  code.name = 'Fixed platform identity';
  head.add(code);

  const open = slot('L1 stopped · solid bar',.542,.024,-.008,-.064,.030,amber);
  const approach = [-.136,.122].map(x=>slot('L1 calling · split bar',.181,.017,x,-.064,.030,f.guide));
  const alight = slot('L1 arrived · downstroke',.034,.049,-.008,-.064,.030,amber);
  return link => {
    open.visible = link.phase === 'idle' && link.dock === index;
    const inbound = link.phase === 'call' && link.dest === index;
    for (const mark of approach) mark.visible = inbound;
    alight.visible = link.phase === 'arrived' && link.dock === index;
  };
}

// Paired navigation studs are flush with the regolith. No fence or rail
// across the survey path. All surfaces use the existing shipyard finishes.
export function createLunarCar(link, ground) {
  const root = new THREE.Group(), car = new THREE.Group();
  const f = portFinishes(), amber = createElysanthemWarmWindow();
  root.name = 'L1 · Lunar interferometer tram';
  car.name = 'L1 · Suit cradle';
  car.rotation.y = link.yaw;
  root.add(car);
  const [a,b] = link.stops;
  const markers = new THREE.InstancedMesh(new THREE.CylinderGeometry(.033,.058,.19,8),f.guide,26);
  const matrix = new THREE.Matrix4();
  for (let i=0;i<13;i++) {
    for (const side of [-1,1]) {
      const x = a.x+(b.x-a.x)*i/12 + side*1.29*Math.cos(link.yaw);
      const z = a.z+(b.z-a.z)*i/12 - side*1.29*Math.sin(link.yaw);
      markers.setMatrixAt(2*i+(side>0?1:0),matrix.makeTranslation(x,ground(x,z)-.034,z));
    }
  }
  root.add(markers);
  const markersAtStops = [];
  for (const [index, s] of link.stops.entries()) {
    const y = ground(s.x,s.z);
    const arc = solid(root,new THREE.TorusGeometry(1.47,.018,6,64,Math.PI*1.56),f.guide,s.x,y+.086,s.z);
    arc.rotation.set(-Math.PI/2,0,Math.PI*1.18);
    // Two blades point to the open, lander-facing access side.
    for (const k of [-1,1]) {
      const x=s.x+1.21, z=s.z+.67*k, floor = ground(x,z);
      const stanchion = blade(root,f,t=>[x+.41*Math.sin(t*2.8)+(k === 1 ? .21*t**6 : 0),
        floor+1.44*t,z-.24*k*t],.09,.093,
        {name:'Platform culm',root:.85,tip:k === 1 ? .34 : 0,steps:14,inlay:false});
      stanchion.material=f.pearl;
    }
    markersAtStops.push(platformMarker(root,f,amber,ground,s,index));
  }

  // Elliptical skids, recessed well and two edged ceramic vanes. The open
  // section faces the player's access path rather than putting glass in the camera.
  const disc = (r0,r1,h,y,m) => {
    solid(car,new THREE.CylinderGeometry(r0,r1,h,48),m,0,y).scale.z = 1.38;
  };
  disc(.955,.77,.098,-.169,f.base);
  disc(.965,.945,.019,-.112,f.guide);
  disc(.893,.98,.079,-.063,f.pearl);
  disc(.759,.799,.016,-.017,f.trim);
  disc(.697,.749,.024,-.012,f.base);
  // A radial anti-slip pattern gives the passenger a centre line, aligned to
  // both travel directions. One instanced draw for the recessed edge gauges.
  const rim = new THREE.InstancedMesh(new THREE.BoxGeometry(.016,.011,.051),amber,40);
  for (let i=0;i<40;i++) {
    const t = Math.PI*(i+.5)/20;
    matrix.makeRotationY(t).setPosition(.614*Math.sin(t),.003,.874*Math.cos(t));
    rim.setMatrixAt(i,matrix);
  }
  car.add(rim);
  const shells = [];
  for (const side of [-1,1]) {
    const shell = new THREE.Group();
    shell.rotation.y = Math.PI*.5;
    shell.position.x = .74*side;
    car.add(shell);
    shells.push(shell);
    // Taper into the decking rather than terminating mid-air. The central
    // amber instrument slot and edge tracing follow the same arch.
    const contour = (span,base,height,offset,halfWidth,depth,material,name) => {
      const part = blade(shell,f,t=>{
        const u=2*t-1, crown=1-u*u;
        return [span*u,base+height*crown,side*(offset+.07*crown-.34*u*u)];
      },halfWidth,depth,{name,root:.6,tip:.6,steps:22,inlay:false});
      part.material=material;
    };
    contour(1.04,-.054,.456,.002,.246,.118,f.glass,'Pressure shell');
    contour(1.11,-.04,.78,.007,.115,.134,f.pearl,'Ceramic blade');
    contour(1.07,-.068,.45,.122,.021,.018,amber,'Amber telemetry');
    contour(1.064,-.016,.286,.107,.096,.052,f.pearl,'Lower sill');
    contour(.978,.218,.572,.138,.019,.024,f.trim,'Glove stop');
  }
  let lastT = -1;
  function update() {
    // Drop the handrails as the passenger crosses the rim.
    const opening = link.phase === 'stepOn' || link.phase === 'stepOff' ? Math.sin(Math.PI*link.lift) : 0;
    for (const shell of shells) shell.scale.y = 1-.94*opening;
    for (const refresh of markersAtStops) refresh(link);
    if (lastT === link.t) return;
    lastT = link.t;
    const {x,z}=carriage(link);
    car.position.set(x,ground(x,z)+DECK,z);
  }
  update();
  return { root, car, update };
}
