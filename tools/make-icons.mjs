// Generates the extension/store icons as PNGs. No dependencies: raw PNG
// encoding via node:zlib. Run with `node tools/make-icons.mjs`.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SIZES = [16, 32, 48, 128];
const SS = 4; // supersampling factor, for antialiasing

const BG = [79, 70, 229]; // indigo
const FG = [255, 255, 255];

// --- geometry, in unit coordinates -----------------------------------------

const SPEAKER = [
  [0.20, 0.40], [0.32, 0.40], [0.50, 0.22],
  [0.50, 0.78], [0.32, 0.60], [0.20, 0.60],
];
// An X beside the cone, the conventional "muted" mark.
const STROKE_R = 0.05;
const STROKES = [
  { a: [0.60, 0.33], b: [0.86, 0.67] },
  { a: [0.86, 0.33], b: [0.60, 0.67] },
];

// The glyph is drawn where it reads best, not where it happens to be centered —
// the X's stroke radius pushes its bounding box past the coordinates above. So
// measure the box and shift by whatever it takes to center it. Edit the shapes
// freely; this keeps them centered.
const GLYPH_BOX = (() => {
  const xs = SPEAKER.map((p) => p[0]);
  const ys = SPEAKER.map((p) => p[1]);
  for (const { a, b } of STROKES) {
    xs.push(a[0] - STROKE_R, a[0] + STROKE_R, b[0] - STROKE_R, b[0] + STROKE_R);
    ys.push(a[1] - STROKE_R, a[1] + STROKE_R, b[1] - STROKE_R, b[1] + STROKE_R);
  }
  return {
    dx: 0.5 - (Math.min(...xs) + Math.max(...xs)) / 2,
    dy: 0.5 - (Math.min(...ys) + Math.max(...ys)) / 2,
  };
})();

function inPolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// Distance from p to segment ab, for the round-capped slash.
function distToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function inRoundedRect([x, y], radius) {
  const cx = Math.min(x, 1 - x);
  const cy = Math.min(y, 1 - y);
  if (cx > radius || cy > radius) return true;
  return Math.hypot(radius - cx, radius - cy) <= radius;
}

// --- rendering --------------------------------------------------------------

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  // Thin strokes disappear at 16px, so scale the corner radius with size.
  const radius = size <= 16 ? 0.16 : 0.22;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const p = [(x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size];
          if (!inRoundedRect(p, radius)) continue;
          bg++;
          // Test the glyph in its own centered space.
          const g = [p[0] - GLYPH_BOX.dx, p[1] - GLYPH_BOX.dy];
          const onStroke = STROKES.some((s) => distToSegment(g, s.a, s.b) <= STROKE_R);
          if (inPolygon(g, SPEAKER) || onStroke) fg++;
        }
      }

      const total = SS * SS;
      const alpha = bg / total;
      const i = (y * size + x) * 4;
      if (alpha === 0) continue;
      // Composite glyph over background, then premultiply nothing: straight alpha.
      const mix = fg / bg;
      for (let c = 0; c < 3; c++) {
        px[i + c] = Math.round(BG[c] * (1 - mix) + FG[c] * mix);
      }
      px[i + 3] = Math.round(alpha * 255);
    }
  }
  return px;
}

// --- PNG encoding -----------------------------------------------------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // truecolour with alpha
  // 10..12: deflate / adaptive filtering / no interlace, all zero.

  // Each scanline is prefixed with its filter type byte (0 = none).
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(join(ROOT, "icons"), { recursive: true });
for (const size of SIZES) {
  const out = join(ROOT, "icons", `icon${size}.png`);
  writeFileSync(out, encodePng(size, render(size)));
  console.log(`wrote icons/icon${size}.png`);
}
