#!/usr/bin/env node
// Brings a CAD export of one kit into docs/models/<kit>, so the files the gallery offers always
// come from one place and are named the same way.
//
//   node tools/import-kit.mjs physics-lab <export-dir> [--dry] [--out <dir>]
//   node tools/import-kit.mjs coop-gear <export-dir> [--dry] [--out <dir>]
//   node tools/import-kit.mjs hen-swing <export-dir> [--dry] [--out <dir>]
//
// An export folder holds the kit's print plates (*-plate-N.3mf), an STL and a STEP of each part
// in its own axes, and assembled/ with an STL of each item put together. The hen swing's export
// is laid out a little differently: parts/ (STL and STEP), on-bed/ (each part laid as it prints)
// and bodies/ (every body of the hung swing as its own STL, in the assembly's axes). This writes:
//   <plate>.3mf            the print plates, renamed for what is on them
//   <part>.stl             every printed part, laid as it prints
//   <part>.step            the CAD file of every printed part
//   view/<name>.stl        the assembled items, split by colour, for the viewer and the physics check
// It stops short of deleting anything: files that the export no longer accounts for are listed.
// --dry shows what would be written. --out writes somewhere other than docs/models/<kit>.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSTL } from '../docs/assets/stl.js';
import { solidFacts, eggRoll } from './mesh-facts.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const outAt = args.indexOf('--out');
const outArg = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
const [kit, exportDir] = args.filter((a) => !a.startsWith('--'));
if (!['physics-lab', 'coop-gear', 'hen-swing'].includes(kit) || !exportDir) {
  console.error('usage: node tools/import-kit.mjs physics-lab|coop-gear|hen-swing <export-dir> [--dry] [--out <dir>]');
  process.exit(1);
}
const outDir = path.resolve(outArg ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'models', kit));
const written = [];
const problems = [];

const writeSTL = (file, soup, header) => {
  const n = soup.length / 9;
  const buf = Buffer.alloc(84 + n * 50);
  buf.write(header, 0, 'ascii');
  buf.writeUInt32LE(n, 80);
  for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) buf.writeFloatLE(soup[t * 9 + k], 84 + t * 50 + 12 + k * 4);
  written.push(path.relative(outDir, file));
  if (!dry) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, buf); }
};
const copy = (from, to) => {
  written.push(path.relative(outDir, to));
  if (!dry) { mkdirSync(path.dirname(to), { recursive: true }); copyFileSync(from, to); }
};
const span = (soup) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < soup.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], soup[i + a]); hi[a] = Math.max(hi[a], soup[i + a]); }
  return { lo, hi, text: lo.map((v, a) => `${v.toFixed(1)}..${hi[a].toFixed(1)}`).join('  ') };
};
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol * Math.abs(b);
const stl = (rel) => parseSTL(readFileSync(path.join(exportDir, rel)));
const vol = (rel) => solidFacts(stl(rel)).volume;

// ---------------------------------------------------------------- 3MF plates
function readPlate(file) {
  const xml = execFileSync('unzip', ['-p', file, '3D/3dmodel.model'], { maxBuffer: 1 << 30 }).toString();
  const attr = (s, k) => { const m = new RegExp(`\\b${k}="([^"]*)"`).exec(s); return m ? m[1] : null; };
  const objects = new Map();
  for (const m of xml.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)) {
    const verts = [...m[2].matchAll(/<vertex\b([^>]*)\/>/g)].map((v) => [+attr(v[1], 'x'), +attr(v[1], 'y'), +attr(v[1], 'z')]);
    const tris = [...m[2].matchAll(/<triangle\b([^>]*)\/>/g)].map((t) => [+attr(t[1], 'v1'), +attr(t[1], 'v2'), +attr(t[1], 'v3')]);
    const comps = [...m[2].matchAll(/<component\b([^>]*)\/>/g)].map((c) => ({ id: attr(c[1], 'objectid'), t: attr(c[1], 'transform') }));
    objects.set(attr(m[1], 'id'), { name: attr(m[1], 'name'), verts, tris, comps });
  }
  const mat = (t) => (t ? t.trim().split(/\s+/).map(Number) : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
  const apply = (m, p) => [p[0] * m[0] + p[1] * m[3] + p[2] * m[6] + m[9], p[0] * m[1] + p[1] * m[4] + p[2] * m[7] + m[10], p[0] * m[2] + p[1] * m[5] + p[2] * m[8] + m[11]];
  const mul = (a, b) => { // a first, then b
    const r = new Array(12);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const ai = i < 3 ? [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]] : [a[9], a[10], a[11]];
      r[i * 3 + j] = ai[0] * b[j] + ai[1] * b[3 + j] + ai[2] * b[6 + j] + (i === 3 ? b[9 + j] : 0);
    }
    return r;
  };
  const soup = (id, m, out) => {
    const o = objects.get(id);
    for (const t of o.tris) for (const k of t) out.push(...apply(m, o.verts[k]));
    for (const c of o.comps) soup(c.id, mul(mat(c.t), m), out);
    return out;
  };
  return [...xml.matchAll(/<item\b([^>]*)\/>/g)].map((i) => ({ name: objects.get(attr(i[1], 'objectid')).name, soup: soup(attr(i[1], 'objectid'), mat(attr(i[1], 'transform')), []) }));
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const platesIn = (dir) => readdirSync(dir).filter((f) => /-plate-\d+\.3mf$/.test(f)).sort((a, b) => parseInt(a.match(/(\d+)\.3mf/)[1]) - parseInt(b.match(/(\d+)\.3mf/)[1]));

