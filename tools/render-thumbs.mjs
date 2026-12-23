#!/usr/bin/env node
// Renders the gallery's card pictures straight from the print files.
//
//   node tools/render-thumbs.mjs            every ready item and prototype in docs/assets/catalog.js
//   node tools/render-thumbs.mjs egg-armor  just the named items
//
// A small software renderer with no dependencies: it reads the STLs, shades them the same way
// the in-page viewer does and writes docs/models/<kit>/<id>.png with a transparent background.

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import zlib from 'node:zlib';
import { parseSTL, smoothNormals, bounds, unionBounds, hexToRgb } from '../docs/assets/stl.js';
import { ITEMS } from '../docs/assets/catalog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = path.join(ROOT, 'docs', 'models');

const W = 640, H = 480; // picture size
const SS = 3; // each output pixel averages SS x SS samples
const FOV = (32 * Math.PI) / 180;
const HOME = [-0.6, 0.42]; // the viewer's opening angle: [turn, tilt] in radians

const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const KEY = norm([-0.45, -0.62, 0.78]);
const FILL = norm([0.72, 0.3, 0.32]);
const SHADE = norm([-0.16, -0.2, 1]); // nearly overhead, for the soft shadow on the floor

function camera(box, look) {
  const [AZ, EL] = look || HOME;
  const { min, max } = box;
  const target = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const r = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  const aspect = W / H;
  const half = Math.min(FOV, 2 * Math.atan(Math.tan(FOV / 2) * aspect)) / 2;
  const dist = (r / Math.sin(half)) * 1.06;
  const eye = [
    target[0] + dist * Math.sin(AZ) * Math.cos(EL),
    target[1] - dist * Math.cos(AZ) * Math.cos(EL),
    target[2] + dist * Math.sin(EL),
  ];
  const z = norm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = norm(cross([0, 0, 1], z));
  const y = cross(z, x);
  const f = 1 / Math.tan(FOV / 2);
  const w = W * SS, h = H * SS;
  /** World point -> [pixel x, pixel y, 1 / distance] */
  const project = (px, py, pz, out, o) => {
    const dx = px - eye[0], dy = py - eye[1], dz = pz - eye[2];
    const depth = -(z[0] * dx + z[1] * dy + z[2] * dz);
    const inv = 1 / depth;
    out[o] = ((x[0] * dx + x[1] * dy + x[2] * dz) * f * inv / aspect * 0.5 + 0.5) * w;
    out[o + 1] = (0.5 - (y[0] * dx + y[1] * dy + y[2] * dz) * f * inv * 0.5) * h;
    out[o + 2] = inv;
  };
  return { eye, project, w, h };
}

