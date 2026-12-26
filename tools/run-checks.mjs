import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname, '..');
const CACHE_SCHEMA_VERSION = 1;

function parseArgs(argv) {
  let profile = 'targeted';
  let noCache = false;
  const files = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--profile' && argv[i + 1]) {
      profile = argv[++i];
    } else if (argv[i] === '--no-cache') {
      noCache = true;
    } else if (argv[i] === '--files') {
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        files.push(argv[++i]);
      }
    }
  }
  return { profile: profile === 'quick' ? 'quick' : 'targeted', noCache, files };
}

function createLogDir() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const hms = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const preferred = `D:\\SolarAtlasLogs\\univee-remake2-${ymd}\\checks-${hms}`;
  try {
    mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = resolve(root, `.cache/check-logs/checks-${ymd}-${hms}`);
    mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function resolveCachePath() {
  const preferredDir = 'D:\\SolarAtlasLogs\\univee-remake2-cache';
  const probePath = resolve(preferredDir, '.write-probe');
  try {
    mkdirSync(preferredDir, { recursive: true });
    writeFileSync(probePath, 'ok', 'utf8');
    return resolve(preferredDir, 'check-cache.json');
  } catch {
    const fallbackDir = resolve(root, '.cache');
    mkdirSync(fallbackDir, { recursive: true });
    return resolve(fallbackDir, 'check-cache.json');
  }
}

function loadCache(cachePath) {
  try {
    if (!existsSync(cachePath)) return { schemaVersion: CACHE_SCHEMA_VERSION, entries: {} };
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8'));
    if (parsed?.schemaVersion !== CACHE_SCHEMA_VERSION || typeof parsed.entries !== 'object') {
      return { schemaVersion: CACHE_SCHEMA_VERSION, entries: {} };
    }
    return parsed;
  } catch {
    return { schemaVersion: CACHE_SCHEMA_VERSION, entries: {} };
  }
}

function listDirFiles(relDir, filterFn = null) {
  const absDir = resolve(root, relDir);
  if (!existsSync(absDir)) return [];
  const collected = [];
  const stack = [absDir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const abs = resolve(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(abs);
      } else if (entry.isFile()) {
        const rel = relative(root, abs).replace(/\\/g, '/');
        if (!filterFn || filterFn(rel)) collected.push(rel);
      }
    }
  }
  return collected;
}

const moduleDepCache = new Map();
function collectModuleGraph(entryRel, visited = new Set()) {
  const norm = entryRel.replace(/\\/g, '/');
  if (visited.has(norm)) return visited;
  const abs = resolve(root, norm);
  if (!existsSync(abs)) return visited;
  visited.add(norm);
  if (!/\.(m?js)$/.test(norm)) return visited;

  let specifiers = moduleDepCache.get(norm);
  if (!specifiers) {
    const code = readFileSync(abs, 'utf8');
    specifiers = [];
    const re = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]\s*\)|new\s+URL\s*\(\s*['"](\.[^'"]+)['"]/g;
    let m;
    while ((m = re.exec(code)) !== null) {
      specifiers.push(m[1] || m[2] || m[3]);
    }
    moduleDepCache.set(norm, specifiers);
  }
  for (const spec of specifiers) {
    const depAbs = resolve(dirname(abs), spec);
    if (existsSync(depAbs) && statSync(depAbs).isFile()) {
      collectModuleGraph(relative(root, depAbs), visited);
    }
  }
  return visited;
}

const fileDigestCache = new Map();
function getFileDigest(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  if (fileDigestCache.has(norm)) return fileDigestCache.get(norm);
  const abs = resolve(root, norm);
  if (!existsSync(abs)) {
    fileDigestCache.set(norm, 'MISSING');
    return 'MISSING';
  }
  const digest = createHash('sha256').update(readFileSync(abs)).digest('hex');
  fileDigestCache.set(norm, digest);
  return digest;
}