// ---------------------------------------------------------------- the separate surfaces of a mesh
function shells(pos) {
  const tris = pos.length / 9;
  const { lo, hi } = span(pos);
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
    const soup = new Float64Array(ts.length * 9);
    ts.forEach((t, i) => { for (let k = 0; k < 9; k++) soup[i * 9 + k] = pos[t * 9 + k]; });
    return { soup, volume: solidFacts(soup).volume, ...span(soup) };
  }).sort((a, b) => Math.abs(b.volume) - Math.abs(a.volume));
}
const inside = (a, b, slack = 0.01) => [0, 1, 2].every((k) => a.lo[k] >= b.lo[k] - slack && a.hi[k] <= b.hi[k] + slack);

/** Split one assembled STL into its surfaces, name each with `classify`, and write a mesh per name.
 *  A surface named 'skip' is left out; one that gets no name is reported. */
function views(file, classify) {
  if (!existsSync(path.join(exportDir, file))) { problems.push(`no ${file}`); return; }
  const list = shells(stl(file));
  const groups = new Map();
  console.log(`VIEW ${file}: ${list.length} surfaces`);
  for (const s of list) {
    const name = classify(s, list);
    if (!name) { problems.push(`${file}: surface of ${(s.volume / 1000).toFixed(3)} cm3 at ${s.text} not recognised`); continue; }
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(s);
  }
  for (const [name, ss] of groups) {
    if (name === 'skip') continue;
    const soup = new Float64Array(ss.reduce((n, s) => n + s.soup.length, 0));
    let o = 0;
    for (const s of ss) { soup.set(s.soup, o); o += s.soup.length; }
    writeSTL(path.join(outDir, 'view', `${name}.stl`), soup, 'CatShack Chickens display mesh');
    console.log(`  view/${name.padEnd(26)} ${String(ss.length).padStart(3)} surfaces ${(ss.reduce((v, s) => v + s.volume, 0) / 1000).toFixed(3).padStart(9)} cm3   ${span(soup).text}`);
  }
}

