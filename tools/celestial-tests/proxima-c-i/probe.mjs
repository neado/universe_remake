import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BOREAS, geometry, isBoreasOrbit, sampleSurface} from '../../../src/celestial-observers/proxima-c-i/index.mjs';

const native = {view: 'orbit', systemId: 'alpha-centauri', body: {id: 'proxima-c-i', isMoon: true, parentId: 'proxima-c'}};
const near = (a,b,eps=1e-10) => assert.ok(Math.abs(a-b)<eps, String(a)+' is not near '+String(b));

test('exact native identity requires orbit, parent, system and moon status', () => {
  assert.equal(BOREAS.route, 'atlas-orbit:proxima-c-i');
  assert.equal(BOREAS.classification, 'fictional-satellite');
  assert.equal(isBoreasOrbit(native), true);
  for (const body of [
    {...native.body,id:'proxima-c-ii'}, {...native.body,id:'proxima-b-i'},
    {...native.body,id:'prefix-proxima-c-i'}, {...native.body,id:'proxima-c-i:other'},
    {...native.body,isMoon:false}, {...native.body,parentId:'proxima-b'}, undefined
  ]) assert.equal(isBoreasOrbit({...native,body}), false);
  assert.equal(isBoreasOrbit({...native,view:'solar'}), false);
  assert.equal(isBoreasOrbit({...native,systemId:'sol'}), false);
});

test('orthographic sphere has correct phase fractions and near-unit source', () => {
  for (const [angle, lit] of [[0,1],[60,.75],[90,.5],[120,.25],[180,0]]) {
    const g=geometry(angle);
    near(g.illuminated,lit); near(Math.hypot(...g.star),1,0.00001);
  }
  assert.equal(geometry(-14).angle, 0);
  assert.equal(geometry(182).angle, 180);
  assert.throws(() => geometry(NaN), TypeError);
  assert.throws(() => geometry(64,'bad'), TypeError);
});

test('fictional shadow uses separately indicated attenuation without altering phase', () => {
  const night=geometry(88,'occultation');
  assert.equal(night.attenuation, .075);
  near(night.illuminated,geometry(88,'natural').illuminated);
  assert.equal(geometry(58,'occultation').attenuation,1);
  near(geometry(75,'occultation').attenuation, geometry(101,'occultation').attenuation);
  assert.ok(geometry(103,'occultation').attenuation > night.attenuation);
});

test('illuminated center brightens, with a bounded sampled palette', () => {
  const full=sampleSurface(0,0,1,geometry(0));
  const night=sampleSurface(0,0,1,geometry(180));
  assert.ok(full[0] > night[0]+100);
  for (const mode of ['natural','survey','occultation']) {
    for (const x of [-1,-.5,0,.5,1]) {
      const y=0,z=Math.sqrt(1-x*x),g=geometry(86,mode);
      const color=sampleSurface(x,y,z,g,mode);
      assert.deepEqual(color, sampleSurface(x,y,z,g,mode));
      assert.ok(color.every(v => Number.isFinite(v) && v>=0 && v<=255));
    }
  }
});

test('survey pseudo-color does not imply real lighting or change with phase', () => {
  for (const x of [-.6,0,.6]) {
    const z=Math.sqrt(1-x*x);
    const survey=sampleSurface(x,0,z,geometry(0,'survey'),'survey');
    assert.deepEqual(survey,sampleSurface(x,0,z,geometry(179,'survey'),'survey'));
    assert.notDeepEqual(survey,sampleSurface(x,0,z,geometry(0),'natural'));
  }
});
