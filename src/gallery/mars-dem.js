const WIDTH = 5760;
const HEIGHT = 2880;
const SAMPLE_COUNT = WIDTH * HEIGHT;
const BYTE_COUNT = SAMPLE_COUNT * 2;

async function inflateGzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function decodeMarsElevation(bytes, maxTextureSize) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('bytes must be a Uint8Array');
  if (!Number.isFinite(maxTextureSize) || maxTextureSize < 1) {
    throw new RangeError('maxTextureSize must be a positive number');
  }
  if (maxTextureSize < WIDTH / 2) {
    throw new RangeError(`Mars elevation requires maxTextureSize >= ${WIDTH / 2}`);
  }

  const encoded = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b
    ? await inflateGzip(bytes)
    : bytes;
  if (encoded.length !== BYTE_COUNT) {
    throw new RangeError(`Mars elevation length mismatch: expected ${BYTE_COUNT}, got ${encoded.length}`);
  }

  const downsample = maxTextureSize < WIDTH;
  const width = downsample ? WIDTH / 2 : WIDTH;
  const height = downsample ? HEIGHT / 2 : HEIGHT;
  const data = new Uint8Array(width * height * 2);
  // prepare.mjs stores signed 16-bit deltas in low/high byte planes.
  // Bias the reconstructed metres for linear interpolation as unsigned RG8.
  let elevation = 10000;

  if (!downsample) {
    for (let i = 0, out = 0; i < SAMPLE_COUNT; i++) {
      elevation += ((encoded[i + SAMPLE_COUNT] << 24) >> 16) + encoded[i];
      data[out++] = elevation >>> 8;
      data[out++] = elevation;
    }
  } else {
    const topRowPairSums = new Uint32Array(width);
    let out = 0;
    for (let y = 0; y < HEIGHT; y++) {
      const rowOffset = y * WIDTH;
      let leftElevation = 0;
      for (let x = 0; x < WIDTH; x++) {
        const index = rowOffset + x;
        elevation += ((encoded[index + SAMPLE_COUNT] << 24) >> 16) + encoded[index];
        if (y & 1) {
          if (x & 1) {
            const cell = x >> 1;
            const mean = Math.round((topRowPairSums[cell] + leftElevation + elevation) / 4);
            data[out++] = mean >>> 8;
            data[out++] = mean;
          } else {
            leftElevation = elevation;
          }
        } else if (x & 1) {
          topRowPairSums[x >> 1] += elevation;
        } else {
          topRowPairSums[x >> 1] = elevation;
        }
      }
    }
  }

  return { data, width, height };
}
