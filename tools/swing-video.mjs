#!/usr/bin/env node
// Draws the hen swing's short film from the same display meshes the gallery shows: a bantam
// hops on, the swing swings, then its highlights, its warnings and a question for whoever
// hangs one.
//
//   node tools/swing-video.mjs                    docs/models/hen-swing/hen-swing-film.mp4 and .jpg
//   node tools/swing-video.mjs --frame 7.5 a.png  one still, to check a shot
//   node tools/swing-video.mjs --from 20 --to 26 part.mp4
//
// It is a small software renderer, like render-thumbs.mjs, with a timeline on top. Two outside
// programs do what plain Node cannot: ImageMagick (magick) sets the captions' type, and ffmpeg
// packs the frames into an MP4. The swing's motion is a damped pendulum of the real rope
// length, so the film swings at the speed the real thing should.

import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { parseSTL, smoothNormals, hexToRgb } from '../docs/assets/stl.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KIT = path.join(ROOT, 'docs', 'models', 'hen-swing');

const W = 1280, H = 720, SS = 2, FPS = 24;
const END = 64; // seconds
const FOV = (30 * Math.PI) / 180;
const NEAR = 40;

// The swing as modelled, in mm. The front of the scene faces -y and z is up from the ground.
const ROPE_X = 225; // each rope, either side of the middle
const PIVOT_Z = 2020; // where the ropes leave the roof, and so where the swing turns
const PERCH_Z = 350; // top of the bar at rest
const BAR = 38;
const CLEAR = 914; // 3 ft: the room its warnings ask for all round
const PERIOD = 2 * Math.PI * Math.sqrt((PIVOT_Z - PERCH_Z) / 9810); // a simple pendulum of that drop

const C = {
  paper: '#fbf4e6', card: '#fffdf8', ink: '#2a2019', barn: '#b6392b', yolk: '#f0ab1f', shell: '#86c3b8',
  face: '#f3e9d2', wood: '#d8b98a', rope: '#d8ccb2', wire: '#4f7a5e',
};
const rgb = (hex) => hexToRgb(hex);
const FONT_ROUND = process.env.SWING_FONT_ROUND || '/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf';
const FONT_SANS = process.env.SWING_FONT_SANS || '/System/Library/Fonts/Supplemental/Arial Bold.ttf';

// ---------------------------------------------------------------- small maths
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const span = (t, a, b) => clamp((t - a) / (b - a));
const backOut = (t) => { t = clamp(t); const s = 1.7; return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2; };

// A 3x4 matrix as [x axis, y axis, z axis, origin], each a 3-vector.
const IDENT = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]];
const mul = (A, B) => { // B first, then A
  const lin = (v) => [A[0][0] * v[0] + A[1][0] * v[1] + A[2][0] * v[2], A[0][1] * v[0] + A[1][1] * v[1] + A[2][1] * v[2], A[0][2] * v[0] + A[1][2] * v[1] + A[2][2] * v[2]];
  const o = lin(B[3]);
  return [lin(B[0]), lin(B[1]), lin(B[2]), [o[0] + A[3][0], o[1] + A[3][1], o[2] + A[3][2]]];
};
const move = (x, y, z) => [[1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y, z]];
const scale = (x, y, z) => [[x, 0, 0], [0, y, 0], [0, 0, z], [0, 0, 0]];
const rotX = (a) => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)], [0, 0, 0]];
const rotY = (a) => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)], [0, 0, 0]];
const rotZ = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1], [0, 0, 0]];
const about = (p, R) => mul(move(p[0], p[1], p[2]), mul(R, move(-p[0], -p[1], -p[2])));
const chain = (...ms) => ms.reduce((acc, m) => mul(acc, m), IDENT); // leftmost is applied last
const point = (M, p) => [M[0][0] * p[0] + M[1][0] * p[1] + M[2][0] * p[2] + M[3][0], M[0][1] * p[0] + M[1][1] * p[1] + M[2][1] * p[2] + M[3][1], M[0][2] * p[0] + M[1][2] * p[1] + M[2][2] * p[2] + M[3][2]];

// ---------------------------------------------------------------- meshes
const mesh = (pos, color) => ({ pos: Float32Array.from(pos), nor: smoothNormals(Float32Array.from(pos)), color: rgb(color) });