function render(parts, look) {
  let box = null;
  for (const p of parts) box = unionBounds(box, bounds(p.pos));
  const cam = camera(box, look);
  const { w, h, eye } = cam;
  const depth = new Float32Array(w * h); // 1/distance, 0 = empty
  const rgb = new Float32Array(w * h * 3);
  const shadow = new Float32Array(w * h);
  const floor = box.min[2];
  const s = new Float64Array(9);
  const g = new Float64Array(9);

  for (const part of parts) {
    const { pos, nor, color } = part;
    for (let t = 0; t < pos.length; t += 9) {
      for (let k = 0; k < 3; k++) {
        const px = pos[t + k * 3], py = pos[t + k * 3 + 1], pz = pos[t + k * 3 + 2];
        cam.project(px, py, pz, s, k * 3);
        const drop = (pz - floor) / SHADE[2];
        cam.project(px - SHADE[0] * drop, py - SHADE[1] * drop, floor, g, k * 3);
      }

      // Floor shadow: coverage only.
      fill(g, w, h, (i) => {
        shadow[i] = 1;
      });

      // The surface itself, with a depth test and per-sample shading.
      fill(s, w, h, (i, a, b, c) => {
        const inv = a * s[2] + b * s[5] + c * s[8];
        if (inv <= depth[i]) return;
        depth[i] = inv;
        let nx = a * nor[t] + b * nor[t + 3] + c * nor[t + 6];
        let ny = a * nor[t + 1] + b * nor[t + 4] + c * nor[t + 7];
        let nz = a * nor[t + 2] + b * nor[t + 5] + c * nor[t + 8];
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        let vx = eye[0] - (a * pos[t] + b * pos[t + 3] + c * pos[t + 6]);
        let vy = eye[1] - (a * pos[t + 1] + b * pos[t + 4] + c * pos[t + 7]);
        let vz = eye[2] - (a * pos[t + 2] + b * pos[t + 5] + c * pos[t + 8]);
        const vl = Math.hypot(vx, vy, vz) || 1;
        vx /= vl; vy /= vl; vz /= vl;
        let facing = nx * vx + ny * vy + nz * vz;
        if (facing < 0) {
          nx = -nx; ny = -ny; nz = -nz;
          facing = -facing;
        }
        const up = 0.5 + 0.5 * nz;
        const d1 = Math.max(nx * KEY[0] + ny * KEY[1] + nz * KEY[2], 0);
        const d2 = Math.max(nx * FILL[0] + ny * FILL[1] + nz * FILL[2], 0);
        const hv = norm([KEY[0] + vx, KEY[1] + vy, KEY[2] + vz]);
        const spec = Math.pow(Math.max(nx * hv[0] + ny * hv[1] + nz * hv[2], 0), 42) * 0.14;
        const rim = Math.pow(1 - facing, 3) * 0.16;
        const lit = d1 * 0.5 + d2 * 0.16;
        rgb[i * 3] = color[0] * (0.31 + 0.21 * up + lit) + spec + rim;
        rgb[i * 3 + 1] = color[1] * (0.28 + 0.24 * up + lit) + spec + rim * 0.96;
        rgb[i * 3 + 2] = color[2] * (0.29 + 0.27 * up + lit) + spec + rim * 0.9;
      });
    }
  }

  blur(shadow, w, h, Math.round(w * 0.014));

  // Average the samples down to the final picture.
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, gg = 0, b = 0, cover = 0, sh = 0;
      for (let j = 0; j < SS; j++) {
        for (let i = 0; i < SS; i++) {
          const k = (y * SS + j) * w + x * SS + i;
          if (depth[k] > 0) {
            r += Math.min(rgb[k * 3], 1);
            gg += Math.min(rgb[k * 3 + 1], 1);
            b += Math.min(rgb[k * 3 + 2], 1);
            cover++;
          } else {
            sh += shadow[k];
          }
        }
      }
      const n = SS * SS;
      const shadeA = (sh / n) * 0.3; // dark, mostly transparent
      const modelA = cover / n;
      const alpha = modelA + shadeA;
      const o = (y * W + x) * 4;
      if (alpha > 0) {
        // The shadow is near-black, so only the model adds colour.
        out[o] = Math.round(((r / n) * 255 + shadeA * 26) / alpha);
        out[o + 1] = Math.round(((gg / n) * 255 + shadeA * 18) / alpha);
        out[o + 2] = Math.round(((b / n) * 255 + shadeA * 13) / alpha);
        out[o + 3] = Math.round(Math.min(alpha, 1) * 255);
      }
    }
  }
  return { png: encodePNG(out, W, H), size: box.max.map((v, i) => v - box.min[i]) };
}

/** Calls `hit(index, a, b, c)` for every sample inside the screen triangle `v` (x, y, _ per corner). */
function fill(v, w, h, hit) {
  const x0 = v[0], y0 = v[1], x1 = v[3], y1 = v[4], x2 = v[6], y2 = v[7];
  const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (area === 0 || !Number.isFinite(area)) return;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
  const k = 1 / area;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const a = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * k;
      const b = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * k;
      const c = 1 - a - b;
      if (a >= 0 && b >= 0 && c >= 0) hit(y * w + x, a, b, c);
    }
  }
}

/** Three box passes, close enough to a Gaussian. */
function blur(buf, w, h, radius) {
  const tmp = new Float32Array(buf.length);
  const pass = (src, dst, n, stride, lines, lineStride) => {
    for (let l = 0; l < lines; l++) {
      const base = l * lineStride;
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += src[base + Math.min(n - 1, Math.max(0, i)) * stride];
      for (let i = 0; i < n; i++) {
        dst[base + i * stride] = sum / (2 * radius + 1);
        sum += src[base + Math.min(n - 1, i + radius + 1) * stride] - src[base + Math.max(0, i - radius) * stride];
      }
    }
  };
  for (let i = 0; i < 3; i++) {
    pass(buf, tmp, w, 1, h, w);
    pass(tmp, buf, h, w, w, 1);
  }
}

function encodePNG(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const wanted = process.argv.slice(2);
const items = ITEMS.filter((it) => (it.status === 'ready' || it.status === 'prototype') && it.model && (!wanted.length || wanted.includes(it.id)));
if (!items.length) {
  console.error('Nothing to render: no ready item with print files matched.');
  process.exit(1);
}
for (const item of items) {
  const dir = path.join(MODELS, item.model.kit);
  const parts = [];
  for (const p of item.model.views[0].parts) {
    const pos = parseSTL(await readFile(path.join(dir, `${p.file}.stl`)));
    parts.push({ pos, nor: smoothNormals(pos), color: hexToRgb(p.color) });
  }
  const { png, size } = render(parts, item.model.views[0].look);
  await writeFile(path.join(dir, `${item.id}.png`), png);
  const tris = parts.reduce((n, p) => n + p.pos.length / 9, 0);
  console.log(`${item.id.padEnd(20)} ${size.map((v) => v.toFixed(1)).join(' x ')} mm  ${tris} triangles  ${(png.length / 1024).toFixed(0)} kB`);
}
