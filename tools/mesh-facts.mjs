#!/usr/bin/env node
// Measures print files, so the numbers on the gallery cards can be checked by anyone.
//
//   node tools/mesh-facts.mjs docs/models/physics-lab/*.stl
//   node tools/mesh-facts.mjs --egg docs/models/physics-lab/egg-hen.stl
//   node tools/mesh-facts.mjs --density 1.27 docs/models/coop-gear/roost-bracket.stl
//
// For every file: size, volume, mass if printed solid, and centre of mass.
// With --egg it also treats the part as a solid of revolution and predicts how it rolls:
// the tilt it rests at on a table, and the radius of the circle it traces.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseSTL, bounds } from '../docs/assets/stl.js';

/** Volume, centre of mass and inertia about the centre of mass (unit density), by summing
 *  signed tetrahedra from the origin to every triangle. Exact for a closed mesh. */
export function solidFacts(pos) {
  let vol = 0;
  const c = [0, 0, 0];
  // Second moments, integral of x_i * x_j over the solid.
  const m = [0, 0, 0, 0, 0, 0]; // xx yy zz xy xz yz
  for (let t = 0; t < pos.length; t += 9) {
    const ax = pos[t], ay = pos[t + 1], az = pos[t + 2];
    const bx = pos[t + 3], by = pos[t + 4], bz = pos[t + 5];
    const cx = pos[t + 6], cy = pos[t + 7], cz = pos[t + 8];
    const v = (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    vol += v;
    c[0] += (v * (ax + bx + cx)) / 4;
    c[1] += (v * (ay + by + cy)) / 4;
    c[2] += (v * (az + bz + cz)) / 4;
    const p = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]];
    const second = (i, j) => {
      // For a tetrahedron with one corner at the origin:
      // integral of x_i x_j = V/20 * (sum of p_i p_j over corners + sum_i * sum_j).
      let s = 0;
      for (const q of p) s += q[i] * q[j];
      return (v / 20) * (s + (p[0][i] + p[1][i] + p[2][i]) * (p[0][j] + p[1][j] + p[2][j]));
    };
    m[0] += second(0, 0); m[1] += second(1, 1); m[2] += second(2, 2);
    m[3] += second(0, 1); m[4] += second(0, 2); m[5] += second(1, 2);
  }
  const com = c.map((x) => x / vol);
  // Shift the second moments to the centre of mass, then form the inertia tensor.
  const xx = m[0] - vol * com[0] * com[0], yy = m[1] - vol * com[1] * com[1], zz = m[2] - vol * com[2] * com[2];
  const xy = m[3] - vol * com[0] * com[1], xz = m[4] - vol * com[0] * com[2], yz = m[5] - vol * com[1] * com[2];
  const inertia = [
    [yy + zz, -xy, -xz],
    [-xy, xx + zz, -yz],
    [-xz, -yz, xx + yy],
  ];
  return { volume: vol, com, inertia };
}

/** Eigenvalues and eigenvectors of a symmetric 3x3 matrix (Jacobi rotations). */
function eigen3(a) {
  const m = a.map((r) => [...r]);
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) off += m[i][j] * m[i][j];
    if (off < 1e-22) break;
    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 3; q++) {
        if (Math.abs(m[p][q]) < 1e-300) continue;
        const theta = (m[q][q] - m[p][p]) / (2 * m[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const cs = 1 / Math.sqrt(t * t + 1), sn = t * cs;
        for (let k = 0; k < 3; k++) {
          const mkp = m[k][p], mkq = m[k][q];
          m[k][p] = cs * mkp - sn * mkq;
          m[k][q] = sn * mkp + cs * mkq;
        }
        for (let k = 0; k < 3; k++) {
          const mpk = m[p][k], mqk = m[q][k];
          m[p][k] = cs * mpk - sn * mqk;
          m[q][k] = sn * mpk + cs * mqk;
        }
        for (let k = 0; k < 3; k++) {
          const vkp = v[k][p], vkq = v[k][q];
          v[k][p] = cs * vkp - sn * vkq;
          v[k][q] = sn * vkp + cs * vkq;
        }
      }
    }
  }
  return [0, 1, 2].map((i) => ({ value: m[i][i], vector: [v[0][i], v[1][i], v[2][i]] }));
}