function ellipsoid(r, at = [0, 0, 0], n = 14) {
  const out = [];
  const p = (i, j) => { const u = (Math.PI * i) / n, v = (2 * Math.PI * j) / (2 * n); return [at[0] + r[0] * Math.sin(u) * Math.cos(v), at[1] + r[1] * Math.sin(u) * Math.sin(v), at[2] + r[2] * Math.cos(u)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < 2 * n; j++) {
    const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
    if (i > 0) out.push(...a, ...b, ...d);
    if (i < n - 1) out.push(...b, ...c, ...d);
  }
  return out;
}
function tube(a, b, ra, rb = ra, n = 12) { // a cylinder or cone from a to b, capped
  const axis = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const u = norm(cross(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), v = cross(axis, u);
  const ring = (c, r, k) => { const t = (2 * Math.PI * k) / n; return [c[0] + r * (u[0] * Math.cos(t) + v[0] * Math.sin(t)), c[1] + r * (u[1] * Math.cos(t) + v[1] * Math.sin(t)), c[2] + r * (u[2] * Math.cos(t) + v[2] * Math.sin(t))]; };
  const out = [];
  for (let k = 0; k < n; k++) {
    const a0 = ring(a, ra, k), a1 = ring(a, ra, k + 1), b0 = ring(b, rb, k), b1 = ring(b, rb, k + 1);
    out.push(...a0, ...a1, ...b0, ...a1, ...b1, ...b0, ...a, ...a1, ...a0, ...b, ...b0, ...b1);
  }
  return out;
}
function boxMesh(lo, hi) {
  const c = (i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]];
  const q = (a, b, d, e) => [...c(a), ...c(b), ...c(d), ...c(a), ...c(d), ...c(e)];
  return [...q(0, 2, 3, 1), ...q(4, 5, 7, 6), ...q(0, 1, 5, 4), ...q(2, 6, 7, 3), ...q(0, 4, 6, 2), ...q(1, 3, 7, 5)];
}
/** The same mesh moved by a matrix, as fresh arrays. */
function placed(m, M) {
  const n = m.pos.length, pos = new Float32Array(n), nor = new Float32Array(n);
  const [X, Y, Z, O] = M;
  for (let i = 0; i < n; i += 3) {
    const x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2];
    pos[i] = X[0] * x + Y[0] * y + Z[0] * z + O[0];
    pos[i + 1] = X[1] * x + Y[1] * y + Z[1] * z + O[1];
    pos[i + 2] = X[2] * x + Y[2] * y + Z[2] * z + O[2];
    const a = m.nor[i], b = m.nor[i + 1], c = m.nor[i + 2];
    nor[i] = X[0] * a + Y[0] * b + Z[0] * c;
    nor[i + 1] = X[1] * a + Y[1] * b + Z[1] * c;
    nor[i + 2] = X[2] * a + Y[2] * b + Z[2] * c;
  }
  return { pos, nor, color: m.color, shadow: m.shadow };
}

// The swing's own parts come from the gallery's display meshes. Until they exist, plain blocks
// stand in, so that the film's timing can still be worked on.
function part(name, color, standIn) {
  const file = path.join(KIT, 'view', `${name}.stl`);
  return mesh(existsSync(file) ? parseSTL(readFileSync(file)) : standIn(), color);
}
const swingParts = [
  part('swing-bar', C.wood, () => boxMesh([-250, -BAR / 2, PERCH_Z - BAR], [250, BAR / 2, PERCH_Z])),
  part('swing-caps', C.barn, () => [...boxMesh([-257, -26, 258], [-194, 26, 357]), ...boxMesh([194, -26, 258], [257, 26, 357])]),
  part('swing-faces', C.face, () => [...boxMesh([-240, -27, 300], [-210, -26, 340]), ...boxMesh([210, -27, 300], [240, -26, 340])]),
  mesh([...tube([-ROPE_X, 0, PIVOT_Z], [-ROPE_X, 0, PERCH_Z - 4], 3.2), ...tube([ROPE_X, 0, PIVOT_Z], [ROPE_X, 0, PERCH_Z - 4], 3.2)], C.rope),
];
const roofParts = [
  part('swing-fish', C.yolk, () => [...boxMesh([-293, -30, 2030], [-165, 30, 2045]), ...boxMesh([165, -30, 2030], [293, 30, 2045])]),
  part('swing-knots', C.rope, () => [...ellipsoid([9, 9, 7], [-ROPE_X, 0, 2046]), ...ellipsoid([9, 9, 7], [ROPE_X, 0, 2046])]),
  part('swing-mesh', C.wire, () => {
    const out = [];
    for (let x = -300; x <= 300; x += 50) out.push(...tube([x, -112.5, 2028], [x, 112.5, 2028], 2, 2, 6));
    for (const y of [-112.5, -37.5, 37.5, 112.5]) out.push(...tube([-300, y, 2032], [300, y, 2032], 2, 2, 6));
    return out;
  }),
];
for (const p of swingParts) p.shadow = true;

