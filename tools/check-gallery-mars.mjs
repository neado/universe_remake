import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { decodeMarsElevation } from '../src/gallery/mars-dem.js';

const asset = name => readFile(new URL('../assets/gallery-mars/' + name, import.meta.url));
const { sources, grid } = JSON.parse(await asset('sources.json'));
const compressed = await asset('mars-mola-5760.bin.gz');
const full = await decodeMarsElevation(compressed, 8192);
assert.deepEqual([full.width, full.height], [grid.width, grid.height]);

// Reconstruct signed big-endian MEGDR metres and compare with the original PDS file.
const original = sources.find(file => file.name === 'megt90n000eb.img');
const raw = Buffer.from(full.data);
assert.equal(raw.length, original.bytes);
for (let i = 0; i < raw.length; i += 2) raw.writeInt16BE(raw.readUInt16BE(i) - 10000, i);
assert.equal(createHash('sha256').update(raw).digest('hex'), original.sha256);

// Some HTTP hosts have already inflated the .gz response. Verify every 2x2 cell.
const planes = gunzipSync(compressed);
const low = await decodeMarsElevation(planes, 4096);
assert.deepEqual([low.width, low.height], [grid.width / 2, grid.height / 2]);
const stride = full.width * 2;
for (let i = 0; i < low.width * low.height; i++) {
  const j = Math.floor(i / low.width) * 2 * stride + (i % low.width) * 4;
  const mean = (raw.readInt16BE(j) + raw.readInt16BE(j + 2)
    + raw.readInt16BE(j + stride) + raw.readInt16BE(j + stride + 2)) / 4;
  assert.equal(low.data[i * 2] * 256 + low.data[i * 2 + 1] - 10000, Math.round(mean) || 0);
}
await assert.rejects(decodeMarsElevation(planes.subarray(1), 8192), /length mismatch/);
await assert.rejects(decodeMarsElevation(planes, 2048), /maxTextureSize/);
console.log(JSON.stringify({ ok: true, samples: raw.length / 2, averages: low.data.length / 2 }));