function computeInputHash(stepId, inputFiles) {
  const unique = [...new Set(inputFiles.map((f) => f.replace(/\\/g, '/')))].sort();
  const h = createHash('sha256');
  h.update(`schema:${CACHE_SCHEMA_VERSION}|step:${stepId}|node:${process.version}\n`);
  for (const rel of unique) {
    h.update(`${rel}:${getFileDigest(rel)}\n`);
  }
  return { hash: h.digest('hex'), inputCount: unique.length };
}

function verifyOutputs(outputs = []) {
  if (!outputs.length) return true;
  return outputs.every(({ path: rel, size }) => {
    const abs = resolve(root, rel);
    return existsSync(abs) && statSync(abs).size === size;
  });
}

function snapshotOutputs(relPaths = []) {
  return relPaths.map((rel) => {
    const abs = resolve(root, rel);
    return { path: rel, size: existsSync(abs) ? statSync(abs).size : -1 };
  });
}

function runNodeStep(id, cmd, args, logDir) {
  const t0 = Date.now();
  const res = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  const durationMs = Date.now() - t0;
  const exitCode = res.status ?? 1;
  const combined = `=== CMD: ${cmd} ${args.join(' ')} ===\n[EXIT ${exitCode} in ${durationMs}ms]\n--- STDOUT ---\n${res.stdout || ''}\n--- STDERR ---\n${res.stderr || ''}\n`;
  const logPath = resolve(logDir, `${id}.log`);
  writeFileSync(logPath, combined, 'utf8');

  let errorSummary = null;
  if (exitCode !== 0) {
    const tail = (res.stderr || res.stdout || '').trim().split(/\r?\n/).slice(-8).join(' | ');
    errorSummary = tail.slice(0, 320) || `Exited with ${exitCode}`;
  }
  return {
    id,
    status: exitCode === 0 ? 'PASS' : 'FAIL',
    exitCode,
    durationMs,
    logPath,
    ...(errorSummary ? { errorSummary } : {}),
  };
}

const { profile, noCache, files } = parseArgs(process.argv.slice(2));
const logDir = createLogDir();
// An isolated verification must not replace the shared cache on completion.
const cachePath = noCache ? null : resolveCachePath();
const cache = noCache ? { schemaVersion: CACHE_SCHEMA_VERSION, entries: {} } : loadCache(cachePath);

