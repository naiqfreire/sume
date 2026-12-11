/*
 * Generates the PWA PNG icons without external dependencies so the assets can
 * be regenerated with `npm run icons --workspace web`.
 *
 * The mark is a cream H3-style hexagon inside a primary-green tile.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const PRIMARY = [47, 107, 79];
const CREAM = [246, 244, 238];
const SUPERSAMPLE = 4;

const OUTPUT_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../public/icons',
);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);

  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(size, rgba) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);

  for (let y = 0; y < size; y += 1) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function insideRoundedSquare(x, y, size, radius) {
  const min = radius;
  const max = size - radius;
  const cx = Math.min(Math.max(x, min), max);
  const cy = Math.min(Math.max(y, min), max);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius;
}

function hexagon(size, radius) {
  const center = size / 2;
  return Array.from({ length: 6 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 3;
    return [
      center + radius * Math.cos(angle),
      center + radius * Math.sin(angle),
    ];
  });
}

function insidePolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const crosses = yi > y !== yj > y;
    if (crosses && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function blend(destination, source, alpha) {
  const outAlpha = alpha + destination[3] * (1 - alpha);
  if (outAlpha <= 0) return [0, 0, 0, 0];

  return [
    (source[0] * alpha + destination[0] * destination[3] * (1 - alpha)) /
      outAlpha,
    (source[1] * alpha + destination[1] * destination[3] * (1 - alpha)) /
      outAlpha,
    (source[2] * alpha + destination[2] * destination[3] * (1 - alpha)) /
      outAlpha,
    outAlpha,
  ];
}

function renderIcon(size, { maskable }) {
  const outer = hexagon(
    size,
    size * (maskable ? 0.3 : 0.32),
  );
  const inner = hexagon(size, size * (maskable ? 0.17 : 0.18));
  const cornerRadius = size * 0.19;
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  const data = Buffer.alloc(size * size * 4);
  const step = 1 / SUPERSAMPLE;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let tileHits = 0;
      let outerHits = 0;
      let innerHits = 0;

      for (let sy = 0; sy < SUPERSAMPLE; sy += 1) {
        for (let sx = 0; sx < SUPERSAMPLE; sx += 1) {
          const x = px + (sx + 0.5) * step;
          const y = py + (sy + 0.5) * step;
          if (maskable || insideRoundedSquare(x, y, size, cornerRadius)) {
            tileHits += 1;
          }
          if (insidePolygon(x, y, outer)) outerHits += 1;
          if (insidePolygon(x, y, inner)) innerHits += 1;
        }
      }

      let pixel = maskable
        ? [PRIMARY[0], PRIMARY[1], PRIMARY[2], 1]
        : [0, 0, 0, 0];

      if (maskable) {
        pixel = blend(pixel, CREAM, outerHits / samples);
      } else {
        pixel = blend(pixel, PRIMARY, tileHits / samples);
        pixel = blend(pixel, CREAM, outerHits / samples);
      }
      pixel = blend(pixel, PRIMARY, innerHits / samples);

      const offset = (py * size + px) * 4;
      data[offset] = Math.round(pixel[0]);
      data[offset + 1] = Math.round(pixel[1]);
      data[offset + 2] = Math.round(pixel[2]);
      data[offset + 3] = Math.round(pixel[3] * 255);
    }
  }

  return encodePng(size, data);
}

mkdirSync(OUTPUT_DIR, { recursive: true });

const targets = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
];

for (const target of targets) {
  const png = renderIcon(target.size, { maskable: target.maskable });
  writeFileSync(join(OUTPUT_DIR, target.file), png);
  console.log(`generated ${target.file} (${png.length} bytes)`);
}
