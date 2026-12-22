// Line pictograms for ideas that are not modelled yet, plus the shared glyphs (egg, hen, shack)
// they are built from. Every pictogram is drawn on a 120 x 90 board.

/** An egg, blunt end down. `r` is half its width. */
export const egg = (cx, cy, r, rot = 0, cls = 'f-paper') =>
  `<path class="${cls}" transform="translate(${cx} ${cy}) rotate(${rot}) scale(${r})" d="M0-1.42C.74-1.42 1-.42 1 .24 1 .88.56 1.3 0 1.3-.56 1.3-1 .88-1 .24-1-.42-.74-1.42 0-1.42Z"/>`;

/** A side-on hen facing right, about 50 wide and 42 tall at scale 1, centred on her body. */
export const hen = (x, y, s = 1, flip = false, rot = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${s})">` +
  `<path class="f-barn" d="M-12-6-26-19-21-1Z"/>` +
  `<path class="f-paper" d="M-17 1C-17-8-9-12 0-11 4-11 6-14 7-17 8-23 19-24 20-16 20-13 19-10 17-8 18-5 18-2 17 2 15 9 8 13 0 13-10 13-17 9-17 1Z"/>` +
  `<path class="f-barn" d="M8.5-20c0-4.5 4.5-4.5 5-1.2.6-3.6 5.4-3 5 1.6"/>` +
  `<path class="f-yolk" d="M19.6-16.6 26-14.4 19.4-12.4Z"/>` +
  `<path class="f-barn" d="M16.5-9.5c2.4 0 2.6 5.4 0 5.4-2.2 0-2.2-5.4 0-5.4Z"/>` +
  `<circle class="dot" cx="14.6" cy="-16" r="1.4"/>` +
  `<path d="M-9-1q8 9 16-1"/>` +
  `<path d="M-3 13v8m7-8v8M-7 21h7m1 0h7"/>` +
  `</g>`;

/** The CatShack mark: a shack with cat ears, window eyes, whiskers and an egg for a door. */
export const shack = (x = 0, y = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})">` +
  `<path class="f-barn" d="M13 27 16 6 30 15ZM51 27 48 6 34 15Z"/>` +
  `<path class="f-barn" d="M6 31 32 12 58 31V54a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z"/>` +
  `<rect class="f-paper" x="16" y="30" width="10" height="10" rx="3"/>` +
  `<rect class="f-paper" x="38" y="30" width="10" height="10" rx="3"/>` +
  `<path class="f-yolk" d="M32 41c4.4 0 6.6 6.2 6.6 10.2S35.9 58 32 58s-6.6-2.8-6.6-6.8S27.6 41 32 41Z"/>` +
  `<path class="whisker" d="M22 47 12 45M22 51l-10 2M42 47l10-2M42 51l10 2"/>` +
  `</g>`;

const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const sun = (cx, cy, r) =>
  `<circle class="f-yolk" cx="${cx}" cy="${cy}" r="${r}"/>` +
  `<path class="thin" d="${seq(8, (i) => {
    const a = (i * Math.PI) / 4;
    const p = (k) => `${(cx + Math.cos(a) * k).toFixed(1)} ${(cy + Math.sin(a) * k).toFixed(1)}`;
    return `M${p(r + 3)}L${p(r + 7)}`;
  })}"/>`;

const feather = () => {
  // Barbs leave a curved shaft on both sides. A stretch in the middle is left unzipped.
  const at = (t) => [24 + 74 * t, 80 - 70 * t - 16 * Math.sin(Math.PI * t)];
  let d = '';
  for (let i = 1; i < 20; i++) {
    const t = i / 20;
    const [x, y] = at(t);
    const [x2, y2] = at(t + 0.01);
    const len = 20 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 4;
    const dir = Math.atan2(y2 - y, x2 - x);
    const open = t > 0.42 && t < 0.62;
    for (const side of [-1, 1]) {
      const splay = open && side === 1 ? (i % 2 ? 1.25 : 0.5) : 0.95;
      const a = dir + side * splay;
      d += `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + Math.cos(a) * len).toFixed(1)} ${(y + Math.sin(a) * len).toFixed(1)}`;
    }
  }
  return `<path class="thin" d="${d}"/><path class="heavy" d="M22 82Q52 46 98 10"/>`;
};

