#!/usr/bin/env node
// Writes IDEAS.md from docs/assets/catalog.js, so the brainstorm reads the same on GitHub
// as it does in the gallery.
//
//   node tools/write-ideas.mjs

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { AISLES, ITEMS, SOURCES } from '../docs/assets/catalog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ready = ITEMS.filter((it) => it.status === 'ready').length;
const bench = ITEMS.filter((it) => it.status === 'prototype').length;
const keys = Object.keys(SOURCES);

const lines = [
  '# The brainstorm',
  '',
  `${ITEMS.length} things worth printing for a backyard flock. ${ready} are modelled and ready to download${bench ? `, ${bench} ${bench === 1 ? 'is a prototype' : 'are prototypes'} with a problem still open,` : ';'} the rest are waiting their turn.`,
  'None of them touch feed or water.',
  '',
  'This page is written by `tools/write-ideas.mjs` from `docs/assets/catalog.js`. Edit the catalog, not this file.',
  '',
];

for (const [key, aisle] of Object.entries(AISLES)) {
  lines.push(`## ${aisle.name}`, '', aisle.line, '');
  for (const status of ['ready', 'prototype', 'roost']) {
    for (const it of ITEMS.filter((x) => x.aisle === key && x.status === status)) {
      const refs = (it.refs || []).map((r) => `[${keys.indexOf(r) + 1}](${SOURCES[r].url})`).join(', ');
      const label = { ready: ' (ready to print)', prototype: ' (prototype, not ready)', roost: '' }[status];
      lines.push(
        `### ${it.name}${label}`,
        '',
        `**${it.hook}**`,
        '',
        ...(it.notice ? [`> **${status === 'prototype' ? 'Prototype' : 'Heads up'}.** ${it.notice}`, ''] : []),
        it.what,
        '',
        `*${it.whyLabel}.* ${it.why}${refs ? ` Sources: ${refs}.` : ''}`,
        '',
      );
    }
  }
}

lines.push('## Sources', '');
keys.forEach((k, i) => lines.push(`${i + 1}. ${SOURCES[k].cite} <${SOURCES[k].url}>`));
lines.push('');

await writeFile(path.join(ROOT, 'IDEAS.md'), lines.join('\n'));
console.log(`IDEAS.md: ${ITEMS.length} ideas, ${keys.length} sources`);
