// Optional offline repack. The gallery build consumes the checked-in WebP tiles.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const [rawDir, outDir] = process.argv.slice(2);
if (!rawDir || !outDir) throw new Error('Usage: node tools/prepare-mars-detail.mjs <rawDir> <outDir>');
const { sources } = JSON.parse(await readFile(new URL('../assets/gallery-mars/sources.json', import.meta.url)));
const run = promisify(execFile);
const hash = data => createHash('sha256').update(data).digest('hex');
const tileSize = 2880;
const files = {};
const inputs = [];
await mkdir(outDir, { recursive: true });

// Decode the same luminance used by the gallery shader, without changing scale.
const dust = '0.7*r(X,Y)+0.25*g(X,Y)+0.05*b(X,Y)';
const gray = `format=rgb24,geq=r='${dust}':g='${dust}':b='${dust}',format=gray`;
for (const side of ['n', 's']) {
  const centres = ['045', '135', '225', '315'];
  for (const [col, centre] of centres.entries()) {
    const name = `viking-${side}${centre}.png`;
    const src = resolve(rawDir, name);
    const png = await readFile(src);
    const sha256 = hash(png);
    if (sources.find(s => s.name === name)?.sha256 !== sha256 ||
        png.readUInt32BE(16) !== tileSize*2 || png.readUInt32BE(20) !== tileSize*2) {
      throw new Error('Unexpected Viking source ' + name);
    }
    inputs.push({ name, sha256 });
    for (let j = 0; j < 2; ++j) for (let i = 0; i < 2; ++i) {
      const key = `viking-${col*2+i}-${(side === 'n' ? 0 : 2)+j}.webp`;
      const dest = resolve(outDir, key);
      const crop = `crop=${tileSize}:${tileSize}:${i*tileSize}:${j*tileSize}`;
      await run('ffmpeg', ['-hide_banner','-loglevel','error','-y','-i',src,'-vf',crop+','+gray,
        '-frames:v','1','-c:v','libwebp','-lossless','0','-quality','93','-compression_level','6',dest],
      { windowsHide: true });
      const bytes = await readFile(dest);
      files[key] = { bytes: bytes.length, sha256: hash(bytes) };
      console.log(key, bytes.length);
    }
  }
}
const manifest = { width: 23040, height: 11520, tileSize, files, sources: inputs };
await writeFile(resolve(outDir, 'detail.json'), JSON.stringify(manifest, null, 2) + '\n');
