// Separation of the body-centered survey from orbital translation. Does not
// touch game data. Compare these orientation/offsets to the capture log.
import * as T from 'three';import {survey} from '../../../src/celestial-observers/arr-ice/survey.mjs';
const phases=[8,32,59,86];const poses={};
for (const phase of phases){const pose=survey(T,new T.Group(),14,phase/100);poses[phase]={worldOffsetFromPlanet:pose.camWorld.toArray(),lookDirection:pose.fwdWorld.toArray(),radius:14};}
console.log(JSON.stringify(poses));
