// Track angular momentum on the pivot so a switch of camera rigs can
// inherit both the phase and the speed of the three independently flexing vanes.
export function advanceRibbons(pivot, dt, thrust, warp, speed = 1, active = true) {
  const motor = pivot.userData.motor ??= {omega:.32, phase:0, drive:0};
  const step = Math.max(0,Math.min(dt,.08));
  const target = active ? .32 + .68*thrust + 2.85*warp : 0;
  motor.omega += (target-motor.omega)*(1-Math.exp(-step*(target>motor.omega ? 4.2 : 1.6)));
  motor.drive += ((active ? Math.max(thrust*.68,warp) : 0)-motor.drive)*(1-Math.exp(-step*3));
  motor.phase += step*speed*(.87+.56*motor.omega);
  if (active) pivot.rotation.y += step*speed*motor.omega;
  for (let i=0;i<pivot.children.length;i++) {
    const band = pivot.children[i];
    const rest = band.userData.rest ??= {pitch:band.rotation.x,roll:band.rotation.z};
    const phase = motor.phase + i * Math.PI * 2/3;
    const amp = active ? .038+.106*motor.drive : 0;
    band.rotation.x = rest.pitch + amp*Math.sin(phase);
    band.rotation.z = rest.roll + .72*amp*Math.cos(phase);
  }
  return motor;
}
