import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([length, name, data, crc]);
}

function inPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function makePng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const car = [
    [0.18, 0.6], [0.28, 0.45], [0.72, 0.45],
    [0.82, 0.6], [0.82, 0.72], [0.18, 0.72],
  ];
  const wheels = [[0.32, 0.72, 0.075], [0.68, 0.72, 0.075]];

  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      let r = 8;
      let g = 10;
      let b = 15;

      const margin = 0.1;
      const edge = 0.9;
      const radius = 0.18;
      const cx = Math.min(Math.max(nx, margin + radius), edge - radius);
      const cy = Math.min(Math.max(ny, margin + radius), edge - radius);
      const rounded =
        nx >= margin && nx <= edge && ny >= margin && ny <= edge &&
        Math.hypot(nx - cx, ny - cy) <= radius;

      if (rounded) {
        r = 70; g = 144; b = 255;
      }
      if (rounded && inPolygon(nx, ny, car)) {
        r = 245; g = 247; b = 251;
      }
      if (rounded && wheels.some(([wx, wy, wr]) => Math.hypot(nx - wx, ny - wy) <= wr)) {
        r = 8; g = 10; b = 15;
      }

      const pixel = row + 1 + x * 4;
      raw[pixel] = r;
      raw[pixel + 1] = g;
      raw[pixel + 2] = b;
      raw[pixel + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export function writeTenantIcons(folder) {
  mkdirSync(folder, { recursive: true });
  const icons = [
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["apple-touch-icon.png", 180],
  ];
  for (const [name, size] of icons) {
    writeFileSync(join(folder, name), makePng(size));
  }
  return icons.map(([name]) => name);
}
