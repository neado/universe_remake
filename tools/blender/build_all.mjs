import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname, '../..');

function findBlender() {
  const candidates = [
    process.env.BLENDER_BIN,
    'D:\\Tools\\blender\\blender.exe',
    'D:\\Apps\\Blender\\5.2.1\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.2\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.3\\blender.exe',
    'blender',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (bin === 'blender' || existsSync(bin)) {
      const probe = spawnSync(bin, ['--version'], { encoding: 'utf8' });
      if (probe.status === 0) return bin;
    }
  }
  throw new Error('Blender executable not found. Set BLENDER_BIN or install Blender at D:\\Tools\\blender\\blender.exe');
}

function getLogDir() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const hms = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  const preferred = `D:\\SolarAtlasLogs\\univee-remake2-${ymd}\\blender-${hms}`;
  try {
    mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = resolve(root, `.cache/blender-logs/run-${ymd}-${hms}`);
    mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

const blender = findBlender();
const logDir = getLogDir();

const jobs = [
  { name: 'fps-viewmodel', script: 'tools/blender/build_fps_viewmodel.py', out: 'assets/combat/fps-viewmodel.glb' },
  { name: 'ex27-orion', script: 'tools/blender/upgrade_ex27_orion.py', out: 'assets/combat/ex27-orion.glb' },
  { name: 'eva-explorer', script: 'tools/blender/rig_eva_explorer.py', out: 'assets/combat/eva-explorer.glb' },
  { name: 'earth-epic', script: 'tools/blender/build_earth_epic.py', out: 'assets/solar/earth-epic.glb' },
  { name: 'asteroid-pack', script: 'tools/blender/build_asteroid_pack.py', out: 'assets/solar/asteroid-pack.glb' },
  { name: 'nebula-skybox', script: 'tools/blender/build_nebula_skybox.py', out: 'assets/solar/nebula-skybox.glb' },
];

const summary = { status: 'PASS', blender, logDir, jobs: [] };

for (const job of jobs) {
  const scriptPath = resolve(root, job.script);
  const outPath = resolve(root, job.out);
  if (!existsSync(scriptPath)) {
    summary.jobs.push({ name: job.name, status: 'SKIP', reason: 'Missing script' });
    continue;
  }
  const t0 = Date.now();
  const res = spawnSync(
    blender,
    ['--background', '--python-exit-code', '1', '--python', scriptPath, '--', outPath],
    { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
  const durationMs = Date.now() - t0;
  const logPath = resolve(logDir, `${job.name}.log`);
  writeFileSync(logPath, `${res.stdout || ''}\n${res.stderr || ''}`, 'utf8');

  if (res.status !== 0) {
    summary.status = 'FAIL';
    const tail = (res.stderr || res.stdout || '').trim().split(/\r?\n/).slice(-10).join(' | ');
    summary.jobs.push({ name: job.name, status: 'FAIL', exitCode: res.status, durationMs, logPath, error: tail });
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
    process.exit(res.status ?? 1);
  }

  const bytes = existsSync(outPath) ? statSync(outPath).size : 0;
  summary.jobs.push({ name: job.name, status: 'PASS', durationMs, bytes, out: job.out, logPath });
}

process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