/**
 * How a solid of revolution rests and rolls on a flat table.
 *
 * It rests where the surface normal at the contact point passes through the centre of mass.
 * The table is then tangent to the egg along one ring, and that ring belongs to a cone whose
 * tip lies on the axis. Rolling without slipping, the egg turns about that tip, so the contact
 * point traces a circle whose radius is the slant distance from the tip to the ring.
 */
export function eggRoll(pos, facts = solidFacts(pos)) {
  // The symmetry axis is the principal axis whose moment stands apart from the other two.
  const e = eigen3(facts.inertia).sort((a, b) => a.value - b.value);
  const axis = e[1].value - e[0].value > e[2].value - e[1].value ? e[0].vector : e[2].vector;
  const roundness = e[0].value / e[2].value; // 1 for a ball

  // Profile: slice the solid across its axis. Each slice's outline is a circle, so the area
  // inside it gives the radius. Distances along the axis are measured from the centre of mass.
  const tris = pos.length / 9;
  const along = new Float64Array(tris * 3);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < tris * 3; i++) {
    const s = (pos[i * 3] - facts.com[0]) * axis[0] + (pos[i * 3 + 1] - facts.com[1]) * axis[1] + (pos[i * 3 + 2] - facts.com[2]) * axis[2];
    along[i] = s;
    if (s < lo) lo = s;
    if (s > hi) hi = s;
  }
  const N = 900;
  const step = (hi - lo) / N;
  const area = new Float64Array(N);
  const reach = new Float64Array(N); // the farthest any outline gets from the axis in each slice
  const cut = (t, a, b, s, out, o) => {
    const w = (s - along[t * 3 + a]) / (along[t * 3 + b] - along[t * 3 + a]);
    for (let k = 0; k < 3; k++) out[o + k] = pos[(t * 3 + a) * 3 + k] + w * (pos[(t * 3 + b) * 3 + k] - pos[(t * 3 + a) * 3 + k]) - facts.com[k];
  };
  const seg = new Float64Array(6);
  // A point's distance from the axis, squared. The axis passes through the centre of mass.
  const off2 = (o) => {
    const d = seg[o] * axis[0] + seg[o + 1] * axis[1] + seg[o + 2] * axis[2];
    return seg[o] * seg[o] + seg[o + 1] * seg[o + 1] + seg[o + 2] * seg[o + 2] - d * d;
  };
  // Two passes. The first finds how far out each slice reaches. The second adds up the area
  // inside the outer outline only, so that holes inside the egg (for its alignment pins, say)
  // are not mistaken for a dent in its side.
  for (const pass of [0, 1]) {
    for (let t = 0; t < tris; t++) {
      const s0 = along[t * 3], s1 = along[t * 3 + 1], s2 = along[t * 3 + 2];
      const tLo = Math.min(s0, s1, s2), tHi = Math.max(s0, s1, s2);
      const first = Math.max(0, Math.ceil((tLo - lo) / step - 0.5));
      const last = Math.min(N - 1, Math.floor((tHi - lo) / step - 0.5));
      for (let k = first; k <= last; k++) {
        const s = lo + (k + 0.5) * step;
        // Walk the edges in order; the two that cross the plane give the segment, already
        // pointing the right way round for a mesh whose triangles face outward.
        let n = 0;
        for (let e = 0; e < 3 && n < 2; e++) {
          const a = e, b = (e + 1) % 3;
          const sa = along[t * 3 + a], sb = along[t * 3 + b];
          if ((sa < s && sb >= s) || (sa >= s && sb < s)) {
            cut(t, a, b, s, seg, sa < s ? 0 : 3); // rising edge first, falling edge second
            n++;
          }
        }
        if (n < 2) continue;
        const far = Math.max(off2(0), off2(3));
        if (pass === 0) {
          if (far > reach[k]) reach[k] = far;
          continue;
        }
        if (far < 0.36 * reach[k]) continue; // well inside the outline: part of a hole
        const cx = seg[1] * seg[5] - seg[2] * seg[4], cy = seg[2] * seg[3] - seg[0] * seg[5], cz = seg[0] * seg[4] - seg[1] * seg[3];
        area[k] += 0.5 * (cx * axis[0] + cy * axis[1] + cz * axis[2]);
      }
    }
  }
  const prof = [];
  for (let k = 0; k < N; k++) prof.push([lo + (k + 0.5) * step, Math.sqrt(Math.abs(area[k]) / Math.PI)]);

  // Slope from a least-squares cubic through each slice and its neighbours, 4% of the egg's
  // length either side. A mesh is made of flat facets, so the slope of any one of them is a
  // little off; fitting across several evens that out.
  const h = Math.round(0.04 * N);
  let k2 = 0, k4 = 0, k6 = 0;
  for (let k = -h; k <= h; k++) { k2 += k * k; k4 += k ** 4; k6 += k ** 6; }
  const slope = (i) => {
    if (i < h || i >= prof.length - h) return (prof[Math.min(prof.length - 1, i + 1)][1] - prof[Math.max(0, i - 1)][1]) / (2 * step);
    // On evenly spaced samples the even terms of the cubic drop out of the slope at the centre.
    // That leaves r = a*k + c*k^3, fitted by: k2*a + k4*c = sum(k*r), k4*a + k6*c = sum(k^3*r).
    let s1 = 0, s3 = 0;
    for (let k = -h; k <= h; k++) {
      s1 += k * prof[i + k][1];
      s3 += k ** 3 * prof[i + k][1];
    }
    return (s1 * k6 - s3 * k4) / ((k2 * k6 - k4 * k4) * step);
  };

  // Rest point: s + r * r'(s) = 0, with s measured from the centre of mass.
  let rest = null;
  const from = Math.floor(prof.length * 0.1), to = Math.ceil(prof.length * 0.9);
  let prev = null;
  for (let i = from; i < to; i++) {
    const dr = slope(i);
    const f = prof[i][0] + prof[i][1] * dr;
    if (prev && prev.f * f <= 0 && prev.f !== f) {
      const w = prev.f / (prev.f - f);
      const cand = { s: prev.s + w * step, r: prev.r + w * (prof[i][1] - prev.r), dr: prev.dr + w * (dr - prev.dr) };
      if (!rest || cand.r > rest.r) rest = cand;
    }
    prev = { f, s: prof[i][0], r: prof[i][1], dr };
  }
  const length = hi - lo;
  const breadth = 2 * Math.max(...prof.map((p) => p[1]));
  if (!rest || Math.abs(rest.dr) < 1e-4) return { length, breadth, roundness, tiltDeg: 0, rollRadius: Infinity };
  return {
    length,
    breadth,
    roundness,
    tiltDeg: (Math.atan(Math.abs(rest.dr)) * 180) / Math.PI,
    rollRadius: (rest.r * Math.sqrt(1 + rest.dr * rest.dr)) / Math.abs(rest.dr),
  };
}