// The ground to keep clear: dashes on the ground, CLEAR out from the bar all round, and one line
// across the gap to measure it by. Each dash is its own mesh so that they can be laid one by one.
const keepDashes = (() => {
  const hx = 250, hy = BAR / 2, r = CLEAR, wide = 26, z = 2;
  // The outline in order: a straight, then a quarter turn, four times.
  const legs = [];
  const corners = [[hx, -hy, -Math.PI / 2], [hx, hy, 0], [-hx, hy, Math.PI / 2], [-hx, -hy, Math.PI]];
  const starts = [[-hx, -hy - r], [hx + r, -hy], [hx, hy + r], [-hx - r, hy]], ends = [[hx, -hy - r], [hx + r, hy], [-hx, hy + r], [-hx - r, -hy]];
  for (let i = 0; i < 4; i++) {
    const a = starts[i], b = ends[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    legs.push({ len, at: (s) => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len] });
    const [cx, cy, a0] = corners[i];
    legs.push({ len: (r * Math.PI) / 2, at: (s) => [cx + r * Math.cos(a0 + s / r), cy + r * Math.sin(a0 + s / r)] });
  }
  const total = legs.reduce((sum, l) => sum + l.len, 0);
  const at = (s) => { s = ((s % total) + total) % total; for (const l of legs) { if (s <= l.len) return l.at(s); s -= l.len; } return legs[0].at(0); };
  const strip = (s0, s1, steps) => {
    const out = [];
    const edge = (s) => { const p = at(s), q = at(s + 1), t = norm([q[0] - p[0], q[1] - p[1], 0]); return [[p[0] - (t[1] * wide) / 2, p[1] + (t[0] * wide) / 2, z], [p[0] + (t[1] * wide) / 2, p[1] - (t[0] * wide) / 2, z]]; };
    for (let k = 0; k < steps; k++) {
      const [a, b] = edge(lerp(s0, s1, k / steps)), [c, d] = edge(lerp(s0, s1, (k + 1) / steps));
      out.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    return out;
  };
  const count = 28, period = total / count, dashes = [];
  for (let i = 0; i < count; i++) dashes.push(mesh(strip(i * period, i * period + period * 0.6, 6), C.barn));
  const rule = mesh([...boxMesh([-7, -hy - r, z], [7, -hy, z + 1])], C.ink);
  return { dashes, rule };
})();

// ---------------------------------------------------------------- a hen
// Drawn facing +x with her feet at the origin, from a few stretched balls. `look` picks her colours.
function henParts(look) {
  const b = look.body, w = look.wing;
  const g = (group, color, tris) => ({ group, ...mesh(tris, color), shadow: true });
  return [
    g('body', b, [...ellipsoid([95, 72, 70], [0, 0, 128]), ...ellipsoid([58, 62, 58], [52, 0, 120]), ...ellipsoid([60, 58, 52], [-58, 0, 124]), ...ellipsoid([34, 34, 52], [70, 0, 176])]),
    g('body', w, placedTris(ellipsoid([30, 36, 58], [0, 0, 0]), chain(move(-98, 0, 186), rotY(0.6)))),
    g('head', b, ellipsoid([33, 30, 31], [90, 0, 222])),
    g('head', C.yolk, tube([114, 0, 219], [147, 0, 211], 11, 0.5, 10)),
    g('head', C.barn, [...ellipsoid([9, 6, 12], [78, 0, 253], 8), ...ellipsoid([10, 6, 13], [91, 0, 258], 8), ...ellipsoid([9, 6, 12], [104, 0, 252], 8), ...ellipsoid([7, 6, 12], [113, 0, 196], 8)]),
    g('head', C.ink, [...ellipsoid([4.8, 4.8, 4.8], [106, 25, 229], 6), ...ellipsoid([4.8, 4.8, 4.8], [106, -25, 229], 6)]),
    g('wingL', w, ellipsoid([56, 12, 40], [-6, 72, 140])),
    g('wingR', w, ellipsoid([56, 12, 40], [-6, -72, 140])),
    g('legs', C.yolk, [...tube([6, 24, 74], [6, 24, 5], 5.5, 5.5, 8), ...tube([6, -24, 74], [6, -24, 5], 5.5, 5.5, 8), ...ellipsoid([24, 13, 5], [16, 24, 5], 8), ...ellipsoid([24, 13, 5], [16, -24, 5], 8)]),
  ];
}
function placedTris(tris, M) { const out = []; for (let i = 0; i < tris.length; i += 3) out.push(...point(M, [tris[i], tris[i + 1], tris[i + 2]])); return out; }

/** Her parts in the world for one pose: where she stands, which way she faces, and how she holds herself. */
function poseHen(parts, p) {
  const size = p.size, squash = p.squash ?? 1, wide = 1 / Math.sqrt(squash);
  const root = chain(move(...p.at), rotX(p.lean ?? 0), rotZ(p.heading), scale(size * wide, size * wide, size * squash));
  const crouch = p.crouch ?? 0; // 0 standing, 1 sat right down on her feet
  const bodyM = mul(root, chain(move(0, 0, -44 * crouch), about([0, 0, 110], rotY(p.pitch ?? 0))));
  const headM = mul(bodyM, chain(move(p.headX ?? 0, 0, p.headZ ?? 0), about([70, 0, 176], rotY(p.nod ?? 0))));
  const flap = p.flap ?? 0;
  const M = {
    body: bodyM, head: headM,
    wingL: mul(bodyM, about([10, 66, 168], rotX(-flap))), wingR: mul(bodyM, about([10, -66, 168], rotX(flap))),
    legs: mul(root, scale(1, 1, 1 - 0.55 * crouch)),
  };
  return parts.map((q) => placed(q, M[q.group]));
}
const PIP = { parts: henParts({ body: '#fdf8ee', wing: '#efe2c8' }), size: 0.62 };
const HENRIETTA = { parts: henParts({ body: '#c98f52', wing: '#a8743c' }), size: 1.0 };

// ---------------------------------------------------------------- the story
// Every caption stays up long enough to read at an easy pace: about 15 letters a second and
// half a second over. The times below follow from that, so change a caption and its time together.
const LAND = 8.1; // when Pip's feet meet the bar
const PUSH = 28.0; // when she shuffles and sets it going again
const ARRIVE = [31.2, 33.4]; // Henrietta walks in
const STAMP = 38.3; // and hops on the spot when told it is not for her
/** The swing's angle about its roof line, in radians. Minus is toward the camera. */
function swingAngle(t) {
  const w = (2 * Math.PI) / PERIOD;
  const breeze = 0.008 * Math.sin(w * t + 1);
  const ring = (t0, amp, tau) => (t < t0 ? 0 : -amp * Math.exp(-(t - t0) / tau) * Math.sin(w * (t - t0)));
  return breeze + ring(LAND, 0.19, 9) + ring(PUSH, 0.09, 9);
}
const swingM = (t) => about([0, 0, PIVOT_Z], rotX(swingAngle(t)));

function pipPose(t) {
  const walk0 = 3.6, crouch0 = 7.2, jump0 = 7.55;
  const from = [400, 700, 0], to = [45, 250, 0], perch = [45, 0, PERCH_Z];
  if (t < crouch0) {
    const k = ease(span(t, walk0, crouch0 - 0.1));
    const step = Math.abs(Math.sin((t - walk0) * 9.5)) * (k > 0 && k < 1 ? 1 : 0);
    return { size: PIP.size, at: [lerp(from[0], to[0], k), lerp(from[1], to[1], k), 9 * step], heading: Math.atan2(to[1] - from[1], to[0] - from[0]) + (1 - k) * 0.0 + k * (-Math.PI / 2 - Math.atan2(to[1] - from[1], to[0] - from[0])), headX: 7 * Math.sin((t - walk0) * 9.5), nod: 0.06 * Math.sin((t - walk0) * 9.5) };
  }
  if (t < jump0) {
    const k = ease(span(t, crouch0, jump0));
    return { size: PIP.size, at: to, heading: -Math.PI / 2, squash: 1 - 0.2 * k, crouch: 0.5 * k, nod: 0.25 * k };
  }
  if (t < LAND) {
    const k = span(t, jump0, LAND), arc = 4 * k * (1 - k);
    return { size: PIP.size, at: [to[0], lerp(to[1], perch[1], k), lerp(0, perch[2], k) + 150 * arc], heading: -Math.PI / 2, squash: 1 + 0.14 * arc, flap: 0.5 + 0.9 * Math.abs(Math.sin(k * 14)), pitch: -0.25 * arc, crouch: 0.3 };
  }
  // On the perch: she rides the swing, but keeps herself more upright than it does.
  const a = swingAngle(t), since = t - LAND;
  const land = Math.exp(-since / 0.28);
  const flutter = Math.exp(-since / 1.6) * Math.abs(Math.sin(since * 11)) + (t > PUSH ? Math.exp(-(t - PUSH) / 1.2) * Math.abs(Math.sin((t - PUSH) * 11)) * 0.6 : 0);
  return {
    size: PIP.size, at: point(swingM(t), perch), heading: -Math.PI / 2, lean: a * 0.45,
    squash: 1 - 0.16 * land, crouch: 0.75, flap: 0.95 * flutter, headX: -90 * a, nod: 0.5 * a + 0.05 * Math.sin(t * 2.1),
  };
}
function henriettaPose(t) {
  const [in0, in1] = ARRIVE;
  if (t < in0) return null;
  const from = [-1500, -520, 0], to = [-560, -300, 0];
  const k = ease(span(t, in0, in1));
  const walking = k > 0 && k < 1;
  const heading = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const hop = t > STAMP ? Math.max(0, Math.sin((t - STAMP) * 7)) * Math.exp(-(t - STAMP) / 0.7) : 0;
  return {
    size: HENRIETTA.size, at: [lerp(from[0], to[0], k), lerp(from[1], to[1], k), (walking ? 14 * Math.abs(Math.sin((t - in0) * 8)) : 0) + 40 * hop],
    heading: heading + 0.25 * ease(span(t, in1, in1 + 0.6)), headX: walking ? 9 * Math.sin((t - in0) * 8) : 0,
    nod: -0.42 * ease(span(t, in1 + 0.1, in1 + 0.9)), flap: 0.5 * hop,
  };
}

// Shots: where the camera looks from. `aim` may follow the swing. `side` slides the picture sideways
// (as a fraction of half its width) to leave room for words.
const capAt = (sign) => (t) => point(swingM(t), [sign * ROPE_X, 0, PERCH_Z - 28]);
const SHOTS = [
  // The whole swing, under the title.
  { t: 0, aim: [0, 0, 1090], far: 5300, turn: 0.5, rise: 0.1, side: 0.42 },
  { t: 3.6, aim: [0, 0, 1090], far: 5300, turn: 0.5, rise: 0.1, side: 0.42 },
  // In on the perch while Pip walks up, hops on and rides.
  { t: 5.4, aim: [0, 0, 440], far: 1850, turn: 0.62, rise: 0.15, side: 0.4 },
  { t: 12.9, aim: [0, 0, 440], far: 1750, turn: 0.5, rise: 0.15, side: 0.4 },
  // One cap, then the other.
  { t: 13.9, aim: capAt(-1), far: 560, turn: 0.2, rise: 0.06, side: 0.3 },
  { t: 18.3, aim: capAt(-1), far: 540, turn: 0.12, rise: 0.06, side: 0.3 },
  { t: 19.2, aim: capAt(1), far: 540, turn: -0.12, rise: 0.06, side: 0.3 },
  { t: 22.4, aim: capAt(1), far: 560, turn: -0.2, rise: 0.06, side: 0.3 },
  // Up to the roof, looking down on a fish.
  { t: 23.6, aim: [ROPE_X, 0, 2030], far: 760, turn: 0.55, rise: 0.72, side: 0.38 },
  { t: 27.7, aim: [ROPE_X, 0, 2030], far: 720, turn: 0.95, rise: 0.66, side: 0.38 },
  // Back out for the warnings.
  { t: 28.9, aim: [-60, 0, 440], far: 3050, turn: 0.42, rise: 0.13, side: 0.46 },
  { t: 41.6, aim: [-60, 0, 440], far: 2950, turn: 0.36, rise: 0.13, side: 0.46 },
  // Both ropes, the whole way up.
  { t: 42.6, aim: [0, 0, 1090], far: 4400, turn: 0.3, rise: 0.04, side: 0.4 },
  { t: 47.9, aim: [0, 0, 1120], far: 4300, turn: 0.22, rise: 0.04, side: 0.4 },
  // From above, for the clear ground around it.
  { t: 48.9, aim: [0, 0, 150], far: 5600, turn: 0.5, rise: 0.52, side: 0.42 },
  { t: 53.8, aim: [0, 0, 150], far: 5500, turn: 0.42, rise: 0.52, side: 0.42 },
  // Up to the other fish: what to look over each month.
  { t: 54.8, aim: [-ROPE_X, 0, 2030], far: 800, turn: -0.5, rise: 0.7, side: 0.38 },
  { t: 58.5, aim: [-ROPE_X, 0, 2030], far: 760, turn: -0.85, rise: 0.64, side: 0.38 },
  // The whole swing again, with the question.
  { t: 59.5, aim: [0, 0, 1090], far: 5300, turn: 0.5, rise: 0.1, side: 0.42 },
  { t: END, aim: [0, 0, 1090], far: 5500, turn: 0.56, rise: 0.1, side: 0.42 },
];
function shotAt(t) {
  let i = 0;
  while (i < SHOTS.length - 2 && t >= SHOTS[i + 1].t) i++;
  const a = SHOTS[i], b = SHOTS[i + 1], k = ease(span(t, a.t, b.t));
  const aim = (s) => (typeof s.aim === 'function' ? s.aim(t) : s.aim);
  const pa = aim(a), pb = aim(b);
  return { aim: [lerp(pa[0], pb[0], k), lerp(pa[1], pb[1], k), lerp(pa[2], pb[2], k)], far: lerp(a.far, b.far, k), turn: lerp(a.turn, b.turn, k), rise: lerp(a.rise, b.rise, k), side: lerp(a.side, b.side, k) };
}

// Words: cards on the left, name tags that follow a hen, and the title and end screens.
const TITLE = [0.25, 3.6], ASK = [59.6, END + 1];
const CARDS = [
  { from: 3.9, to: 7.9, kind: 'IN USE', text: 'A perch on two ropes, hung from the roof of the run.' },
  { from: 8.4, to: 12.8, kind: 'IN USE', text: 'Pip is a bantam. She hops on, and the swing does the rest.' },
  { from: 13.9, to: 18.3, kind: 'HIGHLIGHT', text: 'Each cat-head cap is meant to keep a knot away from beaks.' },
  { from: 19.2, to: 22.4, kind: 'HIGHLIGHT', text: 'It says who it is for, right on the part.' },
  { from: 23.6, to: 27.7, kind: 'HIGHLIGHT', text: 'Two fish lie across the roof wires and hold the ropes.' },
  { from: 28.9, to: 32.4, kind: 'WARNING', text: 'It is a prototype. Nobody has printed it yet.' },
  { from: 32.7, to: 37.8, kind: 'WARNING', text: 'Omlet allows 3 kg from mesh alone. As drawn, that means bantams only.' },
  { from: 38.1, to: 41.6, kind: 'WARNING', text: 'Hens only. Nobody sits, pulls or hangs on it.' },
  { from: 42.6, to: 47.9, kind: 'WARNING', text: 'Long ropes can trap a child’s neck. Children come in only with an adult.' },
  { from: 48.9, to: 53.8, kind: 'WARNING', text: 'Hang it 3 ft clear and out of the path: the bar is at shin height.' },
  { from: 54.8, to: 58.5, kind: 'WARNING', text: 'Look over the ropes, knots and fish every month.' },
];
// Name tags follow a hen, or stand at a place on the ground.
const TAGS = [
  { from: 8.7, to: 12.6, text: 'Pip, 0.8 kg', who: 'pip' },
  { from: 33.6, to: 37.6, text: 'Henrietta, 3 kg', who: 'henrietta' },
  { from: 49.6, to: 53.6, text: '3 ft clear', at: [0, -CLEAR - BAR / 2, 0] },
];
// The weight on the roof, drawn as two bars against Omlet's limit for mesh alone.
const SWING_KG = 0.9, LIMIT_KG = 3, SCALE_KG = 4.5;
const LOADS = { from: 33.0, to: 37.8, rows: [{ label: 'Swing and Pip', kg: SWING_KG + 0.8, at: 33.3 }, { label: 'Swing and Henrietta', kg: SWING_KG + 3, at: 34.2 }] };
// The ground to keep clear, drawn as dashes around the bar while its warning is up.
const KEEP = [48.7, 54.4];

// ---------------------------------------------------------------- pictures of words
function decodePNG(buf) {
  let p = 8, w = 0, h = 0;
  const parts = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('expected an 8-bit RGBA PNG'); }
    if (type === 'IDAT') parts.push(data);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)), stride = w * 4, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0, b = y > 0 ? out[(y - 1) * stride + x] : 0, c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0;
      let v = raw[line + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + x] = v & 255;
    }
  }
  return { w, h, data: out };
}
/** A line or a wrapped paragraph of type, as a picture with a clear background. */
function words(text, { font = FONT_ROUND, size = 40, color = C.ink, width = 0, spread = 0 } = {}) {
  const args = ['-background', 'none', '-fill', color, '-pointsize', String(size)];
  if (existsSync(font)) args.push('-font', font);
  if (spread) args.push('-kerning', String(spread));
  if (width) args.push('-size', `${width}x`);
  args.push(`${width ? 'caption' : 'label'}:${text}`, 'PNG32:-');
  try {
    return decodePNG(execFileSync('magick', args, { maxBuffer: 1 << 26 }));
  } catch (err) {
    throw new Error(`ImageMagick could not set "${text.slice(0, 30)}": ${err.message.split('\n')[0]}`);
  }
}
const blank = (w, h) => ({ w, h, data: new Uint8Array(w * h * 4) });
function paste(dst, src, x0, y0, opacity = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  for (let y = Math.max(0, -y0); y < src.h && y + y0 < dst.h; y++) {
    for (let x = Math.max(0, -x0); x < src.w && x + x0 < dst.w; x++) {
      const s = (y * src.w + x) * 4, d = ((y + y0) * dst.w + x + x0) * 4, a = (src.data[s + 3] / 255) * opacity;
      if (a <= 0) continue;
      const da = dst.data[d + 3] / 255, oa = a + da * (1 - a);
      for (let k = 0; k < 3; k++) dst.data[d + k] = Math.round((src.data[s + k] * a + dst.data[d + k] * da * (1 - a)) / oa);
      dst.data[d + 3] = Math.round(oa * 255);
    }
  }
}
/** A rounded box with an ink edge, drawn by distance so its corners stay smooth. */
function roundBox(img, x, y, w, h, r, fill, edge = null, edgeW = 0) {
  const f = rgb(fill).map((v) => v * 255), e = edge ? rgb(edge).map((v) => v * 255) : f;
  for (let py = Math.floor(y) - 1; py <= y + h + 1; py++) {
    for (let px = Math.floor(x) - 1; px <= x + w + 1; px++) {
      if (px < 0 || py < 0 || px >= img.w || py >= img.h) continue;
      const qx = Math.abs(px + 0.5 - (x + w / 2)) - (w / 2 - r), qy = Math.abs(py + 0.5 - (y + h / 2)) - (h / 2 - r);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const a = clamp(0.5 - d);
      if (a <= 0) continue;
      const inner = clamp(0.5 - (d + edgeW)), o = (py * img.w + px) * 4, da = img.data[o + 3] / 255, oa = a + da * (1 - a);
      for (let k = 0; k < 3; k++) img.data[o + k] = Math.round(((e[k] * (1 - inner) + f[k] * inner) * a + img.data[o + k] * da * (1 - a)) / oa);
      img.data[o + 3] = Math.round(oa * 255);
    }
  }
}
/** A sticker: a white card with an ink edge and a hard shadow, like the gallery's cards. */
function sticker(kind, text) {
  const body = words(text, { size: 38, width: 440 });
  const warn = kind === 'WARNING';
  const head = words(kind, { font: FONT_SANS, size: 19, color: warn ? C.ink : C.barn, spread: 3 });
  const pad = 26, w = 440 + 2 * pad + 8, h = pad + 30 + 14 + body.h + pad + 8;
  const img = blank(w, h);
  roundBox(img, 8, 8, w - 8, h - 8, 22, C.ink);
  roundBox(img, 0, 0, w - 8, h - 8, 22, C.card, C.ink, 3.5);
  if (warn) roundBox(img, pad - 8, pad - 7, head.w + 20, 32, 16, C.yolk, C.ink, 2.5);
  paste(img, head, pad + (warn ? 2 : 0), pad);
  paste(img, body, pad, pad + 44);
  return img;
}
function pill(text, fill, color, size = 24) {
  const t = words(text, { font: FONT_SANS, size, color, spread: 2.5 });
  const img = blank(t.w + 44, t.h + 22);
  roundBox(img, 0, 0, img.w, img.h, img.h / 2, fill, C.ink, 3);
  paste(img, t, 22, 10);
  return img;
}
function nameTag(text) {
  const t = words(text, { size: 26 });
  const img = blank(t.w + 36, t.h + 20 + 6);
  roundBox(img, 5, 5, img.w - 5, img.h - 5, 18, C.ink);
  roundBox(img, 0, 0, img.w - 5, img.h - 5, 18, C.shell, C.ink, 3);
  paste(img, t, 18, 9);
  return img;
}
/** The parts of the weight panel that never change: its card, heading, names and numbers. */
function loadsArt() {
  const pad = 26, track = 448, w = track + 2 * pad + 8, rowH = 72, top = pad + 40, h = top + (LOADS.rows.length - 1) * rowH + 56 + pad - 4 + 8;
  const base = blank(w, h);
  roundBox(base, 8, 8, w - 8, h - 8, 22, C.ink);
  roundBox(base, 0, 0, w - 8, h - 8, 22, C.card, C.ink, 3.5);
  paste(base, words('ON THE ROOF MESH', { font: FONT_SANS, size: 19, color: C.barn, spread: 3 }), pad, pad);
  const x0 = pad + 4, inner = track - 8, limitX = x0 + (inner * LIMIT_KG) / SCALE_KG;
  paste(base, words(`${LIMIT_KG} kg limit`, { font: FONT_SANS, size: 19, color: C.ink, spread: 1 }), limitX + 9, pad);
  return {
    base, pad, track, top, rowH, x0, inner, limitX,
    rows: LOADS.rows.map((r) => ({ ...r, name: words(r.label, { size: 25 }), value: words(`${r.kg.toFixed(1)} kg`, { size: 25 }) })),
  };
}
/** The weight panel at one moment: each bar grows to its weight, and turns red past the limit. */
function loadsPanel(t) {
  const L = ART.loads, img = { w: L.base.w, h: L.base.h, data: Uint8Array.from(L.base.data) };
  L.rows.forEach((r, i) => {
    const y = L.top + i * L.rowH, kg = r.kg * ease(span(t, r.at, r.at + 0.9));
    paste(img, r.name, L.pad, y, span(t, r.at - 0.15, r.at + 0.1));
    paste(img, r.value, L.pad + L.track - r.value.w, y, span(t, r.at + 0.75, r.at + 1));
    roundBox(img, L.pad, y + 34, L.track, 22, 11, '#efe5cf', C.ink, 2.5);
    const filled = (L.inner * kg) / SCALE_KG;
    if (filled > 1) roundBox(img, L.x0, y + 38, Math.max(filled, 14), 14, 7, kg > LIMIT_KG ? C.barn : C.shell);
  });
  const lineTop = L.pad - 3, lineEnd = L.top + (L.rows.length - 1) * L.rowH + 62;
  roundBox(img, L.limitX - 1.5, lineTop, 3, lineEnd - lineTop, 1.5, C.ink);
  return img;
}
let ART = null;
function makeArt() {
  const title = blank(620, 300);
  paste(title, words('CatShack Chickens', { size: 30, color: C.barn }), 4, 0);
  paste(title, words('Hen Swing', { size: 112 }), 0, 38);
  paste(title, pill('PROTOTYPE', C.barn, '#fffdf8'), 6, 182);
  paste(title, words('A perch for an Omlet walk-in run', { size: 27 }), 6, 244);
  const end = blank(620, 380);
  paste(end, words('Want one that hangs from a roof pole?', { size: 58, width: 600 }), 0, 0);
  const ask = words('Tell us what to change:', { size: 28 });
  const where = pill('github.com/rotblauer/chicken3d', C.yolk, C.ink, 25);
  const y = words('Want one that hangs from a roof pole?', { size: 58, width: 600 }).h + 24;
  paste(end, ask, 2, y);
  paste(end, where, 0, y + 46);
  paste(end, words('CatShack Chickens · prototype · nobody has printed it yet', { font: FONT_SANS, size: 17, color: '#65574a' }), 2, y + 46 + where.h + 22);
  ART = {
    title, end,
    cards: CARDS.map((c) => ({ ...c, img: sticker(c.kind, c.text) })),
    tags: TAGS.map((g) => ({ ...g, img: nameTag(g.text) })),
  };
  ART.loads = loadsArt();
}

