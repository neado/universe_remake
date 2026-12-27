import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {courtyardTerrain} from '../src/scene/future-ground-assets.js';
import * as THREE from 'three';
import { createFrostStarship } from '../src/scene/frost-starship.js';
import { createCourtyardDock, RING_BERTH_HEIGHT } from '../src/scene/courtyard-dock.js';
import { SHIP_IDS } from '../src/data/ship-catalog.js';
import { createAuroraField } from '../src/scene/aurora-field.js';
import { prepareCourtyard } from '../src/courtyard-play.js';
import { createSurvey } from '../src/aurora-survey.js';
import { terrainHeight } from '../src/world-data.js';

const seed = 'ATLAS-7:earth';
const survey = createSurvey({ seed }, new Set());
prepareCourtyard(survey);
const main = await readFile(new URL('../src/scene.js',import.meta.url),'utf8');
assert.match(main,/function craft\(\) \{\s+const ship = createFrostStarship\(/);
const controls = await readFile(new URL('../src/main.js',import.meta.url),'utf8');
assert.match(controls,/!manualEarth && state\.view === 'orbit' && entryView\?\.first &&\s*flightWorld\(target, isMoon, state\.systemSpec\?\.id\) === 'earth'\) entryView\.first = false/);
assert.match(main,/const parked = craft\(\)/);
assert.match(main,/const pilot = craft\(\)/);
assert.match(main,/RING_BERTH_HEIGHT - .57 \+ field.liftHeight\(\)/);
const ground = courtyardTerrain(terrainHeight, seed);
for (const x of [-5,0,5]) for (const z of [-1,7,11]) assert.equal(ground(x,z),ground(0,7),'deck and apron share a level foundation');
const ship = createFrostStarship();
ship.userData.filigree.rotation.y = Math.PI;
assert.equal(ship.getObjectByName('Starship_RibbonPivot').children.length,3);
assert.equal(ship.name,'FrostFiligreeStarship');
const scene = new THREE.Scene();
const field = createAuroraField(seed, ground, survey.sites, ship, () => () => {}, scene, { courtyard: true });
const dock = ship.parent.parent.parent;
assert.equal(dock.name, 'Courtyard • independent landing lift');
assert.equal(dock.position.x, survey.sites[0].x);
assert.equal(dock.position.z, survey.sites[0].z);
assert.equal(survey.sites[0].hatch.x, 0);
assert.equal(survey.sites[0].hatch.z, survey.sites[0].z - 5.05, 'the boarding marker is outside the hull and the lift');
assert.equal(dock.getObjectByName('Berth A • sliding passenger hatch').parent.name,
  'Hatch portal • forward of ship');
assert.equal(dock.getObjectByName('Landing platform • ship only').getObjectByName('FrostFiligreeStarship'), ship);
assert.equal(dock.getObjectByName('Berth A • forward hatch'), undefined, 'old overlapping shell door is removed');

dock.updateMatrixWorld(true);
const localShipBounds = new THREE.Box3().setFromObject(ship);
const portal = dock.getObjectByName('Hatch portal • forward of ship');
const portalBounds = new THREE.Box3().setFromObject(portal);
assert(portalBounds.max.z < localShipBounds.min.z - .1,
  `portal is clear ahead of the ship nose: portal max z ${portalBounds.max.z}, hull min z ${localShipBounds.min.z}`);
assert(localShipBounds.min.z - survey.sites[0].hatch.z > 1, 'passengers stay clear of the ship nose');
assert(portalBounds.max.x < -1.5, 'the airlock leaves the walking lane open');
const corridor = dock.getObjectByName('Passenger corridor walking surface');
assert(corridor, 'a separately named walkable corridor exists');
const sampleFootY = dock.userData.sampleFootY;
assert.equal(typeof sampleFootY, 'function', 'dock exposes a local foot-height sampler');
const walkingSpot = sampleFootY(0, survey.sites[0].hatch.z - survey.sites[0].z);
assert.equal(walkingSpot, .055, 'foot sampler reports the fixed passenger route height');

const box = new THREE.Box3(), envelope = new THREE.Box3();
let frames = 0, minGap = Infinity;
const coil = dock.getObjectByName('Magnetic induction coil');
assert(coil);
for (const mode of SHIP_IDS) {
  ship.userData.setVariant(mode);
  for(let i=0;i<144;i++) {
    const t=i/24;
    ship.userData.advance(1/24,Math.sin(t)**2);
    dock.updateMatrixWorld(true);
    box.setFromObject(ship,true);
    envelope.union(box);
    minGap=Math.min(minGap,box.min.y-dock.position.y-field.liftHeight()-.22);
    assert(!box.intersectsBox(portalBounds),'ring intersects passenger airlock');
    frames++;
  }
}
assert(minGap>.12,'ring needs clearance above capture coils');
assert.equal(ship.position.y,RING_BERTH_HEIGHT);
const player = { x: 0, z: survey.sites[0].hatch.z, altitude: 0, flying: false };
field.update(survey, player, 1, .25, false);
const raisedHeight = sampleFootY(0, 0);
for (const h of [true,false,true]) {
  field.update(survey,player,1,.1,h);
  let last = sampleFootY(0,-5.05);
  for (let i=0;i<3;i++) {
    const tread = dock.getObjectByName('Berth step '+(i+1));
    const y = sampleFootY(0,tread.position.z);
    assert.equal(y,tread.position.y);
    assert(y > last && y-last <= .2,'accessible climb to the moving deck');
    last=y;
  }
  assert(Math.abs(sampleFootY(0,-4.2)-last)<.015,'the top step meets the circular lip');
}
assert.equal(sampleFootY(4.48,4.48),null,'square corners do not count as circular deck');
assert.equal(field.dockHeight(0,survey.sites[0].hatch.z),dock.position.y+.055);
assert.equal(sampleFootY(0,-3.15),sampleFootY(0,0),'walkway does not cross raised platform');
assert(raisedHeight > .055, 'near-hatch arrival raises the berth platform');
assert(dock.getObjectByName('Berth A • sliding passenger hatch').position.y > 0, 'near-hatch arrival slides the door open');
player.z = survey.sites[0].z + 30;
field.update(survey, player, 2, .25, true);
assert.equal(sampleFootY(0, 0), .055, 'platform returns to its touchdown datum');
assert.equal(dock.getObjectByName('Berth A • sliding passenger hatch').position.y, 0, 'door closes when the berth is unoccupied');
assert([...dock.children].length > 0);
assert(dock.getObjectByName('Sealed radial deck joints')?.isInstancedMesh,
  'radial deck joints are batched into one instanced resource');
assert.equal(dock.getObjectByName('Sealed radial deck joints').count,16);
assert(dock.getObjectByName('Berth radial markers')?.isInstancedMesh,
  'deck guidance markers share one instanced draw');
assert.equal(dock.getObjectByName('Berth radial markers').count,12);
assert.equal(dock.getObjectByName('Deck anchor housings')?.count,8,
  'eight low profile pressure anchors tie the deck into its perimeter');
assert(dock.getObjectByName('Transfer bay back pearl cladding'),
  'the transfer bay rear wall has a pale armored outer skin');
assert(dock.getObjectByName('Transfer bay vertical panel seams')?.isInstancedMesh,
  'rear armor seams are batched');
const approachLamp=dock.getObjectByName('Approach sequence light');
const defaultLampColor=approachLamp.material.color.getHex();
const approachProbe=createCourtyardDock(createFrostStarship(),survey.sites[0]);
const approachProbeLamp=approachProbe.root.getObjectByName('Approach sequence light');
approachProbe.update(1,1,false,field,player,1/60,10,2);
assert.equal(approachProbeLamp.material.transparent,true,
  'approach indicators support restrained intensity modulation');
assert.notEqual(approachProbeLamp.material.color.getHex(),defaultLampColor,
  'approach telemetry animates the guide lamps');
approachProbe.update(1,1,true,field,player,1/60,0,0);
assert.equal(approachProbeLamp.material.color.getHex(),0xffd28b,
  'zero-metre approach reports the locked amber berth state');

console.log(JSON.stringify({
  status: 'PASS',
  sweptBounds: { min: envelope.min.toArray(), max: envelope.max.toArray() },
  minGap, frames, variants:SHIP_IDS,
  hatchCoordinate: survey.sites[0].hatch,
  platformTouchdownY: .055,
  platformRaisedY: raisedHeight,
  corridorFootY: walkingSpot,
  doorClearOfShip: true,
  instancedDeckJoints: dock.getObjectByName('Sealed radial deck joints').count,
  instancedBerthMarkers: dock.getObjectByName('Berth radial markers').count,
  instancedDeckAnchors: dock.getObjectByName('Deck anchor housings').count,
  approachTelemetry: 'approachHeight metres, approachSpeed metres per second',
  drivingEntityPreserved: ship.name,
}));