// A bird track: three toes and a heel, filled in.
const foot = (x, y, s) =>
  `<g class="dot" transform="translate(${x} ${y}) scale(${s})">` +
  [-34, 0, 34].map((a) => `<path transform="rotate(${a})" d="M0 0C-3.8-8-3.2-21 0-28 3.2-21 3.8-8 0 0Z"/>`).join('') +
  `<path d="M0 0C-2 3-1.5 7 0 9 1.5 7 2 3 0 0Z"/><circle r="3.2"/></g>`;

export const ICONS = {
  'mesh-buttons':
    `<path class="thin" d="M8 5h104M8 25h104M8 45h104M8 65h104M8 85h104M20 2v86M40 2v86M60 2v86M80 2v86M100 2v86"/>` +
    `<circle class="f-yolk" cx="60" cy="45" r="22"/><path class="thin" d="M60 25v40M40 45h40"/>` +
    `<circle class="f-paper" cx="60" cy="45" r="6.5"/><circle class="dot" cx="60" cy="45" r="2"/>`,

  'nest-curtain-rail':
    `<rect class="f-paper" x="20" y="20" width="80" height="62" rx="4"/>` +
    `<path class="thin" d="M38 78q22-9 44 0"/>${egg(60, 68, 8, 0, 'f-paper')}` +
    `<path class="f-barn" d="M22 22h30c-2 20-12 34-30 44Z"/><path class="f-barn" d="M98 22H68c2 20 12 34 30 44Z"/>` +
    `<path class="heavy" d="M12 20h96"/>${seq(4, (i) => `<circle class="f-paper" cx="${[28, 42, 78, 92][i]}" cy="20" r="3"/>`)}`,

  'sensor-shade':
    `<path d="M60 70v14M48 84h24"/>` +
    seq(4, (i) => `<path class="f-paper" d="M40 ${24 + i * 12}h40l10 9H30Z"/>`) +
    `<path class="f-barn" d="M40 24q20-16 40 0Z"/>${sun(100, 17, 6)}`,

  'egg-bacus':
    `<path class="heavy" d="M12 14v66M108 14v66"/><path d="M12 36h96M12 64h96"/>` +
    egg(28, 36, 7.5, 0, 'f-yolk') + egg(45, 36, 7.5, 0, 'f-yolk') + egg(62, 36, 7.5, 0, 'f-yolk') + egg(94, 36, 7.5) +
    egg(28, 64, 7.5, 0, 'f-yolk') + egg(77, 64, 7.5) + egg(94, 64, 7.5),

  scraper:
    `<path class="f-paper" d="M51 44h18l28 26v9H23v-9Z"/><rect class="f-barn" x="49" y="6" width="22" height="42" rx="10"/>` +
    `<circle class="f-paper" cx="60" cy="17" r="4"/><path class="thin dash" d="M18 85h84"/>`,

  'cam-hood':
    `<path d="M60 68v14M46 82h28"/><rect class="f-paper" x="40" y="40" width="40" height="30" rx="6"/>` +
    `<circle class="f-shell" cx="60" cy="55" r="9"/><circle class="dot" cx="60" cy="55" r="3.5"/>` +
    `<path class="f-barn" d="M22 42 60 10l38 32Z"/><path class="thin" d="M88 14l14 12m0 0-1.5-7m1.5 7-7-1"/>`,

  'door-flag':
    `<path class="thin" d="M6 82h108"/><rect class="f-paper" x="12" y="26" width="58" height="56" rx="3"/>` +
    `<path class="f-barn" d="M28 82V56a13 13 0 0 1 26 0v26Z"/><path class="thin" d="M41 46v36"/>` +
    `<path class="heavy" d="M70 62 100 18"/><circle class="dot" cx="70" cy="62" r="3"/><path class="f-yolk" d="M100 18 80 17l11 16Z"/>`,

  'swing-ends':
    `<path class="heavy" d="M16 8h88"/><path class="thin" d="M34 8v54M86 8v54"/>${hen(60, 40, 0.8)}` +
    `<path class="heavy" d="M30 62h60"/><rect class="f-barn" x="22" y="55" width="13" height="14" rx="3.5"/>` +
    `<rect class="f-barn" x="85" y="55" width="13" height="14" rx="3.5"/>`,

  'spin-egg':
    `<path class="thin" d="M12 80h96"/>${egg(60, 45, 21)}` +
    `<path d="M20 55a40 14 0 0 0 80 0"/><path d="M100 54l-6.5 6.5M100 54l4.5 8"/>` +
    `<path class="thin" d="M29 30l-7-5M91 30l7-5M60 6v7"/>`,

  'pecking-paddle':
    `<path class="heavy" d="M92 40h20"/><rect class="f-paper" x="10" y="35" width="84" height="10" rx="5"/>` +
    hen(26, 21, 0.5) + hen(52, 21, 0.5) + hen(78, 21, 0.5, true) +
    `<path class="thin" d="M26 45 52 74M52 45v29M78 45 52 74"/><circle class="f-yolk" cx="52" cy="78" r="7.5"/>` +
    `<path class="thin dash" d="M26 82q26 12 52 0"/>`,

  'ramp-walker':
    `<path class="f-paper" d="M8 82h104V40Z"/>${hen(62, 41, 0.85, true, -22)}` +
    `<path class="thin" d="M92 18l9-3M95 28l10-1M20 70l-8 4"/>`,

  'wishbone-lab':
    `<path class="heavy" d="M60 12v16M60 28C38 34 27 54 24 80M60 28c12 3 20 10 26 20M91 58c3 7 4 14 5 22"/>` +
    `<circle class="f-yolk" cx="60" cy="11" r="5.5"/><path class="thin" d="M92 44l8-6M96 52l10-1M84 40l3-9"/>`,

  thaumatrope:
    `<path class="thin" d="M30 45H4M90 45h26M8 41l5 8M16 41l5 8M99 41l5 8M107 41l5 8"/>` +
    `<circle class="f-paper" cx="60" cy="45" r="31"/><path class="f-yolk" d="M40 54h40q-4 13-20 13T40 54Z"/>${hen(59, 40, 0.62)}`,

  weathervane:
    `<path class="heavy" d="M60 86V40"/><path d="M24 50h72"/><path class="f-yolk" d="M22 50l13-7v14Z"/>` +
    `<path class="f-yolk" d="M98 50 88 41h10l9 9-9 9H88Z"/>${hen(60, 21, 0.72, true)}` +
    `<path class="f-barn" d="M47 2l1 7 5-3ZM41 6l3 6 3-5Z"/><path class="thin" d="M4 16h14M2 26h10M6 66h12"/>`,

  'dome-vs-flat':
    `<path class="thin" d="M6 76h108"/><path class="f-shell" d="M10 76a24 24 0 0 1 48 0Z"/>` +
    `<rect class="f-paper" x="18" y="43" width="32" height="9" rx="2"/><rect class="f-barn" x="21" y="33" width="26" height="9" rx="2"/>` +
    `<path d="M68 76V58M112 76V58"/><path class="heavy" d="M66 58q24 20 48 0"/>` +
    `<rect class="f-paper" x="74" y="57" width="32" height="9" rx="2"/><rect class="f-barn" x="77" y="47" width="26" height="9" rx="2"/>`,

  'steadi-hen':
    `<path class="thin dash" d="M6 30h108"/>${hen(56, 49, 1, false, 9)}` +
    `<path d="M16 46v26m0-26-5 6m5-6 5 6m-5 20-5-6m5 6 5-6"/><path d="M104 46v26m0-26-5 6m5-6 5 6m-5 20-5-6m5 6 5-6"/>`,

  'egg-lander':
    `<path class="thin" d="M40 6v9M60 2v11M80 6v9"/><circle class="thin" cx="60" cy="42" r="24"/>${egg(60, 42, 13)}` +
    `<path d="M44 60 30 82M76 60 90 82M60 66v16"/><path class="heavy" d="M23 82h14M83 82h14M53 82h14"/>`,

  'egg-anatomy':
    egg(60, 45, 30, 90, 'f-paper') +
    `<path class="f-shell" d="M27 28Q21 45 27 62q8-17 0-34Z"/><circle class="f-yolk" cx="62" cy="45" r="14"/>` +
    `<path class="thin" d="M76 45q3-4 6 0t6 0 6 0M48 45q-3-4-6 0t-6 0"/><circle class="dot" cx="62" cy="37" r="2.2"/>`,

  'hatch-dial':
    `<circle class="f-paper" cx="60" cy="47" r="35"/><path class="thin" d="${seq(21, (i) => {
      const a = (-90 + (i * 360) / 21) * (Math.PI / 180);
      const p = (k) => `${(60 + Math.cos(a) * k).toFixed(1)} ${(47 + Math.sin(a) * k).toFixed(1)}`;
      return `M${p(28)}L${p(34)}`;
    })}"/>` +
    `<circle class="thin" cx="60" cy="47" r="23"/>${egg(60, 48, 9.5, 0, 'f-yolk')}` +
    `<path class="thin" d="M51.5 46l4 3 4.5-4 4.5 4 4-3"/><path class="f-barn" d="M60 14l6-11H54Z"/>`,

  'comb-genetics':
    `<rect class="f-paper" x="12" y="8" width="96" height="76" rx="5"/><path class="thin" d="M60 8v76M12 46h96"/>` +
    `<path class="f-barn" d="M22 38l3-15 6 9 4-14 5 11 5-9 4 18Z"/>` +
    `<path class="f-barn" d="M70 38q3-10 7 0 4-15 9 0 4-10 8 0Z"/>` +
    `<path class="f-barn" d="M22 76q-1-10 8-10h12l9-6-3 16Z"/>` +
    `<path class="f-barn" d="M73 76c-6-3-4-11 2-11 1-7 11-7 12 0 7-1 9 8 3 11Z"/>`,

  'egg-colour':
    egg(28, 46, 15, 0, 'f-paper') + egg(60, 46, 15, 0, 'f-tan') + egg(92, 46, 15, 0, 'f-shell') +
    `<path class="thin dash" d="M12 78h96"/>`,

  'perching-foot':
    `<circle class="f-paper" cx="60" cy="60" r="15"/><circle class="thin" cx="60" cy="60" r="7"/>` +
    `<path class="heavy" d="M60 4v32M60 38c15 0 23 11 23 23 0 8-4 14-9 17M60 38c-15 0-23 11-23 23 0 6 2 11 6 14"/>` +
    `<path class="f-yolk" d="M76 75l-9 8 4-12ZM41 73l8 9-3-12Z"/>` +
    `<path class="thin dash" d="M69 6v24"/>`,

  'daylight-dial':
    `<path class="f-paper" d="M14 72a46 46 0 0 1 92 0Z"/><path class="thin" d="${seq(7, (i) => {
      const a = (-(30 + i * 20) * Math.PI) / 180;
      const p = (k) => `${(60 + Math.cos(a) * k).toFixed(1)} ${(72 + Math.sin(a) * k).toFixed(1)}`;
      return `M${p(33)}L${p(42)}`;
    })}"/>` +
    `<path class="f-barn" d="M60 72V36l20 36Z"/><path class="heavy" d="M8 72h104"/>${sun(100, 16, 6)}`,

  'feather-zipper': feather(),

  'dino-feet': foot(26, 66, 0.72) + foot(78, 72, 2.2) + `<path class="thin dash" d="M8 86h104"/>`,

  'pecking-order':
    `<path class="f-paper" d="M8 84V64h34V46h34V28h36v56Z"/>` +
    hen(25, 53, 0.5) + hen(59, 35, 0.5) + hen(93, 17, 0.5) +
    `<path class="f-yolk" d="M94.5 2l2.5 4 3-4 3 4 2.5-4v8h-11Z"/>`,
};

/** A full pictogram as an SVG string. */
export const pictogram = (id, label = '') =>
  `<svg class="pic" viewBox="0 0 120 90" role="img" aria-label="${label}">${ICONS[id] || egg(60, 45, 24)}</svg>`;

/** The mark on its own, for the header and favicon-sized spots. */
export const mark = (cls = 'mark') =>
  `<svg class="pic ${cls}" viewBox="0 0 64 64" aria-hidden="true">${shack()}</svg>`;