// ================================================================ physics lab
function importLab() {
const PLATE_NAMES = [
  [/^Tightrope rooster$/, 'tightrope-rooster'],
  [/^Egg scale dial$/, 'egg-scale-dial'],
  [/^Rooster perch/, 'rooster-perch'],
  [/^Egg scale (base|stand)$/, 'egg-scale-stand'],
  [/^Egg scale beam$/, 'egg-scale-beam'],
  [/^(Egg scale pan|Yolk weight)$/, 'scale-pan-and-yolk'],
  [/^Roll-off ramp$/, 'rolloff-ramp'],
  [/^Hen egg$/, 'egg-hen'],
  [/^Round egg/, 'egg-owl'],
  [/^Pointed egg/, 'egg-murre'],
  [/^Stand-up egg (bowl|cap)$/, 'standup-egg-shell'],
];
const PART_NAMES = {
  'Tightrope rooster': 'tightrope-rooster', 'Egg scale dial': 'egg-scale-dial', 'Rooster perch': 'rooster-perch', 'Rooster perch base': 'rooster-perch-base',
  'Egg scale base': 'egg-scale-base', 'Egg scale stand': 'egg-scale-stand', 'Egg scale beam': 'egg-scale-beam',
  'Egg scale pan': 'egg-scale-pan', 'Yolk weight': 'standup-egg-yolk', 'Roll-off ramp': 'rolloff-ramp',
  'Stand-up egg bowl': 'standup-egg-bowl', 'Stand-up egg cap': 'standup-egg-cap',
};
const EGGS = { 'Hen egg': ['hen', 'egg_hen'], 'Round egg (owl)': ['owl', 'egg_round_owl'], 'Pointed egg (murre)': ['murre', 'egg_murre'] };

console.log('PLATES');
const plates = platesIn(exportDir);
const usedPlateNames = new Set();
for (const f of plates) {
  const items = readPlate(path.join(exportDir, f));
  const names = items.map((i) => i.name);
  const rule = PLATE_NAMES.find(([re]) => names.some((n) => re.test(n)));
  let plateName = rule ? rule[1] : slug(names[0]);
  if (!rule) problems.push(`plate ${f}: no name rule for ${names.join(', ')}`);
  if (usedPlateNames.has(plateName)) { problems.push(`plate ${f}: second plate named ${plateName}`); plateName += '-2'; }
  usedPlateNames.add(plateName);
  copy(path.join(exportDir, f), path.join(outDir, `${plateName}.3mf`));
  console.log(`  ${f.replace(/^.*plate-/, 'plate ').replace('.3mf', '').padEnd(9)} -> ${plateName}.3mf`);
  for (const it of items) {
    let part = PART_NAMES[it.name];
    const v = solidFacts(it.soup).volume;
    if (EGGS[it.name]) {
      const [kind, stem] = EGGS[it.name];
      const blunt = vol(`rolloff/${stem}_blunt_half.stl`), pointed = vol(`rolloff/${stem}_pointed_half.stl`);
      part = near(v, blunt, 0.005) ? `egg-${kind}-blunt-half` : near(v, pointed, 0.005) ? `egg-${kind}-pointed-half` : null;
      if (!part) problems.push(`plate ${f}: ${it.name} of ${(v / 1000).toFixed(2)} cm3 matches neither half`);
    }
    if (!part) { part = slug(it.name); problems.push(`plate ${f}: no part name for "${it.name}", used ${part}`); }
    const s = span(it.soup);
    if (s.lo[2] < -0.01 || s.lo[0] < 0 || s.lo[1] < 0 || s.hi[0] > 256 || s.hi[1] > 256 || s.hi[2] > 256) problems.push(`${part}: off the 256 mm bed: ${s.text}`);
    writeSTL(path.join(outDir, `${part}.stl`), it.soup, 'CatShack Chickens, laid as printed, mm');
    console.log(`      ${part.padEnd(26)} ${(v / 1000).toFixed(2).padStart(7)} cm3   ${s.text}`);
  }
}

// ---------------------------------------------------------------- STEP files
console.log('STEP');
const STEP_NAMES = {
  'rooster/tightrope_rooster_one_piece.step': 'tightrope-rooster', 'rooster/rooster_perch.step': 'rooster-perch', 'rooster/rooster_perch_base.step': 'rooster-perch-base',
  'scale/egg_scale_base.step': 'egg-scale-base', 'scale/egg_scale_stand.step': 'egg-scale-stand', 'scale/egg_scale_beam.step': 'egg-scale-beam',
  'scale/egg_scale_pan.step': 'egg-scale-pan', 'scale/egg_scale_dial_one_piece.step': 'egg-scale-dial',
  'rolloff/rolloff_ramp.step': 'rolloff-ramp',
  'rolloff/egg_hen_blunt_half.step': 'egg-hen-blunt-half', 'rolloff/egg_hen_pointed_half.step': 'egg-hen-pointed-half',
  'rolloff/egg_round_owl_blunt_half.step': 'egg-owl-blunt-half', 'rolloff/egg_round_owl_pointed_half.step': 'egg-owl-pointed-half',
  'rolloff/egg_murre_blunt_half.step': 'egg-murre-blunt-half', 'rolloff/egg_murre_pointed_half.step': 'egg-murre-pointed-half',
  'standup/standup_egg_bowl.step': 'standup-egg-bowl', 'standup/standup_egg_cap.step': 'standup-egg-cap', 'standup/standup_egg_yolk.step': 'standup-egg-yolk',
};
// Separate colours of the two-colour parts: the one-piece file is the one that is published.
const STEP_SKIP = new Set(['rooster/tightrope_rooster_body.step', 'rooster/tightrope_rooster_leg.step', 'rooster/tightrope_rooster_beak.step', 'scale/egg_scale_dial.step', 'scale/egg_scale_dial_marks.step']);
for (const dir of ['rooster', 'scale', 'rolloff', 'standup']) {
  if (!existsSync(path.join(exportDir, dir))) { problems.push(`no ${dir}/ folder in the export`); continue; }
  for (const f of readdirSync(path.join(exportDir, dir)).filter((n) => n.endsWith('.step')).sort()) {
    const rel = `${dir}/${f}`;
    if (STEP_SKIP.has(rel)) continue;
    let name = STEP_NAMES[rel];
    if (!name) { name = slug(f.replace(/\.step$/, '')); problems.push(`no name for ${rel}, used ${name}`); }
    copy(path.join(exportDir, rel), path.join(outDir, `${name}.step`));
    console.log(`  ${rel.padEnd(44)} -> ${name}.step`);
  }
}

// ---------------------------------------------------------------- assembled views
// Rooster: his body and trim are told by volume. The post and its base touch in the assembled
// model, so they come out as one surface there; their own files share an origin, and are moved
// to where that surface stands.
{
  const body = vol('rooster/tightrope_rooster_body.stl');
  const stand = [];
  views('assembled/demo_rooster.stl', (s) => {
    if (near(s.volume, body, 0.004)) return 'rooster-body';
    if (s.volume < 1500) return 'rooster-trim';
    stand.push(s);
    return 'skip';
  });
  const parts = [['rooster-perch', 'rooster/rooster_perch.stl'], ['rooster-base', 'rooster/rooster_perch_base.stl']].filter(([, rel]) => existsSync(path.join(exportDir, rel))).map(([name, rel]) => ({ name, soup: stl(rel) }));
  const all = span(Float64Array.from(parts.flatMap((p) => [...p.soup])));
  const lo = [0, 1, 2].map((a) => Math.min(...stand.map((s) => s.lo[a]))), hi = [0, 1, 2].map((a) => Math.max(...stand.map((s) => s.hi[a])));
  const shift = lo.map((v, a) => v - all.lo[a]);
  const fits = hi.every((v, a) => Math.abs(v - all.hi[a] - shift[a]) < 0.05);
  const volumes = near(stand.reduce((n, s) => n + s.volume, 0), parts.reduce((n, p) => n + solidFacts(p.soup).volume, 0), 0.004);
  if (!fits || !volumes) problems.push(`demo_rooster: the stand in the assembled model does not match the perch files (size ${fits}, volume ${volumes})`);
  for (const p of parts) {
    const moved = Float64Array.from(p.soup, (v, i) => v + shift[i % 3]);
    writeSTL(path.join(outDir, 'view', `${p.name}.stl`), moved, 'CatShack Chickens display mesh');
    console.log(`  view/${p.name.padEnd(18)} moved by ${shift.map((v) => v.toFixed(1)).join(', ')}   ${span(moved).text}`);
  }
}
// Scale: hollows go with the beam, coin stacks are told by their size, small raised shapes are the dial's marks.
{
  const v = { base: vol('scale/egg_scale_base.stl'), stand: vol('scale/egg_scale_stand.stl'), pan: vol('scale/egg_scale_pan.stl'), dial: vol('scale/egg_scale_dial.stl'), beam: vol('scale/egg_scale_beam.stl') };
  const nickels = Math.PI * (21.21 / 2) ** 2 * 9.75;
  views('assembled/demo_scale.stl', (s, all) => {
    if (s.volume < 0) return 'scale-beam';
    if (near(s.volume, v.base)) return 'scale-base';
    if (near(s.volume, v.stand)) return 'scale-stand';
    if (near(s.volume, v.pan)) return 'scale-pan';
    if (near(s.volume, v.dial)) return 'scale-dial';
    if (near(s.volume, nickels)) return 'scale-nickels';
    const hollows = all.filter((h) => h.volume < 0 && inside(h, s)).reduce((n, h) => n + h.volume, 0);
    if (near(s.volume + hollows, v.beam)) return 'scale-beam';
    if (s.volume < 60) return 'scale-marks';
    return null;
  });
}
// Roll-off: the three eggs have the same volume, so tell them apart by length.
{
  const ramp = vol('rolloff/rolloff_ramp.stl');
  const len = (stem) => span(stl(`rolloff/${stem}_pointed_half.stl`)).hi[2];
  const eggs = [['rolloff-owl', len('egg_round_owl')], ['rolloff-hen', len('egg_hen')], ['rolloff-murre', len('egg_murre')]];
  views('assembled/demo_rolloff.stl', (s) => {
    if (near(s.volume, ramp)) return 'rolloff-ramp';
    const l = eggRoll(s.soup).length;
    const e = eggs.find(([, want]) => Math.abs(l - want) < 0.4);
    return e ? e[0] : null;
  });
}
// Stand-up egg: bowl and cap together are the shell; the yolk keeps its coin cave; the pennies are told by size.
{
  const shell = vol('standup/standup_egg_bowl.stl') + vol('standup/standup_egg_cap.stl');
  const yolk = vol('standup/standup_egg_yolk.stl');
  const pennies = Math.PI * (19.05 / 2) ** 2 * 12.16;
  views('assembled/demo_egg.stl', (s, all) => {
    if (s.volume < 0) return 'standup-yolk';
    if (near(s.volume, shell)) return 'standup-shell';
    if (near(s.volume, pennies)) return 'standup-pennies';
    const hollows = all.filter((h) => h.volume < 0 && inside(h, s)).reduce((n, h) => n + h.volume, 0);
    if (near(s.volume + hollows, yolk)) return 'standup-yolk';
    return null;
  });
}

// Stand-up egg, opened: the bowl standing, the yolk seated in it, and the cap lifted clear.
// Each part's own file stands on the same axis, with the egg's widest ring at the bowl's rim.
{
  const rim = span(stl('standup/standup_egg_bowl.stl')).hi[2];
  const raise = (soup, dz) => Float64Array.from(soup, (v, i) => (i % 3 === 2 ? v + dz : v));
  writeSTL(path.join(outDir, 'view', 'standup-open-bowl.stl'), stl('standup/standup_egg_bowl.stl'), 'CatShack Chickens display mesh');
  writeSTL(path.join(outDir, 'view', 'standup-open-yolk.stl'), raise(stl('standup/standup_egg_yolk.stl'), rim), 'CatShack Chickens display mesh');
  writeSTL(path.join(outDir, 'view', 'standup-open-cap.stl'), raise(stl('standup/standup_egg_cap.stl'), rim + 22), 'CatShack Chickens display mesh');
  console.log(`VIEW opened egg: bowl, yolk seated at its rim (${rim.toFixed(1)} mm up), cap lifted 22 mm`);
}

}

