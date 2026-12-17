// Fictional cloud tracking, not a measurement of a real exoplanet.
export const epochs=Object.freeze([0,12,36]);
export const flow=Object.freeze([1.8,18,46]);
export function displacement(lat,h){
 if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(h))throw new RangeError('invalid latitude or time');
 return h*flow[0]*Math.cos(Math.PI*(lat-flow[1])/flow[2])*Math.cos(Math.PI*lat/180);
}

