// Geometry in fixed comet-local coordinates, scaled by a nominal front radius.
// Six separated angular intervals: there is neither a rear hemisphere nor a closed ring.
const fragments=[[-1.45,-.98],[-.92,.36],[.43,.80],[.88,1.41]];
export {fragments};
export function point(j,theta,s){
 const twist=theta+.11*Math.sin(2.7*theta+.45*j)+.23*j+.059*s+.071*s*Math.cos(5.1*theta+.7*j);
 const width=(j?.135:.175)*(.72+.24*Math.cos(3*theta+j));
 const front=.91+.09*Math.cos(theta*1.4-.6*j)+.044*Math.sin(3.2*theta+.8*j)+.018*Math.cos(9.7*theta+j);
 const r=front+s*width+.013*Math.sin(14*theta+2*s+.8*j);
 const bend=.26*Math.sin(1.8*theta+.8*j)+(.64-.88*j)+s*(.15+.063*Math.cos(3.8*theta));
 return [r*Math.cos(twist)*.94-.14*Math.sin(twist),r*Math.sin(twist)*.96+.12, bend+.08*Math.cos(2*theta)*s*s];
}
