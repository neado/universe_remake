import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const logs = path.join(root, 'logs/cloud-descent');
function latestReport() {
  const files = fs.existsSync(logs) ? fs.readdirSync(logs).map(dir => path.join(logs, dir, 'flight.json')).filter(fs.existsSync) : [];
  // A more recent manoeuvre run can share the parent directory. Keep
  // failed descent captures eligible so that a failure is never skipped.
  const latest = files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
    .find(file => JSON.parse(fs.readFileSync(file, 'utf8')).url?.endsWith('#fly=stratosphere'));
  assert(latest, 'Capture a flight with tools/capture-cloud-descent.cjs first');
  return latest;
}
const reportPath = process.argv[2] ?? latestReport();
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
assert.equal(report.status, 'CAPTURED', report.failure);
assert.equal(report.bundle, sha(path.join(root, 'dist/atlas-drift.html')), 'Stale flight build');
const scenes = ['earth-cloud-model', 'earth-middle-clouds', 'earth-convective-clouds', 'earth-moon-view',
  'entry-view', 'earth-flight-motion', 'earth-wing-wakes', 'earth-boost', 'planet-approach', 'earth-free-flight'];
for (const src of [...scenes.map(s => 'src/scene/' + s + '.js'), 'src/data/flight-scenes.js', 'tools/capture-cloud-descent.cjs']) {
  assert.equal(report.inputs[src], sha(path.join(root, src)), 'Changed since capture: ' + src);
}
assert.match(report.start.title, /ATLAS DRIFT/);
assert.match(report.start.url, /atlas-drift\.html#fly=stratosphere$/);
assert.deepEqual(report.navigations, [report.start.url]);
assert.equal(report.start.stage, '自由飞行');
assert.equal(report.stage, report.start.stage);
assert.deepEqual(report.keys.map(e => [e.type, e.trusted]), [['keydown', true], ['keyup', true]]);
assert.deepEqual(report.errors, []);
assert(!report.error && report.alive && report.done && report.latest.alive && report.after >= 8);
assert.equal(report.lost + report.restored + report.latest.lost, 0);

const { frames } = report;
if (report.videoFrames) {
  assert.equal(report.videoFrames, frames.filter(f => f.km <= 14).length);
  const clip = path.join(path.dirname(reportPath), 'clip');
  for (let i = 0; i < report.videoFrames; i++) {
    assert(fs.statSync(path.join(clip, i + '.jpg')).size > 0, 'Empty video frame ' + i);
  }
}
const focus = frames.filter(f => f.km >= 6 && f.km <= 12);
assert(focus.length >= 120, 'Insufficient samples in the 12–6 km band');
assert.equal(frames[0].km, 32);
assert(frames.at(-1).km >= 5.5 && frames.at(-1).km <= 6);
let maxGap = 0, maxJump = 0, maxSwing = 0;
for (const [i, f] of frames.entries()) {
  for (const k of ['t','km','mean','cloudROI','white','ground','diff','reversal','peakTile']) {
    assert(Number.isFinite(f[k]), 'Missing ' + k + ' at ' + i);
  }
  assert(f.mean > 10 && f.mean < 247, 'Black or white frame ' + i);
  if (!i) continue;
  const prev = frames[i - 1], dt = f.t - prev.t, drop = prev.km - f.km;
  assert(dt > 0 && dt <= (f.km <= 12 && f.km >= 6 ? 250 : 500), 'Sampling gap at ' + i);
  assert(drop >= 0 && drop <= .3, 'Altitude discontinuity at ' + i);
  const swing = Math.abs(f.cloudROI - prev.cloudROI);
  // Screen-space alarms for this daylight descent, not universal flicker metrics.
  assert(f.diff > 0 && swing < 2.5 && f.reversal < .5 && f.peakTile < 12, 'Inspect frame ' + i);
  maxSwing = Math.max(maxSwing, swing);
  maxGap = Math.max(maxGap, dt);
  maxJump = Math.max(maxJump, drop);
}
for (const km of [32,26,20,16,14,12,11,10,9.6,9,8,7.5,7,6.5,6]) {
  const shot = report.captures.find(s => s.name === km + 'km');
  assert(shot && Math.abs(shot.km - km) < .15, 'Missing altitude ' + km);
  assert.equal(shot.t, frames[shot.index].t);
  assert.equal(shot.km, frames[shot.index].km);
  assert.equal(shot.sha256, sha(path.join(path.dirname(reportPath), km + 'km.png')));
}
// Near-white and blue/green pixels are image proxies. Compare only the
// same route, lighting and framing. Snow and water are also counted.
const avg = key => focus.reduce((sum, f) => sum + f[key], 0) / focus.length;
assert(avg('white') < 20 && avg('ground') > 45, 'Review daylight visibility');
const round = x => +x.toFixed(3);
console.log(JSON.stringify({
  status: 'PASS', bundle: report.bundle, frames: frames.length, focusFrames: focus.length,
  startKm: frames[0].km, endKm: frames.at(-1).km, maxJumpKm: round(maxJump),
  maxSampleGapMs: round(maxGap), maxLumaDelta: round(maxSwing),
  nearWhitePct: round(avg('white')), blueGreenPct: round(avg('ground')),
  errors: report.errors.length, contextLoss: report.lost,
}));