// ---------------------------------------------------------------- drawing a frame
const KEY = norm([-0.45, -0.62, 0.78]), FILL = norm([0.72, 0.3, 0.32]), SUN = norm([-0.16, -0.2, 1]);
const w = W * SS, h = H * SS;
const depth = new Float32Array(w * h), paint = new Float32Array(w * h * 3), shade = new Float32Array(W * H), tmp = new Float32Array(W * H);

function camera(shot) {
  const eye = [shot.aim[0] + shot.far * Math.sin(shot.turn) * Math.cos(shot.rise), shot.aim[1] - shot.far * Math.cos(shot.turn) * Math.cos(shot.rise), shot.aim[2] + shot.far * Math.sin(shot.rise)];
  const z = norm([eye[0] - shot.aim[0], eye[1] - shot.aim[1], eye[2] - shot.aim[2]]), x = norm(cross([0, 0, 1], z)), y = cross(z, x);
  const f = 1 / Math.tan(FOV / 2), aspect = W / H;
  /** World point -> [x, y] in the unit picture (0..1 each way) and 1/distance; false if behind the lens. */
  const see = (px, py, pz, out, o) => {
    const dx = px - eye[0], dy = py - eye[1], dz = pz - eye[2], far = -(z[0] * dx + z[1] * dy + z[2] * dz);
    if (far < NEAR) return false;
    out[o] = ((x[0] * dx + x[1] * dy + x[2] * dz) * f / far / aspect + shot.side) * 0.5 + 0.5;
    out[o + 1] = 0.5 - ((y[0] * dx + y[1] * dy + y[2] * dz) * f / far) * 0.5;
    out[o + 2] = 1 / far;
    return true;
  };
  return { eye, see };
}
function fill(v, bw, bh, hit) {
  const x0 = v[0] * bw, y0 = v[1] * bh, x1 = v[3] * bw, y1 = v[4] * bh, x2 = v[6] * bw, y2 = v[7] * bh;
  const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (area === 0 || !Number.isFinite(area)) return;
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(bw - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(bh - 1, Math.ceil(Math.max(y0, y1, y2)));
  const k = 1 / area;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const a = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * k, b = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * k, c = 1 - a - b;
      if (a >= 0 && b >= 0 && c >= 0) hit(y * bw + x, a, b, c);
    }
  }
}
function blur(buf, bw, bh, radius) {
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
  for (let i = 0; i < 2; i++) { pass(buf, tmp, bw, 1, bh, bw); pass(tmp, buf, bh, bw, bw, 1); }
}
function drawMesh(cam, m) {
  const { pos, nor, color } = m, eye = cam.eye, s = new Float64Array(9), g = new Float64Array(9);
  for (let t = 0; t < pos.length; t += 9) {
    let ok = true, low = m.shadow;
    for (let k = 0; k < 3 && ok; k++) {
      const px = pos[t + k * 3], py = pos[t + k * 3 + 1], pz = pos[t + k * 3 + 2];
      ok = cam.see(px, py, pz, s, k * 3);
      if (low) { const drop = pz / SUN[2]; low = cam.see(px - SUN[0] * drop, py - SUN[1] * drop, 0, g, k * 3); }
    }
    if (low) fill(g, W, H, (i) => { shade[i] = 1; });
    if (!ok) continue;
    fill(s, w, h, (i, a, b, c) => {
      const inv = a * s[2] + b * s[5] + c * s[8];
      if (inv <= depth[i]) return;
      depth[i] = inv;
      let nx = a * nor[t] + b * nor[t + 3] + c * nor[t + 6], ny = a * nor[t + 1] + b * nor[t + 4] + c * nor[t + 7], nz = a * nor[t + 2] + b * nor[t + 5] + c * nor[t + 8];
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      let vx = eye[0] - (a * pos[t] + b * pos[t + 3] + c * pos[t + 6]), vy = eye[1] - (a * pos[t + 1] + b * pos[t + 4] + c * pos[t + 7]), vz = eye[2] - (a * pos[t + 2] + b * pos[t + 5] + c * pos[t + 8]);
      const vl = Math.hypot(vx, vy, vz) || 1;
      vx /= vl; vy /= vl; vz /= vl;
      let facing = nx * vx + ny * vy + nz * vz;
      if (facing < 0) { nx = -nx; ny = -ny; nz = -nz; facing = -facing; }
      const up = 0.5 + 0.5 * nz;
      const d1 = Math.max(nx * KEY[0] + ny * KEY[1] + nz * KEY[2], 0), d2 = Math.max(nx * FILL[0] + ny * FILL[1] + nz * FILL[2], 0);
      let hx = KEY[0] + vx, hy = KEY[1] + vy, hz = KEY[2] + vz;
      const hl = Math.hypot(hx, hy, hz) || 1;
      const spec = Math.pow(Math.max((nx * hx + ny * hy + nz * hz) / hl, 0), 42) * 0.12, rim = Math.pow(1 - facing, 3) * 0.14, lit = d1 * 0.5 + d2 * 0.16;
      paint[i * 3] = color[0] * (0.34 + 0.2 * up + lit) + spec + rim;
      paint[i * 3 + 1] = color[1] * (0.32 + 0.22 * up + lit) + spec + rim * 0.96;
      paint[i * 3 + 2] = color[2] * (0.32 + 0.25 * up + lit) + spec + rim * 0.9;
    });
  }
}