// ================================================================ coop gear
function importCoop() {
  // Parts: a STEP of each, and an STL laid as it prints where the export has one.
  console.log('PARTS');
  if (!existsSync(path.join(exportDir, 'parts'))) { problems.push('no parts/ folder in the export'); return; }
  for (const f of readdirSync(path.join(exportDir, 'parts')).filter((n) => n.endsWith('.step')).sort()) {
    const stem = f.replace(/\.step$/, '');
    const name = slug(stem);
    const laid = existsSync(path.join(exportDir, 'on-bed', `${stem}.stl`)) ? `on-bed/${stem}.stl` : `parts/${stem}.stl`;
    if (!existsSync(path.join(exportDir, laid))) { problems.push(`no STL for ${stem}`); continue; }
    copy(path.join(exportDir, 'parts', f), path.join(outDir, `${name}.step`));
    copy(path.join(exportDir, laid), path.join(outDir, `${name}.stl`));
    console.log(`  ${name.padEnd(24)} ${(vol(laid) / 1000).toFixed(2).padStart(7)} cm3   ${span(stl(laid)).text}   (${laid})`);
  }

  // Plates: named for what is on them. The sign and name plate are published as their own
  // two-colour files, so the kit plate that holds both is left out.
  console.log('PLATES');
  const PLATE_NAMES = [
    [/^Roost bracket$/, 'roost-brackets'], [/^Mite Watch sleeve$/, 'mite-watch-sleeve'], [/^Mite Watch drawer$/, 'mite-watch-drawer'],
    [/^Egg Armor (base|lid)$/, 'egg-armor'], [/^Candler bridge$/, 'candler-bridge'], [/^Candler cup$/, 'candler-cup'],
    [/^(Coop sign|Hen name)/, null],
  ];
  const used = new Set();
  for (const f of platesIn(exportDir)) {
    const names = [...new Set(readPlate(path.join(exportDir, f)).map((i) => i.name))];
    const hits = [...new Set(names.map((n) => PLATE_NAMES.find(([re]) => re.test(n))).map((r) => (r ? r[1] : undefined)))];
    const label = f.replace(/^.*plate-/, 'plate ').replace('.3mf', '').padEnd(9);
    if (hits.length !== 1 || hits[0] === undefined) { problems.push(`plate ${f}: cannot name a plate holding ${names.join(', ')}`); continue; }
    if (hits[0] === null) { console.log(`  ${label} left out: ${names.join(', ')}`); continue; }
    if (used.has(hits[0])) { problems.push(`plate ${f}: second plate named ${hits[0]}`); continue; }
    used.add(hits[0]);
    copy(path.join(exportDir, f), path.join(outDir, `${hits[0]}.3mf`));
    console.log(`  ${label} -> ${hits[0]}.3mf   ${names.join(', ')}`);
  }
  for (const [from, to] of [['coop_sign_two_colour.3mf', 'coop-sign.3mf'], ['name_plate_two_colour.3mf', 'name-plate.3mf']]) {
    if (!existsSync(path.join(exportDir, from))) { problems.push(`no ${from}`); continue; }
    copy(path.join(exportDir, from), path.join(outDir, to));
    console.log(`  ${from} -> ${to}`);
  }

  // Views. Printed parts are told by their volume; what is left is wood, card or screws.
  const part = (stem) => vol(`parts/${stem}.stl`);
  {
    const bracket = part('roost_bracket');
    views('assembled/roost_brackets.stl', (s, all) => {
      if (near(s.volume, bracket, 0.004)) return 'roost-brackets-brackets';
      if (s.volume > 300e3) return 'roost-brackets-bar';
      // Small things: lettering stands on a bracket and stays inside its outline; screws stick out of the back.
      if (all.some((b) => near(b.volume, bracket, 0.004) && inside(s, b, 2))) return 'roost-brackets-brackets';
      return s.volume < 3e3 ? 'roost-brackets-screws' : null;
    });
  }
  for (const [file, prefix] of [['assembled/mite_watch.stl', 'mite-watch'], ['assembled/mite_watch_open.stl', 'mite-watch-open']]) {
    const sleeve = part('mite_watch_sleeve'), drawer = part('mite_watch_drawer');
    views(file, (s) => {
      if (near(s.volume, sleeve, 0.004)) return `${prefix}-sleeve`;
      if (near(s.volume, drawer, 0.004)) return `${prefix}-drawer`;
      if (s.volume > 10e3 && s.hi[2] - s.lo[2] < 6) return `${prefix}-card`;
      return s.volume < 3e3 ? `${prefix}-screws` : null;
    });
  }
  for (const [file, prefix, stems] of [['assembled/egg_armor.stl', 'egg-armor', { base: 'egg_armor_base', lid: 'egg_armor_lid' }], ['assembled/egg_candler.stl', 'egg-candler', { bridge: 'candler_bridge', cup: 'candler_cup' }]]) {
    const want = Object.entries(stems).map(([name, stem]) => [name, part(stem)]);
    views(file, (s) => {
      const hit = want.find(([, v]) => near(s.volume, v, 0.004));
      return hit ? `${prefix}-${hit[0]}` : null;
    });
  }
}