const allProbes = [
  ['probe-flight', 'src/explore/flight-controller.probe.mjs'],
  ['probe-warp', 'src/explore/warp-framing.probe.mjs'],
  ['check-sky-passes', 'tools/check-sky-passes.mjs'],
  ['check-echo-routes', 'tools/check-echo-routes.mjs'],
  ['check-pass-resume', 'tools/check-pass-resume.mjs'],
  ['check-expeditions', 'tools/check-expeditions.mjs'],
  ['check-free-drift', 'tools/check-free-drift.mjs'],
  ['check-flight-systems', 'tools/check-flight-systems.mjs'],
  ['check-arrival-paths', 'tools/check-arrival-paths.mjs'],
  ['check-flypast', 'tools/check-flypast.mjs'],
  ['check-flight-lens', 'tools/check-flight-lens.mjs'],
  ['probe-harbour', 'src/explore/harbour.probe.mjs'],
  ['probe-delivery', 'src/explore/delivery.probe.mjs'],
  ['probe-explore-save', 'src/explore/explore-save.probe.mjs'],
  ['probe-surface-walk', 'src/explore/surface-walk.probe.mjs'],
  ['probe-elysanthem-design', 'src/explore/elysanthem-design.probe.mjs'],
  ['probe-dyson-weave', 'src/explore/dyson-weave.probe.mjs'],
  ['probe-encounter', 'src/encounter-model.probe.mjs'],
  ['probe-ledger', 'src/expedition-ledger.probe.mjs'],
  ['probe-galaxy', 'src/galaxy-layout.probe.mjs'],
  ['probe-procedural', 'src/procedural-catalog.probe.mjs'],
  ['probe-asset-pipeline', 'src/combat/asset-pipeline.probe.mjs'],
  ['probe-combat-sim', 'src/combat/combat-sim.probe.mjs'],
  ['check-combat-integration', 'tools/check-combat-integration.mjs'],
  ['check-aurora', 'tools/check-aurora.mjs'],
  ['check-aurora-motion', 'tools/check-aurora-motion.mjs'],
  ['check-aurora-trial', 'tools/check-aurora-trial.mjs'],
  ['check-aurora-body', 'tools/check-aurora-body.mjs'],
  ['check-atlas-visual', 'tools/check-atlas-visual.mjs'],
  ['check-destinations', 'tools/check-destinations.mjs'],
  ['check-atlas-flight-catalog', 'tools/check-atlas-flight-catalog.mjs'],
  ['check-landing-grid', 'tools/check-landing-grid.mjs'],
  ['check-terrain-detail', 'tools/check-terrain-detail.mjs'],
  ['test-atlas-return', 'tools/test-atlas-return.mjs'],
  ['check-celestial-showcase', 'tools/check-celestial-showcase.mjs'],
  ['check-atlas-free-flight', 'tools/check-atlas-free-flight.mjs'],
  ['check-scale-warp-tunnel', 'tools/check-scale-warp-tunnel.mjs'],
  ['check-stargate-portal', 'tools/check-stargate-portal.mjs'],
  ['check-ice-giants-and-moons', 'tools/check-ice-giants-and-moons.mjs'],
  ['check-elysanthem-style', 'tools/check-elysanthem-style.mjs'],
  ['check-dyson-array-elysanthem', 'tools/check-dyson-array-elysanthem.mjs'],
  ['check-save-fusion', 'tools/check-save-fusion.mjs'],
  ['check-surface-upgrades', 'tools/check-surface-upgrades.mjs'],
  ['check-grand-orbit', 'tools/check-grand-orbit.mjs'],
  ['check-atlas-warp-drive', 'tools/check-atlas-warp-drive.mjs'],
  ['check-flight-framing', 'tools/check-flight-framing.mjs'],
  ['check-wonder-expedition', 'tools/check-wonder-expedition.mjs'],
  ['check-explore-celestials', 'tools/check-explore-celestials.mjs'],
  ['check-warp-scale-cinema', 'tools/check-warp-scale-cinema.mjs'],
];

const steps = [];
const syntaxTargets = files.length > 0
  ? files.filter((f) => /\.(m?js)$/.test(f) && existsSync(resolve(root, f)))
  : [
      'src/main.js',
      'src/scene.js',
      'src/scene/fps-viewmodel.js',
      'src/combat/asset-pipeline.js',
      'src/combat/character-rig.js',
      'src/combat/combat-scene.js',
      'tools/blender/build_all.mjs',
      'tools/mobile-share-server.mjs',
    ].filter((f) => existsSync(resolve(root, f)));

for (const target of syntaxTargets) {
  const safeId = `syntax-${target.replace(/[^a-zA-Z0-9]+/g, '-')}`;
  steps.push({
    id: safeId,
    cmd: process.execPath,
    args: ['--check', target],
    inputs: [target],
  });
}

const selectedProbes = (profile === 'targeted' && files.length > 0)
  ? allProbes.filter(([, p]) => {
      const touchesCombat = files.some((f) => f.includes('combat') || f.includes('manifest'));
      const touchesMain = files.some((f) => !f.includes('combat'));
      if (p.includes('/explore/')) {
        return files.some(f => f.startsWith('src/explore/') || f === 'assets/combat/atlas-station.glb'
          || ['explore.html', 'tools/build-explore.mjs', 'tools/blender/build_megastructures.py'].includes(f));
      }
      return (p.includes('combat') && touchesCombat) || (!p.includes('combat') && touchesMain);
    })
  : allProbes;

for (const [id, probePath] of selectedProbes) {
  if (existsSync(resolve(root, probePath))) {
    const inputs = [...collectModuleGraph(probePath)];
    if (id === 'probe-asset-pipeline') {
      inputs.push(...listDirFiles('src/combat', (f) => /\.(m?js)$/.test(f)));
    }
    if (id === 'check-expeditions') {
      inputs.push(...listDirFiles('assets/expeditions', f => f.endsWith('.webp')));
    }
    steps.push({ id, cmd: process.execPath, args: [probePath], inputs });
  }
}