/** One finished picture, W x H, as RGB bytes. */
function frame(t) {
  if (!ART) makeArt();
  depth.fill(0); shade.fill(0);
  const cam = camera(shotAt(t)), sw = swingM(t);
  const pip = pipPose(t), hen = henriettaPose(t);
  const laid = Math.round(keepDashes.dashes.length * Math.min(span(t, KEEP[0], KEEP[0] + 0.9), 1 - span(t, KEEP[1] - 0.6, KEEP[1])));
  const ground = [...keepDashes.dashes.slice(0, laid), ...(laid === keepDashes.dashes.length ? [keepDashes.rule] : [])];
  const scene = [...roofParts, ...swingParts.map((p) => placed(p, sw)), ...poseHen(PIP.parts, pip), ...(hen ? poseHen(HENRIETTA.parts, hen) : []), ...ground];
  for (const m of scene) drawMesh(cam, m);
  blur(shade, W, H, 5);

  const bg = rgb(C.paper), out = Buffer.alloc(W * H * 3), n = SS * SS;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, cover = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
        const k = (y * SS + j) * w + x * SS + i;
        if (depth[k] > 0) { r += Math.min(paint[k * 3], 1); g += Math.min(paint[k * 3 + 1], 1); b += Math.min(paint[k * 3 + 2], 1); cover++; }
      }
      const dark = 1 - 0.2 * shade[y * W + x], open = (n - cover) / n, o = (y * W + x) * 3;
      out[o] = Math.round((r / n + bg[0] * dark * open) * 255);
      out[o + 1] = Math.round((g / n + bg[1] * dark * 0.985 * open) * 255);
      out[o + 2] = Math.round((b / n + bg[2] * dark * 0.97 * open) * 255);
    }
  }

  // Words go on last.
  const over = (img, x, y, opacity) => {
    x = Math.round(x); y = Math.round(y);
    for (let py = Math.max(0, -y); py < img.h && py + y < H; py++) for (let px = Math.max(0, -x); px < img.w && px + x < W; px++) {
      const s = (py * img.w + px) * 4, a = (img.data[s + 3] / 255) * opacity;
      if (a <= 0) continue;
      const o = ((py + y) * W + px + x) * 3;
      for (let k = 0; k < 3; k++) out[o + k] = Math.round(img.data[s + k] * a + out[o + k] * (1 - a));
    }
  };
  const show = (from, to) => ({ on: Math.min(span(t, from, from + 0.28), 1 - span(t, to - 0.22, to)), pop: 26 * (1 - backOut(span(t, from, from + 0.34))) });
  { const s = show(TITLE[0], TITLE[1]); if (s.on > 0) over(ART.title, 70, 200 + s.pop, s.on); }
  { const s = show(ASK[0], ASK[1]); if (s.on > 0) over(ART.end, 70, 176 + s.pop, s.on); }
  for (const c of ART.cards) { const s = show(c.from, c.to); if (s.on > 0) over(c.img, 60, H - 70 - c.img.h + s.pop, s.on); }
  {
    const s = show(LOADS.from, LOADS.to);
    if (s.on > 0) {
      const under = ART.cards.find((c) => c.from <= LOADS.from + 1 && c.to >= LOADS.to - 1), panel = loadsPanel(t);
      over(panel, 60, H - 70 - (under ? under.img.h + 18 : 0) - panel.h + s.pop, s.on);
    }
  }
  for (const g of ART.tags) {
    const s = show(g.from, g.to), who = g.at ? { at: g.at, size: 0 } : g.who === 'pip' ? pip : hen;
    if (s.on <= 0 || !who) continue;
    const p = new Float64Array(3);
    if (cam.see(who.at[0], who.at[1], who.at[2] + 300 * who.size + 60, p, 0)) over(g.img, p[0] * W - g.img.w / 2, p[1] * H - g.img.h + s.pop * 0.6, s.on);
  }
  return out;
}

