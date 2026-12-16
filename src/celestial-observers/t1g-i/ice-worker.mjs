import {atlas} from './ice.mjs';
const pixels=atlas();
self.postMessage(pixels,[pixels.buffer]);