/**
 * The separate closed surfaces of a mesh, largest first. A hollow sealed inside a solid, such as
 * a coin pocket, comes out as a surface of its own with a negative volume.
 */
export function shellsOf(pos) {
  const tris = pos.length / 9;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[i + a]); hi[a] = Math.max(hi[a], pos[i + a]); }
  // Weld corners on a fine grid, then join triangles that share a corner.
  const inv = 131071 / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const seen = new Map();
  const parent = new Int32Array(tris).map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (let c = 0; c < tris * 3; c++) {
    const key = Math.round((pos[c * 3] - lo[0]) * inv) + Math.round((pos[c * 3 + 1] - lo[1]) * inv) * 131072 + Math.round((pos[c * 3 + 2] - lo[2]) * inv) * 17179869184;
    const t = (c / 3) | 0;
    const other = seen.get(key);
    if (other === undefined) seen.set(key, t);
    else { const a = find(t), b = find(other); if (a !== b) parent[a] = b; }
  }
  const groups = new Map();
  for (let t = 0; t < tris; t++) { const r = find(t); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); }
  return [...groups.values()].map((ts) => {
    const part = new Float64Array(ts.length * 9);
    ts.forEach((t, i) => { for (let k = 0; k < 9; k++) part[i * 9 + k] = pos[t * 9 + k]; });
    return { pos: part, volume: solidFacts(part).volume };
  }).sort((a, b) => Math.abs(b.volume) - Math.abs(a.volume));
}