// ---------------------------------------------------------------- writing it out
function png(rgbBytes) {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) rgbBytes.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1]; };
const still = opt('--frame', null), from = Number(opt('--from', 0)), to = Number(opt('--to', END));
if (still !== null) {
  const file = args[0] || 'frame.png';
  writeFileSync(file, png(frame(Number(still))));
  console.log(`${file}: the film at ${still} s`);
} else {
  const file = path.resolve(args[0] || path.join(KIT, 'hen-swing-film.mp4'));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => { ff.on('error', reject); ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ended with code ${code}`)))); });
  const first = Math.round(from * FPS), last = Math.round(to * FPS), started = Date.now();
  for (let f = first; f < last; f++) {
    if (!ff.stdin.write(frame(f / FPS))) await new Promise((r) => ff.stdin.once('drain', r));
    if ((f - first) % 48 === 47) console.log(`  ${((f + 1) / FPS).toFixed(0)} s of ${to} drawn, ${((Date.now() - started) / 1000).toFixed(0)} s in`);
  }
  ff.stdin.end();
  await done;
  console.log(`${path.relative(ROOT, file)}: ${(to - from).toFixed(0)} s at ${FPS} frames a second`);
  if (!args[0]) {
    const poster = file.replace(/\.mp4$/, '.jpg');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '11.3', '-i', file, '-frames:v', '1', '-q:v', '3', poster]);
    console.log(`${path.relative(ROOT, poster)}: its opening picture`);
  }
}
