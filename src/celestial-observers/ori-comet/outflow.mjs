// Limited-duration emission from three localized vents, in compressed nucleus radii.
// Each sheet is open on both sides: azimuth is bounded, never periodic.
export const vents=[
 {foot:[-.49,.50,.19],axis:[-.57,.76,.31],turn:.93,extent:5.8,width:.95,weight:1,phase:.34},
 {foot:[.39,.56,-.10],axis:[.41,.91,-.05],turn:-.54,extent:4.9,width:.69,weight:.62,phase:2.73},
 {foot:[-.71,.07,-.42],axis:[-.82,.13,-.56],turn:.66,extent:3.8,width:.79,weight:.34,phase:4.91}
];
export function jetPoint(id,t,cross,depth,speed){
 const s=vents[id], d=t*s.extent*speed/24;
 const turn=s.turn*(1-Math.exp(-2*t))*t+.10*Math.sin(5*t+s.phase)*t;
 const ax=s.axis[0]*Math.cos(turn)-s.axis[2]*Math.sin(turn),az=s.axis[2]*Math.cos(turn)+s.axis[0]*Math.sin(turn);
 const bend=1.26*t*t; // radiation-pressure-like curvature, not a dynamical reconstruction
 const w=.032+s.width*(.085*d+.061*d*d),h=.017+(.041*d+.014*d*d);
 const cr=cross+.15*t*Math.sin(s.phase+4*t+cross*3);
 return [s.foot[0]+d*ax+bend*.29+w*cr*.81+h*depth*.35,
         s.foot[1]+d*s.axis[1]*(1-.20*t)+bend*.36+w*cr*.22+h*depth*.52,
         s.foot[2]+d*az-bend*.62+w*cr*.57-h*depth*.77+(.25*cr*cr+.14*Math.sin(5*cr+7*t))*d*t];
}