if (profile === 'quick') {
  const mainGraph = [...collectModuleGraph('src/main.js')];
  const exploreGraph = [...collectModuleGraph('src/explore/explore-app.js')];
  const combatFiles = listDirFiles('src/combat');
  const combatAssets = listDirFiles('assets/combat');
  const solarAssets = listDirFiles('assets/solar');

  steps.push({
    id: 'build-web',
    cmd: process.execPath,
    args: ['build.mjs'],
    inputs: ['build.mjs', 'index.html', 'package.json', ...mainGraph, 'assets/combat/fps-viewmodel.glb', ...solarAssets],
    outputPaths: ['dist/index.html', 'dist/app.js', 'dist/app.css'],
  });
  steps.push({
    id: 'build-html',
    cmd: process.execPath,
    args: ['build-html.mjs'],
    inputs: ['build-html.mjs', 'index.html', 'package.json', ...mainGraph],
    outputPaths: ['dist/atlas-drift.html'],
  });
  steps.push({
    id: 'build-explore',
    cmd: process.execPath,
    args: ['tools/build-explore.mjs'],
    inputs: ['tools/build-explore.mjs', 'explore.html', 'src/explore/explore.css',
      'package.json', ...exploreGraph, ...combatAssets.filter(f => f.endsWith('.glb')),
      ...listDirFiles('node_modules/three/examples/jsm/libs/draco/gltf')],
    outputPaths: ['dist/explore/atlas-explore.html'],
  });
  steps.push({
    id: 'build-combat',
    cmd: process.execPath,
    args: ['build-combat.mjs'],
    inputs: ['build-combat.mjs', 'combat.html', 'package.json', ...combatFiles, ...combatAssets],
    outputPaths: ['dist/combat/index.html', 'dist/combat/atlas-combat.html', 'dist/combat/combat-app.js'],
  });
}

const results = [];
let overall = 'PASS';
const tStart = Date.now();

for (const step of steps) {
  if (overall !== 'PASS') {
    results.push({ id: step.id, status: 'SKIP', reason: 'Short-circuited by prior failure' });
    continue;
  }

  const { hash, inputCount } = computeInputHash(step.id, step.inputs);
  const cachedEntry = cache.entries[step.id];
  if (
    !noCache
    && cachedEntry
    && cachedEntry.inputHash === hash
    && cachedEntry.status === 'PASS'
    && verifyOutputs(cachedEntry.outputs)
  ) {
    results.push({
      id: step.id,
      status: 'PASS',
      cached: true,
      durationMs: 0,
      inputCount,
      inputHash: hash.slice(0, 12),
      cachedAt: cachedEntry.timestamp,
      logPath: cachedEntry.logPath,
    });
    continue;
  }

  const nodeRes = runNodeStep(step.id, step.cmd, step.args, logDir);
  if (nodeRes.status === 'PASS') {
    cache.entries[step.id] = {
      status: 'PASS',
      inputHash: hash,
      inputCount,
      timestamp: new Date().toISOString(),
      logPath: nodeRes.logPath,
      outputs: snapshotOutputs(step.outputPaths),
    };
  } else {
    delete cache.entries[step.id];
  }
  results.push({
    ...nodeRes,
    cached: false,
    inputCount,
    inputHash: hash.slice(0, 12),
  });
  if (nodeRes.status !== 'PASS') overall = 'FAIL';
}

try {
  if (cachePath) writeFileSync(cachePath, JSON.stringify(cache, null, 2) + '\n', 'utf8');
} catch { /* Non-fatal cache write error */ }

const summary = {
  overall,
  profile,
  cacheEnabled: !noCache,
  cachePath,
  durationMs: Date.now() - tStart,
  logDir,
  passed: results.filter((r) => r.status === 'PASS').length,
  cached: results.filter((r) => r.cached === true).length,
  executed: results.filter((r) => r.cached === false).length,
  failed: results.filter((r) => r.status === 'FAIL').length,
  skipped: results.filter((r) => r.status === 'SKIP').length,
  checks: results,
};

writeFileSync(resolve(logDir, 'results.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
if (overall !== 'PASS') process.exitCode = 1;
