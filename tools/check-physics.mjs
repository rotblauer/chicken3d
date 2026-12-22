#!/usr/bin/env node
// Recomputes the figures on the physics lab cards from the files in docs/models/physics-lab,
// without the CAD program that drew them.
//
//   node tools/check-physics.mjs
//
// It reads the display meshes (the parts in the places they have when assembled), weighs each
// as solid plastic of the kind it prints in, adds the coins, and works out where each demo
// balances, how the eggs roll, how much plastic covers the sealed coins and how hard a push
// it takes to tip the two stands over.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseSTL } from '../docs/assets/stl.js';
import { solidFacts, eggRoll, shellsOf, gapBetween } from './mesh-facts.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'models', 'physics-lab');
const PLA = 1.24e-3; // g per mm3
const PETG = 1.27e-3;
const NICKEL = 5.0; // g, US five-cent coin
const PENNY = 2.5; // g, US one-cent coin (1982 onward)
const NEWTONS = 9.81e-3; // weight of one gram

// Where things are in the assembled model, in mm. These come from the drawing.
// The front of every demo faces -y, and z is up from the table.
const TOE = { x: -225, z: 142 }; // the top of the rooster's toe notch, resting on his perch
const PIVOT = { x: -20, z: 140 }; // the scale's knife edge
const PAN_ARM = 70; // pivot to the pan's hook, level with the pivot
const REACH = 110; // pivot down to the line the dial is read on
const STOPS = [-13, 26]; // how far the beam can tip each way before it meets its stops, degrees
const EGG_FLOOR = 0; // the table under the stand-up egg
const BOWL_RADIUS = 24; // the stand-up egg's round end is part of a ball this size

// Parts that print part-hollow, so a mesh cannot weigh them. Grams from the slicer's estimate.
const AS_SLICED = { 'rooster-perch': 41, 'scale-base': 183, 'scale-stand': 58, 'scale-dial': 5 };

const read = async (rel) => parseSTL(await readFile(path.join(KIT, `${rel}.stl`)));
const load = async (name, density) => {
  const pos = await read(`view/${name}`);
  const f = solidFacts(pos);
  return { name, pos, mass: AS_SLICED[name] ?? f.volume * density, com: f.com, volume: f.volume };
};
const join = (...bodies) => {
  const mass = bodies.reduce((s, b) => s + b.mass, 0);
  return { mass, com: [0, 1, 2].map((a) => bodies.reduce((s, b) => s + b.mass * b.com[a], 0) / mass) };
};
const deg = (rad) => (rad * 180) / Math.PI;
const f1 = (v) => v.toFixed(1);
const f2 = (v) => v.toFixed(2);
const signed = (v) => `${v >= 0 ? '+' : ''}${f1(v)}`;

/** The sideways push, at a given height, that starts a free-standing thing tipping over each
 *  edge of its foot. `foot` is the part that stands on the table. */
const tipping = (foot, bodies, height) => {
  const all = join(...bodies);
  let floor = Infinity;
  for (let i = 2; i < foot.pos.length; i += 3) floor = Math.min(floor, foot.pos[i]);
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (let i = 0; i < foot.pos.length; i += 3) {
    if (foot.pos[i + 2] > floor + 0.05) continue;
    for (let a = 0; a < 2; a++) { lo[a] = Math.min(lo[a], foot.pos[i + a]); hi[a] = Math.max(hi[a], foot.pos[i + a]); }
  }
  const push = (reach) => (all.mass * NEWTONS * reach) / height;
  const t = { mass: all.mass, back: push(hi[1] - all.com[1]), front: push(all.com[1] - lo[1]), side: Math.min(push(hi[0] - all.com[0]), push(all.com[0] - lo[0])) };
  return { ...t, least: Math.min(t.back, t.front, t.side) };
};
const topOf = (body) => body.pos.reduce((top, v, i) => (i % 3 === 2 && v > top ? v : top), -Infinity);

/** The least plastic between a part's outside and the coins sealed in it. */
const coinCover = (part) => {
  const [outside, ...rest] = shellsOf(part.pos);
  const pockets = rest.filter((s) => s.volume < 0);
  return { pockets: pockets.length, least: Math.min(...pockets.map((p) => gapBetween(p.pos, outside.pos))) };
};

// ---- Tightrope Rooster -------------------------------------------------------------------
{
  const rooster = join(await load('rooster-body', PETG), await load('rooster-trim', PETG));
  const behind = rooster.com[0] - TOE.x; // + is toward his beak
  const below = TOE.z - rooster.com[2];
  console.log('Tightrope Rooster');
  console.log(`  mass, printed solid       ${f1(rooster.mass)} g`);
  console.log(`  centre of mass            ${f1(below)} mm below the toe, ${f2(Math.abs(behind))} mm ${behind < 0 ? 'behind' : 'ahead of'} it`);
  console.log(`  so he hangs               ${f2(deg(Math.atan2(Math.abs(behind), below)))} degrees off the drawn pose`);
  console.log(`  ${below > 0 ? 'stable: the weight is under the support' : 'NOT stable: the weight is above the support'}`);

  const base = await load('rooster-base', PETG); // solid, so the mesh weighs it
  const post = await load('rooster-perch', PETG);
  const top = topOf(post);
  const on = tipping(base, [base, post, rooster], top);
  const off = tipping(base, [base, post], top);
  console.log(`  perch: base ${f1(base.mass)} g, post ${f1(post.mass)} g`);
  console.log(`  a push at the post's top (${Math.round(top)} mm up) tips the perch over at ${f2(on.least)} N with him on it, ${f2(off.least)} N without`);
}

