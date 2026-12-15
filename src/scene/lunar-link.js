import * as THREE from 'three';
import { blade, portFinishes, solid } from './port-forms.js';
import { createElysanthemWarmWindow } from './elysanthem-palette.js';
import { carriage } from '../lunar-link.js';

export const DECK = .27;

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
  for (const s of link.stops) {
    const y = ground(s.x,s.z);
    const arc = solid(root,new THREE.TorusGeometry(1.47,.018,6,64,Math.PI*1.56),f.guide,s.x,y+.086,s.z);
    arc.rotation.set(-Math.PI/2,0,Math.PI*1.18);
    // Two blades point to the open, lander-facing access side.
    for (const k of [-1,1]) {
      const x=s.x+1.21, z=s.z+.67*k, floor = ground(x,z);
      const stanchion = blade(root,f,t=>[x+.41*Math.sin(t*2.8),floor+1.44*t,z-.24*k*t],.09,.093,
        {name:'Platform culm',root:.85,steps:14,inlay:false});
      stanchion.material=f.pearl;
    }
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
    if (lastT === link.t) return;
    lastT = link.t;
    const {x,z}=carriage(link);
    car.position.set(x,ground(x,z)+DECK,z);
  }
  update();
  return { root, car, update };
}