/** Shortest distance from one surface to another: from the corners, edge middles and face
 *  middles of `a` to the nearest point on any triangle of `b`. */
export function gapBetween(a, b) {
  const pts = [];
  for (let t = 0; t < a.length; t += 9) {
    const p = [[a[t], a[t + 1], a[t + 2]], [a[t + 3], a[t + 4], a[t + 5]], [a[t + 6], a[t + 7], a[t + 8]]];
    pts.push(...p, [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3));
    for (let e = 0; e < 3; e++) pts.push([0, 1, 2].map((k) => (p[e][k] + p[(e + 1) % 3][k]) / 2));
  }
  let best = Infinity;
  for (const [px, py, pz] of pts) {
    for (let t = 0; t < b.length; t += 9) {
      // Closest point on a triangle (Ericson, Real-Time Collision Detection, 5.1.5).
      const ax = b[t], ay = b[t + 1], az = b[t + 2];
      const abx = b[t + 3] - ax, aby = b[t + 4] - ay, abz = b[t + 5] - az;
      const acx = b[t + 6] - ax, acy = b[t + 7] - ay, acz = b[t + 8] - az;
      const apx = px - ax, apy = py - ay, apz = pz - az;
      const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
      let u, v; // closest point = a + u * ab + v * ac
      if (d1 <= 0 && d2 <= 0) { u = 0; v = 0; } else {
        const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
        const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
        if (d3 >= 0 && d4 <= d3) { u = 1; v = 0; } else {
          const vc = d1 * d4 - d3 * d2;
          if (vc <= 0 && d1 >= 0 && d3 <= 0) { u = d1 / (d1 - d3); v = 0; } else {
            const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
            const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
            if (d6 >= 0 && d5 <= d6) { u = 0; v = 1; } else {
              const vb = d5 * d2 - d1 * d6;
              if (vb <= 0 && d2 >= 0 && d6 <= 0) { u = 0; v = d2 / (d2 - d6); } else {
                const va = d3 * d6 - d5 * d4;
                if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / (d4 - d3 + (d5 - d6)); u = 1 - v; } else {
                  const den = 1 / (va + vb + vc);
                  u = vb * den; v = vc * den;
                }
              }
            }
          }
        }
      }
      const dx = apx - u * abx - v * acx, dy = apy - u * aby - v * acy, dz = apz - u * abz - v * acz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) best = d;
    }
  }
  return Math.sqrt(best);
}

// ---- command line ----------------------------------------------------------------------

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const i = args.indexOf(name);
    if (i < 0) return null;
    return args.splice(i, name === '--egg' ? 1 : 2)[1] ?? true;
  };
  const egg = flag('--egg');
  const density = Number(flag('--density') ?? 1.24); // g/cm3: PLA 1.24, PETG 1.27, ASA 1.07
  if (!args.length) {
    console.error('usage: node tools/mesh-facts.mjs [--egg] [--density 1.24] file.stl ...');
    process.exit(1);
  }
  const f1 = (v) => v.toFixed(1);
  for (const file of args) {
    const pos = parseSTL(await readFile(file));
    const facts = solidFacts(pos);
    const { min, max } = bounds(pos);
    console.log(path.basename(file));
    console.log(`  size            ${f1(max[0] - min[0])} x ${f1(max[1] - min[1])} x ${f1(max[2] - min[2])} mm`);
    console.log(`  volume          ${(facts.volume / 1000).toFixed(2)} cm3`);
    console.log(`  mass if solid   ${((facts.volume / 1000) * density).toFixed(1)} g at ${density} g/cm3`);
    console.log(`  centre of mass  ${facts.com.map(f1).join(', ')} mm`);
    if (egg) {
      const r = eggRoll(pos, facts);
      console.log(`  length, breadth ${f1(r.length)} x ${f1(r.breadth)} mm`);
      console.log(`  rests tilted    ${r.tiltDeg.toFixed(1)} degrees, pointed end down`);
      console.log(`  rolls a circle  ${Number.isFinite(r.rollRadius) ? `${Math.round(r.rollRadius)} mm in radius` : 'no: it rolls straight'}`);
    }
  }
}