// ================================================================ hen swing
function importSwing() {
  // Parts: each cap is one two-colour object, so its published STL and STEP are the one-piece ones.
  console.log('PARTS');
  for (const [name, laid, step] of [
    ['roof-fish', 'on-bed/roof_fish.stl', 'parts/roof_fish.step'],
    ['cat-cap-left', 'on-bed/cat_cap_left.stl', 'parts/cat_cap_left_one_piece.step'],
    ['cat-cap-right', 'on-bed/cat_cap_right.stl', 'parts/cat_cap_right_one_piece.step'],
  ]) {
    if (!existsSync(path.join(exportDir, laid)) || !existsSync(path.join(exportDir, step))) { problems.push(`no files for ${name}`); continue; }
    copy(path.join(exportDir, laid), path.join(outDir, `${name}.stl`));
    copy(path.join(exportDir, step), path.join(outDir, `${name}.step`));
    console.log(`  ${name.padEnd(16)} ${(vol(laid) / 1000).toFixed(2).padStart(7)} cm3   ${span(stl(laid)).text}`);
  }

  console.log('PLATES');
  for (const f of platesIn(exportDir)) {
    const names = [...new Set(readPlate(path.join(exportDir, f)).map((i) => i.name))];
    const name = names.every((n) => /^Roof fish$/.test(n)) ? 'roof-fish' : names.every((n) => /^Cat/.test(n)) ? 'cat-caps' : null;
    if (!name) { problems.push(`plate ${f}: cannot name a plate holding ${names.join(', ')}`); continue; }
    copy(path.join(exportDir, f), path.join(outDir, `${name}.3mf`));
    console.log(`  ${f.replace(/^.*plate-/, 'plate ').replace('.3mf', '').padEnd(9)} -> ${name}.3mf   ${names.join(', ')}`);
  }

  // Views. The export gives every body its own file in the assembly's axes, so nothing has to be told apart.
  console.log('VIEWS');
  const body = (...names) => Float64Array.from(names.flatMap((n) => [...stl(`bodies/${n}.stl`)]));
  const view = (name, soup) => { writeSTL(path.join(outDir, 'view', `${name}.stl`), soup, 'CatShack Chickens display mesh'); console.log(`  view/${name.padEnd(24)} ${String(soup.length / 9).padStart(6)} triangles   ${span(soup).text}`); };
  const whole = { 'swing-bar': body('bar'), 'swing-caps': body('cap_left', 'cap_right'), 'swing-faces': body('face_left', 'face_right'), 'swing-ropes': body('rope_left', 'rope_right'), 'swing-fish': body('fish_left', 'fish_right'), 'swing-knots': body('knot_left', 'knot_right'), 'swing-mesh': body('roof_mesh') };
  for (const [name, soup] of Object.entries(whole)) view(name, soup);

  // The same swing with its ropes drawn short, so that a card's picture can show both ends at a
  // readable size. The roof, fish and knots come down together; the ropes are redrawn to reach them.
  const roofZ = span(whole['swing-mesh']).hi[2], drop = roofZ - 1000;
  const lower = (soup) => Float64Array.from(soup, (v, i) => (i % 3 === 2 ? v - drop : v));
  view('short-fish', lower(whole['swing-fish']));
  view('short-knots', lower(whole['swing-knots']));
  view('short-mesh', lower(whole['swing-mesh']));
  const ropes = [];
  for (const side of ['rope_left', 'rope_right']) {
    const s = span(stl(`bodies/${side}.stl`)), x = (s.lo[0] + s.hi[0]) / 2, y = (s.lo[1] + s.hi[1]) / 2, z0 = s.lo[2], z1 = s.hi[2] - drop, r = 3, n = 12;
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * k) / n, b = (2 * Math.PI * (k + 1)) / n;
      const p = (t, z) => [x + r * Math.cos(t), y + r * Math.sin(t), z];
      ropes.push(...p(a, z0), ...p(b, z0), ...p(a, z1), ...p(b, z0), ...p(b, z1), ...p(a, z1), x, y, z0, ...p(b, z0), ...p(a, z0), x, y, z1, ...p(a, z1), ...p(b, z1));
    }
  }
  view('short-ropes', Float64Array.from(ropes));

  // One cap laid as it prints, in its two colours. The other differs only in its lettering.
  view('print-cap-left-body', Float64Array.from(stl('on-bed/cat_cap_left_body.stl')));
  view('print-cap-left-face', Float64Array.from(stl('on-bed/cat_cap_left_face.stl')));
}

if (kit === 'physics-lab') importLab();
else if (kit === 'coop-gear') importCoop();
else importSwing();

// ---------------------------------------------------------------- what is left over
if (existsSync(outDir)) {
  const have = [];
  for (const f of readdirSync(outDir)) if (/\.(stl|step|3mf)$/.test(f)) have.push(f);
  if (existsSync(path.join(outDir, 'view'))) for (const f of readdirSync(path.join(outDir, 'view'))) if (f.endsWith('.stl')) have.push(`view/${f}`);
  const stale = have.filter((f) => !written.includes(f));
  console.log(stale.length ? `STALE (in the kit folder, not in this export):\n  ${stale.join('\n  ')}` : 'STALE: none');
}
console.log(problems.length ? `PROBLEMS:\n  ${problems.join('\n  ')}` : 'PROBLEMS: none');
console.log(`${written.length} files ${dry ? 'would be written' : 'written'}`);
