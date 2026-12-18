// Fictional kilometre datum. All periodic terms have integral harmonics.
const S=Math.sin,C=Math.cos,A=Math.abs;
const ramp=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const RADIUS_MODEL_KM=2700,EXAGGERATION=18,INTERVAL_KM=.5;
export function landscape(x,y,z) {
  const lon=Math.atan2(z,x),lat=Math.asin(Math.max(-1,Math.min(1,y)));
  const grit=S(21*x+13*y-8*z)*S(23*z-9*x+7*y)*.45+S(39*y-12*z)*C(29*x+23*z)*.19;
  const belt=.24*S(2*lon+.8)+.115*S(5*lon+1.1)+.043*S(11*lon+.3);
  const u=lat-belt;
  const a=.20+.21*S(3*lon+.63)+.045*S(9*lon), b=-.19+.18*C(4*lon-.22)+.055*S(7*lon);
  const c=.44+.20*S(3*lon-.6)+.07*S(6*lon+.2);
  const d=Math.min(A(u)/(.086+.02*(1+C(3*lon+.2))),A(u-a)/(.040+.025*(1+C(2*lon))),
    A(u-b)/(.043+.015*(1+S(4*lon+.4))),A(u-c)/.036);
  const cross=d+.24*grit;
  const floor=ramp(.26,.98,cross),bench=ramp(1.05,1.40,cross),rim=ramp(1.50,1.88,cross);
  const hill=S(4*x+2*z+.5)*C(4*z-3*y)+.47*S(10*y+5*x)*S(7*z);
  const yardang=ramp(.05,.85,S(22*x+4*y-29*z+1.8*S(5*x+z)))*ramp(-.30,.62,hill);
  const pole=ramp(.82,.965,A(y)+.031*hill),reg=1-ramp(.94,.998,A(y));
  const km=reg*(-3.74+2.29*floor+1.05*bench+.94*rim+hill*(.11+.31*rim)+grit*(.07+.17*bench)+.34*yardang*rim)+(1-reg)*.47+pole*.27;
  return [km,reg*(1-ramp(.8,2.25,cross)),yardang,pole];
}
export const displayFactor=km=>1.006+(km+4.25)*EXAGGERATION/RADIUS_MODEL_KM;
