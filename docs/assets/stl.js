// STL reading and normal smoothing with no dependencies.
// Shared by the in-page viewer (viewer.js) and the Node thumbnailer (tools/render-thumbs.mjs).

/**
 * Read a binary or ASCII STL.
 * @param {ArrayBuffer|Uint8Array} buf
 * @returns {Float32Array} triangle soup, nine numbers (three xyz corners) per triangle
 */
export function parseSTL(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

  if (u8.byteLength >= 84) {
    const count = dv.getUint32(80, true);
    if (84 + count * 50 === u8.byteLength) {
      const pos = new Float32Array(count * 9);
      for (let i = 0, o = 96; i < count; i++, o += 50) {
        for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(o + k * 4, true);
      }
      return pos;
    }
  }

  const text = new TextDecoder().decode(u8);
  const out = [];
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) out.push(+m[1], +m[2], +m[3]);
  if (out.length === 0 || out.length % 9 !== 0) throw new Error('Not a readable STL file');
  return new Float32Array(out);
}

/** Axis-aligned bounds of a triangle soup. */
export function bounds(pos) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      const v = pos[i + a];
      if (v < min[a]) min[a] = v;
      if (v > max[a]) max[a] = v;
    }
  }
  return { min, max };
}

/** Grow bounds `a` to include bounds `b` (either may be null). */
export function unionBounds(a, b) {
  if (!a) return b && { min: [...b.min], max: [...b.max] };
  if (!b) return a;
  return {
    min: a.min.map((v, i) => Math.min(v, b.min[i])),
    max: a.max.map((v, i) => Math.max(v, b.max[i])),
  };
}

/**
 * Per-corner normals. Corners that share a position are blended when their faces meet at
 * less than `creaseDeg`, so eggs look round while brackets keep their hard edges.
 * @returns {Float32Array} nine numbers per triangle, matching `pos`
 */
export function smoothNormals(pos, creaseDeg = 38) {
  const tris = pos.length / 9;
  const faceN = new Float32Array(tris * 3); // unit normal
  const faceW = new Float32Array(tris); // twice the area, used as the blend weight

  for (let t = 0; t < tris; t++) {
    const o = t * 9;
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
    const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    faceW[t] = len;
    if (len > 0) {
      faceN[t * 3] = nx / len;
      faceN[t * 3 + 1] = ny / len;
      faceN[t * 3 + 2] = nz / len;
    }
  }

  // Weld corners on a 2^17 grid across the bounding box. Three 17-bit cells fit one exact double.
  const { min, max } = bounds(pos);
  const span = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-9);
  const inv = 131071 / span;
  const ids = new Uint32Array(tris * 3);
  const seen = new Map();
  for (let c = 0; c < tris * 3; c++) {
    const ix = Math.round((pos[c * 3] - min[0]) * inv);
    const iy = Math.round((pos[c * 3 + 1] - min[1]) * inv);
    const iz = Math.round((pos[c * 3 + 2] - min[2]) * inv);
    const key = ix + iy * 131072 + iz * 17179869184;
    let id = seen.get(key);
    if (id === undefined) {
      id = seen.size;
      seen.set(key, id);
    }
    ids[c] = id;
  }

  // Faces around each welded point, stored as one flat list with offsets.
  const start = new Uint32Array(seen.size + 1);
  for (let c = 0; c < ids.length; c++) start[ids[c] + 1]++;
  for (let i = 0; i < seen.size; i++) start[i + 1] += start[i];
  const fill = start.slice(0, seen.size);
  const around = new Uint32Array(ids.length);
  for (let c = 0; c < ids.length; c++) around[fill[ids[c]]++] = (c / 3) | 0;

  const cosCrease = Math.cos((creaseDeg * Math.PI) / 180);
  const out = new Float32Array(tris * 9);
  for (let c = 0; c < ids.length; c++) {
    const t = (c / 3) | 0;
    const ax = faceN[t * 3], ay = faceN[t * 3 + 1], az = faceN[t * 3 + 2];
    let sx = 0, sy = 0, sz = 0;
    for (let k = start[ids[c]]; k < start[ids[c] + 1]; k++) {
      const f = around[k];
      const bx = faceN[f * 3], by = faceN[f * 3 + 1], bz = faceN[f * 3 + 2];
      if (ax * bx + ay * by + az * bz >= cosCrease) {
        sx += bx * faceW[f];
        sy += by * faceW[f];
        sz += bz * faceW[f];
      }
    }
    const len = Math.hypot(sx, sy, sz);
    if (len > 0) {
      out[c * 3] = sx / len;
      out[c * 3 + 1] = sy / len;
      out[c * 3 + 2] = sz / len;
    } else {
      out[c * 3] = ax;
      out[c * 3 + 1] = ay;
      out[c * 3 + 2] = az;
    }
  }
  return out;
}

/** '#b8352a' -> [0.72, 0.21, 0.16] */
export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
