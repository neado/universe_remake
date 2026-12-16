import assert from 'node:assert/strict';
import {heightAt,map} from '../../../src/celestial-observers/edmunds-i/index.js';
const low=map('mask',9,0), high=map('mask',72,0), west=map('mask',9,180);
assert(low.shadow>high.shadow+.02);
assert.notDeepEqual(low.col,west.col);
assert.deepEqual(map('albedo',9,0).col,map('albedo',72,180).col);
assert(heightAt(-.22,.11)>heightAt(-.18,-.12));
assert(low.col.every((v,i)=>i%4!==3||v===255));
console.log('Aurelia: low/high sun, opposite shadow, illumination-free albedo, central peak and output alpha');
