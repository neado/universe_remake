import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const SOURCES = [
  ['color', 'assets/gallery-mars/mars-viking-4096.jpg', 'image/jpeg', 'jpg'],
  ['elevation', 'assets/gallery-mars/mars-mola-5760.bin.gz', 'application/octet-stream', 'bin'],
  ...['4-1', '5-1', '5-2', '6-2'].map(id =>
    [id, `assets/gallery-mars/detail/viking-${id}.webp`, 'image/webp', 'webp']),
];

export async function marsFlightDefines(root, out) {
  const assets = {};
  for (const [key, relativePath, mime, extension] of SOURCES) {
    const source = resolve(root, relativePath);
    let bytes;
    try {
      bytes = await readFile(source);
    } catch (error) {
      if (error?.code === 'ENOENT') throw new Error(`Missing Mars flight asset: ${relativePath}`, { cause: error });
      throw error;
    }

    if (out) {
      const digest = createHash('sha256').update(bytes).digest('hex');
      const name = `mars-${key}-${digest}.${extension}`;
      const folder = resolve(out, 'assets/orbit');
      await mkdir(folder, { recursive: true });
      await copyFile(source, resolve(folder, name));
      assets[key] = `assets/orbit/${name}`;
    } else {
      assets[key] = `data:${mime};base64,${bytes.toString('base64')}`;
    }
  }
  return { __MARS_FLIGHT__: JSON.stringify(assets) };
}