// ---- Nickel Egg Scale --------------------------------------------------------------------
{
  const beam = await load('scale-beam', PETG); // its two coin pockets are hollow in the mesh
  const pan = await load('scale-pan', PETG);
  const coins = await load('scale-nickels', 0); // only their position is used
  const nickels = { mass: 10 * NICKEL, com: coins.com };
  const arm = join(beam, nickels);
  const X = arm.com[0] - PIVOT.x; // right of the pivot
  const Z = PIVOT.z - arm.com[2]; // below the pivot
  // Torques about the knife edge: (pan + egg) * PAN_ARM = M * (X + Z * tan(tilt)), tilt + = pan down.
  const tanPerGram = PAN_ARM / (arm.mass * Z);
  const level = (arm.mass * X) / PAN_ARM - pan.mass;
  const tilt = (grams) => deg(Math.atan((grams - level) * tanPerGram));
  const grams = (degrees) => level + Math.tan((degrees * Math.PI) / 180) / tanPerGram;
  console.log('\nNickel Egg Scale');
  console.log(`  beam ${f1(beam.mass)} g, pan ${f1(pan.mass)} g, ten nickels ${f1(nickels.mass)} g`);
  console.log(`  needle hangs straight at  ${f2(level)} g in the pan`);
  console.log(`  needle travel             ${(REACH * tanPerGram).toFixed(3)} mm per gram, read ${REACH} mm under the pivot`);
  console.log(`  it can read               ${f1(grams(STOPS[0]))} to ${f1(grams(STOPS[1]))} g, between its stops at ${STOPS[0]} and +${STOPS[1]} degrees`);
  for (const [name, g] of [['Peewee', 35.4], ['Small', 42.5], ['Medium', 49.6], ['Large', 56.7], ['Extra Large', 63.8], ['Jumbo', 70.9]]) {
    console.log(`  ${name.padEnd(12)} from ${f1(g)} g   needle at ${signed(tilt(g))} degrees`);
  }
  console.log(`  check: 11 nickels (55 g)  needle at ${signed(tilt(55))} degrees`);
  const cover = coinCover(beam);
  console.log(`  plastic over the nickels  at least ${f2(cover.least)} mm, round ${cover.pockets} sealed pockets`);

  const stand = [await load('scale-base', PLA), await load('scale-stand', PLA), await load('scale-dial', PLA), beam, nickels, pan];
  const top = topOf(stand[1]);
  const empty = tipping(stand[0], stand, top);
  const egg = { mass: 60, com: [PIVOT.x - PAN_ARM, pan.com[1], pan.com[2]] };
  const loaded = tipping(stand[0], [...stand, egg], top);
  console.log(`  a push at the top (${Math.round(top)} mm up) tips it over: backwards at ${f2(empty.back)} N, forwards at ${f2(empty.front)} N, sideways at ${f2(empty.side)} N`);
  console.log(`  with a 60 g egg in the pan: backwards at ${f2(loaded.back)} N, forwards at ${f2(loaded.front)} N`);
}

// ---- Egg Roll-Off ------------------------------------------------------------------------
console.log('\nEgg Roll-Off');
for (const [name, kind] of [['round (owl)', 'owl'], ['hen', 'hen'], ['pointed (murre)', 'murre']]) {
  const egg = await load(`rolloff-${kind}`, PLA);
  const r = eggRoll(egg.pos);
  const circle = r.rollRadius > 2000 ? 'near enough straight' : `a circle ${Math.round(r.rollRadius)} mm in radius`;
  console.log(`  ${name.padEnd(16)} ${f1(r.length)} x ${f1(r.breadth)} mm, ${f1(egg.volume / 1000)} cm3, ${f1(egg.mass)} g solid, rests tilted ${f1(r.tiltDeg)} degrees, rolls ${circle}`);
  // Each half lies on the bed on its cut face, so the face is whatever touches z = 0.
  const faces = [];
  for (const half of ['blunt', 'pointed']) {
    const pos = await read(`egg-${kind}-${half}-half`);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 2] < 0.01) { lo = Math.min(lo, pos[i]); hi = Math.max(hi, pos[i]); }
    faces.push(hi - lo);
  }
  console.log(`  ${''.padEnd(16)} glued across a face ${f1(Math.min(...faces))} mm wide`);
}

// ---- Stand-Up Egg ------------------------------------------------------------------------
{
  const shell = await load('standup-shell', PETG);
  const yolk = await load('standup-yolk', PETG); // its coin cave is hollow in the mesh
  const coins = await load('standup-pennies', 0);
  const pennies = { mass: 8 * PENNY, com: coins.com };
  const centre = EGG_FLOOR + BOWL_RADIUS;
  const low = join(shell, yolk, pennies).com[2] - EGG_FLOOR;
  // Flipping the yolk turns it over about the egg's widest ring, which is level with the ball's centre.
  const flip = (b) => ({ mass: b.mass, com: [b.com[0], b.com[1], 2 * centre - b.com[2]] });
  const high = join(shell, flip(yolk), flip(pennies)).com[2] - EGG_FLOOR;
  console.log('\nStand-Up Egg');
  console.log(`  shell ${f1(shell.mass)} g, yolk ${f1(yolk.mass)} g, eight pennies ${f1(pennies.mass)} g`);
  console.log(`  centre of its round end   ${f1(centre)} mm above the table`);
  console.log(`  yolk screwed in low       weight ${f1(low)} mm up: ${f1(centre - low)} mm ${low < centre ? 'below the centre, so it rights itself' : 'ABOVE the centre'}`);
  console.log(`  yolk screwed in high      weight ${f1(high)} mm up: ${f1(high - centre)} mm ${high > centre ? 'above the centre, so it cannot stand' : 'BELOW the centre'}`);
  console.log(`  plastic over the pennies  at least ${f2(coinCover(yolk).least)} mm`);
}
