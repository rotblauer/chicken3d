// Everything the gallery shows. Plain data: the page (app.js) and the thumbnailer
// (tools/render-thumbs.mjs) both read it.

export const REPO = 'https://github.com/rotblauer/chicken3d';

export const AISLES = {
  coop: {
    name: 'Coop gear',
    line: 'Hardware for the henhouse. Nothing here touches feed or water.',
  },
  lab: {
    name: 'Physics lab',
    line: 'Tabletop demos where a chicken does something that looks like cheating.',
  },
  school: {
    name: 'Chicken school',
    line: 'Models for hatching season, 4-H and kitchen-table biology.',
  },
};

// Filament colours used to draw the models.
const F = {
  barn: '#b6392b',
  yolk: '#f0ab1f',
  butter: '#f6c453',
  cream: '#efe6d0',
  charcoal: '#4c4f57',
  coal: '#35373e',
  teal: '#2f8f8a',
  sky: '#7fb7c9',
  tan: '#d9b98c',
  terracotta: '#c96a3b',
  paper: '#f6eedb',
  pine: '#1d4e52',
  eggshell: '#f4efe2',
  // Things in a view that are not printed.
  wood: '#c9a877',
  rope: '#d8ccb2',
  wire: '#4f7a5e',
  steel: '#a7adb5',
  card: '#c7a06e',
};

// status 'ready' = modelled, checked and downloadable. 'roost' = an idea waiting its turn.
// 'prototype' = modelled, with a problem still open: it sits on the workbench, never among the
// ready items, and says what is wrong with it in `notice`. It may also carry `video` (a short
// film beside the print files) and `ask` (questions for whoever would use it).
//
// A ready item carries a `model`:
//   kit      folder under docs/models/
//   views    what the 3D viewer can show. Each view lists STL files that share one set of axes,
//            with a colour apiece, and may set `look`: the opening [turn, tilt] in radians.
//            The first view is also the card picture.
//   parts    the printed parts: <file>.stl laid as printed, and <file>.step for CAD.
//   threeMf  ready-to-slice plates: <file>.3mf
// and may carry `care`: safety notes, shown as a list under the print notes.
export const ITEMS = [
  // ---------------------------------------------------------------- physics lab, ready
  {
    id: 'tightrope-rooster',
    aisle: 'lab',
    status: 'ready',
    name: 'Tightrope Rooster',
    hook: 'Balances on one toe: on his perch, a fingertip or a taut string.',
    what: 'A flat rooster with a show-bird tail that curls back, down and under him. Set his toe on his perch, a finger, a pencil held level or a string, and he rocks, settles and stays put.',
    why: 'His tail sweeps down and forward until his centre of mass hangs below his toe. Tip him and gravity swings that mass back under the support, the way a pendulum finds the bottom of its swing. With the mass above the toe he would fall over. With it below, falling over would mean going uphill.',
    whyLabel: 'The physics',
    model: {
      kit: 'physics-lab',
      views: [
        {
          label: 'On his perch',
          look: [-0.35, 0.22],
          parts: [
            { file: 'view/rooster-body', color: F.barn },
            { file: 'view/rooster-trim', color: F.yolk },
            { file: 'view/rooster-perch', color: F.cream },
            { file: 'view/rooster-base', color: F.cream },
          ],
        },
        {
          label: 'Rooster',
          look: [-0.2, 0.12],
          parts: [
            { file: 'view/rooster-body', color: F.barn },
            { file: 'view/rooster-trim', color: F.yolk },
          ],
        },
        { label: 'Rooster, as printed', look: [-0.3, 1.0], parts: [{ file: 'tightrope-rooster', color: F.barn }] },
        {
          label: 'Perch, as printed',
          look: [-0.4, 0.75],
          parts: [
            { file: 'rooster-perch', color: F.cream },
            { file: 'rooster-perch-base', color: F.cream },
          ],
        },
      ],
      parts: [
        { name: 'Rooster', file: 'tightrope-rooster', qty: 1 },
        { name: 'Perch post', file: 'rooster-perch', qty: 1 },
        { name: 'Perch base', file: 'rooster-perch-base', qty: 1 },
      ],
      threeMf: [
        { label: 'Rooster, two colours', file: 'tightrope-rooster' },
        { label: 'Perch post and base', file: 'rooster-perch' },
      ],
    },
    print: {
      chips: ['PETG', 'No supports', 'Print solid'],
      notes: 'Print him flat and solid, in PETG. His balance comes from his outline alone, and sparse infill would shift it; PETG is meant to let his tail bend where PLA would snap. He is 197 mm tall, so he lies well inside the bed. The perch is two parts on one plate: a post that prints lying on its back, and a round base 176 mm across that prints solid, because its weight is what keeps the perch upright. Push the post down into the shoe on the base, then press a 22 mm offcut of 1.75 mm filament into the hole in the side of the shoe to pin it. If the post rocks in the shoe, add a drop of glue.',
    },
    care: [
      'A string stretched for him to balance on is a strangling risk around small children. Take it down when the show is over.',
      'Putting the perch together, pin and glue included, is a job for an adult.',
      'The perch stands 150 mm tall, about eye level for a small child at a table. Keep it back from the table’s edge.',
      'A sideways push of about 1.7 N at the top, the weight of an apple, tips the perch over. With the rooster off it takes less.',
    ],
    proof: [
      ['Centre of mass', '28.5 mm below his toe'],
      ['Off to one side by', '0.04 mm, so he hangs within 0.1° of level'],
      ['Weight, printed solid', '60 g'],
      ['One rock back and forth', 'about 0.9 s'],
      ['Push at the top that tips the perch', '1.7 N with him on it, 1.3 N without'],
      ['A 30 N sideways push on the perch’s arm', 'estimated to hold, with a factor of 3.1'],
    ],
  },
  {
    id: 'nickel-egg-scale',
    aisle: 'lab',
    status: 'ready',
    name: 'Nickel Egg Scale',
    hook: 'Set an egg in the pan and the needle swings to its USDA size.',
    what: 'A pendulum balance: a beam rocking on a knife edge, with a hanging egg pan on one arm and ten US nickels sealed inside the other. No spring, no battery, nothing to wear out.',
    why: 'The egg turns the beam until the nickels, swinging outward, push back exactly as hard: two torques in balance. The pan hangs level with the pivot, which makes the needle move the same distance for every gram. A US nickel weighs 5.000 g, so most of the counterweight does not depend on your printer, and you can check the dial yourself: eleven nickels in the pan should read 55 g.',
    whyLabel: 'The physics',
    refs: ['usda', 'cdcpoultry'],
    model: {
      kit: 'physics-lab',
      views: [
        {
          label: 'Assembled',
          look: [-0.5, 0.3],
          parts: [
            { file: 'view/scale-base', color: F.teal },
            { file: 'view/scale-stand', color: F.teal },
            { file: 'view/scale-beam', color: F.cream },
            { file: 'view/scale-pan', color: F.yolk },
            { file: 'view/scale-dial', color: F.paper },
            { file: 'view/scale-marks', color: F.pine },
          ],
        },
        {
          label: 'Dial',
          look: [0, 0.06],
          parts: [
            { file: 'view/scale-dial', color: F.paper },
            { file: 'view/scale-marks', color: F.pine },
          ],
        },
        { label: 'Beam, as printed', look: [-0.3, 0.9], parts: [{ file: 'egg-scale-beam', color: F.cream }] },
        { label: 'Pan', look: [-0.6, 0.3], parts: [{ file: 'egg-scale-pan', color: F.yolk }] },
      ],
      parts: [
        { name: 'Base', file: 'egg-scale-base', qty: 1 },
        { name: 'Upright', file: 'egg-scale-stand', qty: 1 },
        { name: 'Beam', file: 'egg-scale-beam', qty: 1 },
        { name: 'Pan', file: 'egg-scale-pan', qty: 1 },
        { name: 'Dial', file: 'egg-scale-dial', qty: 1 },
      ],
      threeMf: [
        { label: 'Base and upright', file: 'egg-scale-stand' },
        { label: 'Beam', file: 'egg-scale-beam' },
        { label: 'Pan (shares a plate with the Stand-Up Egg’s yolk)', file: 'scale-pan-and-yolk' },
        { label: 'Dial, two colours', file: 'egg-scale-dial' },
      ],
    },
    print: {
      chips: ['PETG and PLA', 'No supports', '10 nickels'],
      notes: 'Print the beam and pan solid, in PETG: their weight sets the dial, and PETG is meant to bend where PLA would snap. Pause the beam 12.4 mm up, drop five nickels into each pocket and resume, so the coins end up sealed inside. The base and upright are PLA. Push the upright into the shoe on the base and pin it with two offcuts of 1.75 mm filament and a little glue. Set the scale on a level table, since one degree of tilt is about a gram, then slide the dial until eleven nickels in the pan read 55 g. The pan takes eggs up to about 49 mm across.',
    },
    care: [
      'Checking the dial takes loose nickels, and loose coins are a swallowing hazard. That check, and dropping the coins in at the printer, are jobs for an adult.',
      'The nozzle and bed stay hot while the print is paused. Drop the coins in with tweezers.',
      'Raw eggs can carry salmonella. Wash hands after weighing, and wipe out the pan.',
      'It is a balance and not a toy to lean on: a sideways push of about 1.4 N at the top, the weight of a baseball, tips it over.',
    ],
    proof: [
      ['Needle hangs straight down at', '46.9 g in the pan'],
      ['Needle travel', '1.67 mm for every gram'],
      ['Large, from 56.7 g', 'needle at +8.4°'],
      ['Jumbo, from 70.9 g', 'needle at +20.0°'],
      ['It can read', '32 to 79 g'],
      ['Filament 3% heavier or lighter', 'about 0.3 g out before zeroing'],
      ['Plastic over the sealed nickels', 'at least 2.2 mm'],
      ['A 5 N pull on the needle’s tip', 'estimated to hold, with a factor of 4'],
      ['Push at the top that tips it', '1.4 N empty, 1.6 N with a 60 g egg'],
    ],
  },
  {
    id: 'egg-roll-off',
    aisle: 'lab',
    status: 'ready',
    name: 'Egg Roll-Off',
    hook: 'Three eggs, one volume, three shapes. Let go and each rolls its own curve.',
    what: 'A nearly round egg like an owl’s, a hen’s egg and a pointed egg like a murre’s, with a ramp to launch them from. All three are drawn from the universal egg formula and scaled about 10% over life size.',
    why: 'An egg on its side rests on a ring that is wider than its pointed end, so it rolls like a cone, curving toward the point. The rounder the egg, the wider the curve; a ball goes straight. For more than a century that curve was said to keep seabird eggs on cliff ledges. When it was finally tested the curve hardly mattered; the pointed shape simply sits more stably on a slope.',
    whyLabel: 'The physics',
    refs: ['birkhead2018', 'narushin2021', 'stoddard2017'],
    model: {
      kit: 'physics-lab',
      views: [
        {
          label: 'Ready to roll',
          look: [-0.2, 0.62],
          parts: [
            { file: 'view/rolloff-ramp', color: F.terracotta },
            { file: 'view/rolloff-owl', color: F.eggshell },
            { file: 'view/rolloff-hen', color: F.tan },
            { file: 'view/rolloff-murre', color: F.sky },
          ],
        },
        { label: 'Owl', parts: [{ file: 'view/rolloff-owl', color: F.eggshell }] },
        { label: 'Hen', parts: [{ file: 'view/rolloff-hen', color: F.tan }] },
        { label: 'Murre', parts: [{ file: 'view/rolloff-murre', color: F.sky }] },
      ],
      parts: [
        { name: 'Ramp', file: 'rolloff-ramp', qty: 1 },
        { name: 'Owl egg, blunt half', file: 'egg-owl-blunt-half', qty: 1 },
        { name: 'Owl egg, pointed half', file: 'egg-owl-pointed-half', qty: 1 },
        { name: 'Hen egg, blunt half', file: 'egg-hen-blunt-half', qty: 1 },
        { name: 'Hen egg, pointed half', file: 'egg-hen-pointed-half', qty: 1 },
        { name: 'Murre egg, blunt half', file: 'egg-murre-blunt-half', qty: 1 },
        { name: 'Murre egg, pointed half', file: 'egg-murre-pointed-half', qty: 1 },
      ],
      threeMf: [
        { label: 'Ramp', file: 'rolloff-ramp' },
        { label: 'Owl egg, both halves', file: 'egg-owl' },
        { label: 'Hen egg, both halves', file: 'egg-hen' },
        { label: 'Murre egg, both halves', file: 'egg-murre' },
      ],
    },
    print: {
      chips: ['PLA', 'No supports', 'Print solid', 'Glue'],
      notes: 'Each egg prints as two domes, flat face down, so neither end needs supports. Print them solid: a part-hollow egg carries its weight in the wrong place and will not roll true. Join the halves with glue and two offcuts of 1.75 mm filament as pins. Then roll them on the floor, where they have half a metre of clear run.',
    },
    care: [
      'Pick the eggs up when the rolling is done. A solid egg underfoot is a slip hazard.',
      'Gluing is a job for an adult. Each seam sits where its egg is more than 47 mm across, so that a half which comes unglued is still a big piece. Even so, the eggs are not for children under three.',
    ],
    proof: [
      ['Each egg', '76.6 cm³, about 95 g printed solid'],
      ['Owl egg', 'rests level and rolls near enough straight'],
      ['Hen egg', 'rests tilted 5.7° and rolls a circle 243 mm in radius'],
      ['Murre egg', 'rests tilted 14.8° and rolls a circle 85 mm in radius'],
      ['Narrowest egg', '47.2 mm across'],
      ['Narrowest glued face', '47.2 mm across'],
    ],
  },
  {
    id: 'stand-up-egg',
    aisle: 'lab',
    status: 'ready',
    name: 'Stand-Up Egg',
    hook: 'Knock it flat and it stands back up. Move the pennies and it never will.',
    what: 'An egg that unscrews at its widest ring, with a yolk-coloured weight inside that has eight pennies sealed into it. Screw the yolk into the round end and the egg rights itself from any push. Screw it into the pointed end and the identical shell cannot stand.',
    why: 'With the weight low, the centre of mass sits below the centre of the rounded base, so every tilt lifts it and gravity pulls it back down. With the weight high, every tilt lowers it and gravity finishes the job. Same shell, same weight, opposite behaviour.',
    whyLabel: 'The physics',
    model: {
      kit: 'physics-lab',
      views: [
        {
          label: 'Opened',
          look: [-0.5, 0.2],
          parts: [
            { file: 'view/standup-open-bowl', color: F.eggshell },
            { file: 'view/standup-open-yolk', color: F.yolk },
            { file: 'view/standup-open-cap', color: F.eggshell },
          ],
        },
        { label: 'Closed', parts: [{ file: 'view/standup-shell', color: F.eggshell }] },
        { label: 'Yolk weight', parts: [{ file: 'view/standup-yolk', color: F.yolk }] },
        { label: 'Bowl', parts: [{ file: 'standup-egg-bowl', color: F.eggshell }] },
        { label: 'Cap', parts: [{ file: 'standup-egg-cap', color: F.eggshell }] },
      ],
      parts: [
        { name: 'Bowl, the round end', file: 'standup-egg-bowl', qty: 1 },
        { name: 'Cap, the pointed end', file: 'standup-egg-cap', qty: 1 },
        { name: 'Yolk weight', file: 'standup-egg-yolk', qty: 1 },
      ],
      threeMf: [
        { label: 'Bowl and cap', file: 'standup-egg-shell' },
        { label: 'Yolk (shares a plate with the egg scale’s pan)', file: 'scale-pan-and-yolk' },
      ],
    },
    print: {
      chips: ['PETG', 'No supports', '8 pennies'],
      notes: 'Print all three parts in PETG. The bowl and cap have walls 2.5 mm thick, so that a fall from a table is meant to dent the shell and not crack it. Print the yolk solid: pause it 15.0 mm up, drop in eight pennies and resume, and the coins are sealed inside with no lid to open. The threads are cut half a millimetre loose so they still turn on a printer that runs tight.',
    },
    care: [
      'Moving the yolk from one end to the other is a job for an adult. On its own the yolk is 39.5 mm across, small enough to be a choking risk for a child under three, so keep it screwed inside the egg.',
      'The nozzle and bed stay hot while the print is paused. Drop the pennies in with tweezers.',
    ],
    proof: [
      ['Centre of the round end', '24 mm above the table'],
      ['Yolk screwed in low', 'weight sits 20.7 mm up, 3.3 mm below that centre'],
      ['Yolk screwed in high', 'weight sits 29.8 mm up, 5.8 mm above it'],
      ['Size', '48 × 58 mm'],
      ['Thinnest wall of the shell', '2.45 mm'],
      ['Plastic over the sealed pennies', 'at least 2.2 mm'],
      ['One wobble, yolk low', 'about 0.9 s'],
    ],
  },

  // ---------------------------------------------------------------- coop gear, ready
  {
    id: 'roost-brackets',
    aisle: 'coop',
    status: 'ready',
    name: 'Lift-Out Roost Brackets',
    hook: 'The roost bar lifts straight out, so cleaning day takes one hand.',
    what: 'A pair of open-top sockets for the ends of a 2×4 laid flat. Screw one to each wall once; after that the bar drops in and lifts out.',
    why: 'Red mites spend the day in cracks near where hens sleep, and the ends of a fixed roost are the cracks you never get to see. A bar that lifts out can be scraped, checked and scrubbed in the open.',
    whyLabel: 'Why you want it',
    model: {
      kit: 'coop-gear',
      views: [
        {
          label: 'On the wall',
          parts: [
            { file: 'view/roost-brackets-brackets', color: F.barn },
            { file: 'view/roost-brackets-bar', color: F.wood },
            { file: 'view/roost-brackets-screws', color: F.steel },
          ],
        },
        { label: 'As printed', parts: [{ file: 'roost-bracket', color: F.barn }] },
      ],
      parts: [{ name: 'Roost bracket', file: 'roost-bracket', qty: 2 }],
      threeMf: [{ label: 'Both brackets on one plate', file: 'roost-brackets' }],
    },
    print: {
      chips: ['PETG', 'No supports', '162 g each'],
      notes: 'PETG, never PLA, which sags in a hot coop. Print it on its wall plate with 5 walls and 50% infill; the strength is in the walls. Each bracket takes four #8 pan-head or washer-head wood screws: two 3 in long through the cheek posts, with a washer under each head, and two 1-1/4 in long low on the plate. All four need solid wood at least 1-1/2 in thick behind them. Where the wall is studs and thin sheathing, screw a 2×4 backer flat across two studs first. Drive each screw until its head seats and no further.',
    },
    care: [
      'It is a perch for hens, and it says so on the part. It is not a step, a seat or a handhold. An adult’s weight is several times what a bracket is estimated to carry, and it would break without warning. Where people might lean or climb on the roost, use steel joist hangers or a wooden ledger instead.',
      'The limit is 15 kg on each bracket, bar included: one pair for a bar up to 4 ft long and six hens. For a longer roost, use two bars on two pairs.',
      'Lower the bar in; never drop it. Replace a bracket that shows a white line or a crack.',
      'All four screws reach about 27 mm past the bracket. Check the far side of the wall: no point may show.',
      'Where children can reach the roost, lock the bar with a #8 × 3/4 in screw through the hole in the cheek, and back it out on cleaning day.',
    ],
    proof: [
      ['Brief load in the stress test', '30 kg on one bracket, both long screws over-driven'],
      ['Estimated margin', '3.7, against a target of 3'],
      ['Sag at that load', 'about 0.6 mm'],
      ['1000 hours at 15 kg', 'estimated margin 3.3'],
      ['The same, with the screws left over-tight', 'estimated margin 1.6, under the target'],
      ['An adult stepping on it', 'estimated margin 1.2, which is why it is not a step'],
      ['Plastic round each screw seat', 'at least 4 mm'],
      ['Room round the bar', '1.25 mm each side'],
    ],
  },
  {
    id: 'mite-watch',
    aisle: 'coop',
    status: 'ready',
    name: 'Mite Watch',
    hook: 'A card under the roost tells you about mites before your hens do.',
    what: 'A flat cassette that holds one 100 × 70 mm piece of 3 mm corrugated cardboard against the underside of the roost bar.',
    why: 'Poultry red mites feed at night and hide in crevices by day, and the flutes of corrugated card are ideal crevices. Leave a card for two nights, bag it at the roost, then tap it out over white paper outdoors and count. That card size and timing come from a published trap, so this week’s number can be compared with last week’s.',
    whyLabel: 'Why you want it',
    refs: ['nordenfors2001', 'george2015'],
    model: {
      kit: 'coop-gear',
      views: [
        {
          label: 'Closed',
          look: [-0.55, 0.8],
          parts: [
            { file: 'view/mite-watch-sleeve', color: F.barn },
            { file: 'view/mite-watch-drawer', color: F.cream },
            { file: 'view/mite-watch-card', color: F.card },
          ],
        },
        {
          label: 'Drawer out',
          look: [-0.55, 0.8],
          parts: [
            { file: 'view/mite-watch-open-sleeve', color: F.barn },
            { file: 'view/mite-watch-open-drawer', color: F.cream },
            { file: 'view/mite-watch-open-card', color: F.card },
          ],
        },
      ],
      parts: [
        { name: 'Sleeve', file: 'mite-watch-sleeve', qty: 1 },
        { name: 'Drawer', file: 'mite-watch-drawer', qty: 1 },
      ],
      threeMf: [
        { label: 'Sleeve plate', file: 'mite-watch-sleeve' },
        { label: 'Drawer plate', file: 'mite-watch-drawer' },
      ],
    },
    print: {
      chips: ['PETG', 'No supports', '56 g'],
      notes: 'Both parts print flat. Screw the sleeve to the underside of the roost bar with two #8 × 1 in screws; the bar becomes its lid. The drawer pulls straight out past two click fingers. Cut the card 100 × 70 mm from 3 mm corrugated board. Nothing on either part is thinner than 2 mm, in keeping with the rule against thin tabs in the coop.',
    },
    care: [
      'Red mites bite people too. Slide the used card into a zip bag at the roost, count it outdoors or after a night in the freezer, and bin it in the sealed bag.',
      'Wash your hands after handling a used card.',
      'Use 1 in screws and no longer. They stop about 21 mm short of the top of a 2×4, where the hens’ feet are.',
    ],
    proof: [
      ['Card it holds', '100 × 70 × 3 mm'],
      ['Thinnest feature', '2.0 mm'],
      ['Room round the drawer', '0.4 mm each side, 1 mm over the card'],
      ['Pull to open', 'estimates disagree: 3 to 9 N by calculation, 53 N in simulation. A test print should settle it.'],
    ],
  },
  {
    id: 'egg-armor',
    aisle: 'coop',
    status: 'ready',
    name: 'Pocket Egg Armor',
    hook: 'One egg, one pocket, no yolk in your jeans.',
    what: 'A cat-eared capsule with a belt clip, for the egg you find after the basket has already gone back to the house.',
    why: 'Every keeper has pocketed an egg and then bent down. The capsule takes the squeeze instead of the shell.',
    whyLabel: 'Why you want it',
    refs: ['cdcpoultry', 'cdcbleach'],
    model: {
      kit: 'coop-gear',
      views: [
        {
          label: 'Closed',
          look: [0.2, 0.3],
          parts: [
            { file: 'view/egg-armor-base', color: F.yolk },
            { file: 'view/egg-armor-lid', color: F.butter },
          ],
        },
        { label: 'Base', parts: [{ file: 'egg-armor-base', color: F.yolk }] },
        { label: 'Lid', parts: [{ file: 'egg-armor-lid', color: F.butter }] },
      ],
      parts: [
        { name: 'Base with belt clip', file: 'egg-armor-base', qty: 1 },
        { name: 'Cat-eared lid', file: 'egg-armor-lid', qty: 1 },
      ],
      threeMf: [{ label: 'Base and lid on one plate', file: 'egg-armor' }],
    },
    print: {
      chips: ['PETG', 'No supports', '126 g'],
      notes: 'Base and lid print side by side, and solid: 4 walls and 100% infill, so that a broken egg has no hollow to seep into. The lid screws on in about one turn, and the cat face ends up square to the belt clip when it is tight. Four spring petals inside are meant to hold the egg clear of the wall.',
    },
    care: [
      'Eggs straight from the nest carry germs on the shell. Wash the capsule by hand in warm soapy water after each use, since a dishwasher can warp PETG, and wash your hands too.',
      'If an egg breaks in it, throw the egg away. Wash and rinse the capsule, sanitize it in 1 tablespoon of unscented household bleach to a gallon of water and let it air dry. A brush cannot reach behind the four petals, so if in doubt throw the capsule away as well.',
      'It is coop gear and not a toy, whatever the cat face suggests.',
    ],
    proof: [
      ['Eggs it is drawn for', 'about 41 to 48 mm across'],
      ['Lid thread', '5 mm pitch, about one turn'],
      ['Belt clip gap', '4.5 mm, 3 mm at the lip'],
      ['Printed solid', '4 walls and 100% infill, about 126 g'],
    ],
  },
  {
    id: 'coop-sign',
    aisle: 'coop',
    status: 'ready',
    name: 'Coop Sign & Name Plate',
    hook: 'Every shack needs a sign. Every hen needs her name on something.',
    what: 'A two-colour CatShack Chickens sign with the cat-eared shack mark, and a matching name plate for nest boxes and roost spots.',
    why: 'It is the first thing visitors see and the easiest two-colour print to get right: the lettering is its own part, so the AMS only swaps where it has to.',
    whyLabel: 'Why you want it',
    model: {
      kit: 'coop-gear',
      views: [
        {
          label: 'Coop sign',
          look: [-0.3, 1.0],
          parts: [
            { file: 'coop-sign-plate', color: F.charcoal },
            { file: 'coop-sign-lettering', color: F.cream },
          ],
        },
        {
          label: 'Name plate',
          look: [-0.3, 1.0],
          parts: [
            { file: 'name-plate', color: F.charcoal },
            { file: 'name-plate-lettering', color: F.cream },
          ],
        },
      ],
      parts: [
        { name: 'Sign plate', file: 'coop-sign-plate', qty: 1 },
        { name: 'Sign lettering', file: 'coop-sign-lettering', qty: 1 },
        { name: 'Name plate', file: 'name-plate', qty: 1 },
        { name: 'Name lettering', file: 'name-plate-lettering', qty: 1 },
      ],
      threeMf: [
        { label: 'Sign, two colours', file: 'coop-sign' },
        { label: 'Name plate, two colours', file: 'name-plate' },
      ],
    },
    print: {
      chips: ['PETG or ASA', 'Two colours', '89 g'],
      notes: 'Each 3MF is one object with the lettering already on the second filament. It prints face up, so the colour only changes in the last 1.2 mm. Print plate and letters as one piece rather than gluing letters on, so that there is no glued letter to come loose where hens peck. Fix both with #8 × 1/2 in screws. “Henrietta” is a stand-in: change the name in the STEP file.',
    },
    care: [
      'Use 1/2 in screws on any wall thinner than a 2×4. They reach about 8 mm past the sign and 9 mm past the name plate, so check the far side: no point may show where eggs are collected by feel.',
      'ASA gives off fumes as it prints. Keep the printer’s door shut and air the room.',
    ],
    proof: [
      ['Sign', '200 × 120 mm, letters 1.2 mm proud'],
      ['Name plate', '110 × 42 mm'],
      ['Fixings', 'four #8 × 1/2 in screws on the sign, two on the name plate'],
    ],
  },

  // ---------------------------------------------------------------- chicken school, ready
  {
    id: 'egg-candler',
    aisle: 'school',
    status: 'ready',
    name: 'Egg Candler Cup',
    hook: 'Turns a phone flashlight into a window through the shell.',
    what: 'A low bridge that a phone slides under, with a loose cup in the middle that settles onto the phone around its flashlight and seats an egg on top.',
    why: 'In a dark room the shell glows and the inside shows: the air cell at the blunt end, hairline cracks and, in an incubated fertile egg, a spreading web of veins by the end of the first week. Pencil the air cell’s outline on the shell each week and watch it grow as water leaves through the pores.',
    whyLabel: 'The lesson',
    refs: ['cdcpoultry'],
    model: {
      kit: 'coop-gear',
      views: [
        {
          label: 'Together',
          look: [-0.6, 0.6],
          parts: [
            { file: 'view/egg-candler-bridge', color: F.charcoal },
            { file: 'view/egg-candler-cup', color: F.coal },
          ],
        },
        { label: 'Bridge', look: [-0.6, 0.6], parts: [{ file: 'candler-bridge', color: F.charcoal }] },
        { label: 'Cup', parts: [{ file: 'candler-cup', color: F.coal }] },
      ],
      parts: [
        { name: 'Bridge', file: 'candler-bridge', qty: 1 },
        { name: 'Floating cup', file: 'candler-cup', qty: 1 },
      ],
      threeMf: [
        { label: 'Bridge plate', file: 'candler-bridge' },
        { label: 'Cup plate', file: 'candler-cup' },
      ],
    },
    print: {
      chips: ['Dark PETG', 'No supports', '77 g'],
      notes: 'Print the cup in a dark, opaque PETG: the phone’s light warms it, and PLA softens sooner. The bridge can be either. With the room light still on, lay the phone face down, stand the bridge over it, let the cup drop onto the glass and set the egg on the cup. Then switch the flashlight on and the room light off. The cup is meant to stop light spilling out sideways; a camera bump can still leave a small gap.',
    },
    care: [
      'Do not look down into the lit cup. Set the egg on it before the light goes on: a phone’s flashlight is bright enough to dazzle from that close.',
      'Switch the light off between eggs. It warms the cup and the egg, and a minute is plenty.',
      'Raw eggs can carry salmonella. Wash hands after handling them, and throw away an egg that cracks.',
    ],
    proof: [
      ['Space for the phone', '130 mm wide, 15 mm tall'],
      ['Cup travel', '8 mm, to sit on phones of different thickness'],
      ['Room round the cup', '0.5 mm'],
    ],
  },

  // ---------------------------------------------------------------- coop gear, on the roost
  {
    id: 'mesh-buttons',
    aisle: 'coop',
    status: 'roost',
    name: 'Mesh Buttons',
    hook: 'Wide washers keyed to half-inch hardware cloth.',
    what: 'A cross-shaped groove seats over a wire crossing, so the mesh cannot creep out from under the screw. Good for vents, windows and inside dividers.',
    why: 'On the predator-facing perimeter, keep steel fender washers. A raccoon is stronger than your infill.',
    whyLabel: 'Honest limit',
  },
  {
    id: 'nest-curtain-rail',
    aisle: 'coop',
    status: 'roost',
    name: 'Nest-Box Curtain Rail',
    hook: 'A snap-in rail and rings for cloth nest curtains.',
    what: 'Clips to the top of a nest-box opening and carries two small curtains on chunky rings.',
    why: 'Hens choose dim, enclosed places to lay. A curtain can coax pullets into the boxes and keeps fresh eggs out of sight of bored beaks.',
    whyLabel: 'Why you want it',
  },
  {
    id: 'sensor-shade',
    aisle: 'coop',
    status: 'roost',
    name: 'Sensor Shade',
    hook: 'A louvred hat for a temperature and humidity sensor.',
    what: 'A stack of sloped plates that keeps sun, dust and droppings off a small sensor while air moves freely past it.',
    why: 'Shade and airflow make a sensor report the air, not the sunbeam. In winter the number to watch is humidity: damp air in a cold coop is what frostbites combs.',
    whyLabel: 'Why you want it',
  },
  {
    id: 'egg-bacus',
    aisle: 'coop',
    status: 'roost',
    name: 'The Egg-bacus',
    hook: 'A tally rail by the coop door: slide one egg for every egg.',
    what: 'Two rails of captive egg-shaped beads and a dock for the pencil you date shells with. Mounts outside the run, out of beak range.',
    why: 'A year of tallies is a dataset. Plot it against day length and the curve explains itself.',
    whyLabel: 'Why you want it',
  },
  {
    id: 'scraper',
    aisle: 'coop',
    status: 'roost',
    name: 'Dropping-Board Scraper',
    hook: 'A wide, stiff scraper sized to your board, with a hole to hang it by.',
    what: 'A one-piece scraper printed flat, with the blade width as a parameter so one pass clears the whole board.',
    why: 'The chore you do every morning deserves a tool that fits it.',
    whyLabel: 'Why you want it',
  },
  {
    id: 'cam-hood',
    aisle: 'coop',
    status: 'roost',
    name: 'Coop-Cam Hood',
    hook: 'A dust hood for a small camera, with a roof too steep to roost on.',
    what: 'A mount and overhanging hood that sheds dust and keeps the lens out of the firing line.',
    why: 'Anything flat in a coop becomes a perch, and anything under a perch gets decorated.',
    whyLabel: 'Why you want it',
  },
  {
    id: 'door-flag',
    aisle: 'coop',
    status: 'roost',
    name: 'Door Flag',
    hook: 'A lever that raises a bright flag when the pop door is shut.',
    what: 'The closing door pushes one end of a lever and a flag swings up above the roofline. No batteries, no app.',
    why: 'You can answer “did I shut the chickens in?” from the kitchen window.',
    whyLabel: 'Why you want it',
  },
  // The swing began as an idea here ("Hen Swing Ends"). It is now a prototype on the workbench:
  // modelled and checked on screen, with a problem still open, so it is not listed as ready.
  {
    id: 'hen-swing',
    aisle: 'coop',
    status: 'prototype',
    name: 'Hen Swing',
    hook: 'A perch on two ropes, with two cats to hold it and two fish to hang it.',
    notice: 'As drawn it hangs from the roof mesh alone, and Omlet’s limit for that is 3 kg. The swing itself weighs about 0.9 kg, so it is for bantams only: about 2 kg of bird. One standard hen takes it past the limit.',
    what: 'A swing for an Omlet walk-in run. A wooden 2×2 hangs level on two ropes. A cat-head cap on each end hides the rope’s knot, and each rope goes up through the roof mesh to a fish that lies across two wires.',
    why: 'Hens with something to do peck each other less, and a swing is cheap entertainment for both species. The ropes are long, so it swings slowly: about two and a half seconds there and back, whoever is sitting on it.',
    whyLabel: 'Why you want it',
    refs: ['omlethanger', 'omletpole'],
    video: {
      file: 'hen-swing-film',
      title: 'See it swing',
      alt: 'A short film. A bantam hops onto the swing and rides it, then close views of the cat-head caps and the roof fish, then its six warnings and a question.',
      note: 'About a minute, no sound. The film is drawn from the model: nobody has built the swing yet.',
    },
    model: {
      kit: 'hen-swing',
      views: [
        {
          label: 'Hanging, ropes drawn short',
          look: [-0.5, 0.3],
          parts: [
            { file: 'view/swing-bar', color: F.wood },
            { file: 'view/swing-caps', color: F.barn },
            { file: 'view/swing-faces', color: F.cream },
            { file: 'view/short-ropes', color: F.rope },
            { file: 'view/short-fish', color: F.yolk },
            { file: 'view/short-knots', color: F.rope },
            { file: 'view/short-mesh', color: F.wire },
          ],
        },
        {
          label: 'Full height',
          look: [-0.5, 0.08],
          parts: [
            { file: 'view/swing-bar', color: F.wood },
            { file: 'view/swing-caps', color: F.barn },
            { file: 'view/swing-faces', color: F.cream },
            { file: 'view/swing-ropes', color: F.rope },
            { file: 'view/swing-fish', color: F.yolk },
            { file: 'view/swing-knots', color: F.rope },
            { file: 'view/swing-mesh', color: F.wire },
          ],
        },
        {
          label: 'Cap, as printed',
          look: [-0.4, 0.8],
          parts: [
            { file: 'view/print-cap-left-body', color: F.barn },
            { file: 'view/print-cap-left-face', color: F.cream },
          ],
        },
        { label: 'Fish, as printed', look: [-0.4, 0.75], parts: [{ file: 'roof-fish', color: F.yolk }] },
      ],
      parts: [
        { name: 'Cat-head cap, left (HENS)', file: 'cat-cap-left', qty: 1 },
        { name: 'Cat-head cap, right (ONLY)', file: 'cat-cap-right', qty: 1 },
        { name: 'Roof fish', file: 'roof-fish', qty: 2 },
      ],
      threeMf: [
        { label: 'Both caps, two colours', file: 'cat-caps' },
        { label: 'Both fish', file: 'roof-fish' },
      ],
    },
    print: {
      chips: ['ASA', 'No supports', '423 g'],
      notes: 'ASA for a run in the sun; PETG will do under a cover. Each cap prints lying on its back with the cat’s face up, in a second colour if the printer has one. The fish print solid, back down, and a brim helps their ends stay on the bed. You also need a 2×2 cut to 500 mm (19-11/16 in) and two lengths of 1/4 in solid-braid polyester rope, about 2 m (6 ft 7 in) each for a full-height run. Clamp the bar before you drill it, and use a cap only to mark where the rope holes go. Seal each cut rope end with tape and a drop of super glue, not a flame. Omlet is its maker’s trademark: this is not their design, and they have not approved it.',
    },
    care: [
      'Bantams only as drawn. Omlet’s hanger guide allows 3 kg hung from wire mesh alone and 15 kg from a roof pole, and this hangs from mesh. The swing and its birds together must stay under 3 kg.',
      'Hens only, and it says so on the caps. Nobody sits, pulls or hangs on it, and children are in the run only with an adult. The swing’s own parts are estimated to take far more than the roof is allowed to carry, so the roof would give first.',
      'Two long ropes are a strangling risk to a child, as on any swing. Keep them taut, with no loops and no loose tails.',
      'Hang it at least 3 ft clear of walls and mesh, and out of the path you walk: the bar sits at shin height.',
      'Before any bird uses it, hang a full 2-litre bottle of water from the middle of the bar for a minute and watch the roof, the fish and the knots. If anything creeps, cracks or sags, take the swing down.',
      'Start it low, about a foot off the ground. Each month look over the ropes, the knots and the fish, and replace rope that frays.',
    ],
    ask: {
      title: 'Have a say',
      lead: 'This prototype stops where the questions start. If you keep hens in an Omlet run, your answers decide what gets drawn next.',
      questions: [
        'Would you rather it hung from a roof pole? Omlet’s guide allows 15 kg from a pole, which would leave room for standard hens.',
        'One hen or two? The perch has 387 mm between the caps, which is room for one standard hen or two bantams.',
        'What does your run measure? Its height, the thickness of the roof wire, the size of one opening and the diameter of a roof pole would settle the fit.',
      ],
      button: 'Answer on GitHub',
      issueTitle: 'Hen swing: what I would change',
      issueBody: 'Pole version, yes or no:\nOne hen or two:\nRoof wire thickness, mm:\nOne roof opening, mm by mm:\nRoof pole diameter, mm:\nWhich Omlet run, and how tall:\nAnything else:\n',
      foot: 'No GitHub account? Tell whoever sent you this page.',
    },
    proof: [
      ['Weight of the swing', 'about 0.9 kg'],
      ['Room for birds under Omlet’s mesh limit', 'about 2 kg'],
      ['A 30 kg pull on one fish alone', 'estimated margin 8.8, against a target of 3. That is the fish, not the roof.'],
      ['One hen and the swing, held a season', 'estimated margin 20'],
      ['Rope points', '450 mm apart: 9 openings of 50 mm, or 6 of 75 mm'],
      ['Each fish needs an opening of at least', '44 × 52 mm'],
      ['One swing there and back', 'about 2.6 s on a full-height run'],
      ['Fit of the caps on a 2×2', 'sized by hand, not simulated'],
    ],
  },

  // ---------------------------------------------------------------- physics lab, on the roost
  {
    id: 'spin-egg',
    aisle: 'lab',
    status: 'roost',
    name: 'The Egg That Stands Up',
    hook: 'Spin an egg on its side fast enough and it rises onto its end.',
    what: 'Nothing new to design: it is the hen egg from the Egg Roll-Off, printed solid and spun hard on a smooth table.',
    why: 'The egg lifts its own centre of gravity, which looks like cheating. Sliding friction against the table does the lifting, and the mathematics was only settled in 2002. A raw egg cannot do it, because the liquid inside lags behind the shell.',
    whyLabel: 'The physics',
    refs: ['moffatt2002'],
  },
  {
    id: 'pecking-paddle',
    aisle: 'lab',
    status: 'roost',
    name: 'Pecking Hens Paddle',
    hook: 'Swing the weight in a circle and the hens peck in turn.',
    what: 'The old folk toy: a paddle, a ring of hinged hens and a weight hanging from strings underneath.',
    why: 'The weight is a conical pendulum, and each string pulls its hen once per lap. The tempo is set by the length of the strings, not by how heavy the weight is, so shorter strings make a hungrier flock.',
    whyLabel: 'The physics',
  },
  {
    id: 'ramp-walker',
    aisle: 'lab',
    status: 'roost',
    name: 'Downhill Hen',
    hook: 'No motor, no battery: she waddles down a ramp on gravity alone.',
    what: 'A two-legged hen with rocker feet and a loose hip. Set her on a gentle slope and she walks to the bottom.',
    why: 'Each sideways rock frees a leg to swing forward: passive dynamic walking. The same idea showed robot builders that walking can cost almost no energy.',
    whyLabel: 'The physics',
    refs: ['mcgeer1990'],
  },
  {
    id: 'wishbone-lab',
    aisle: 'lab',
    status: 'roost',
    name: 'Wishbone Lab',
    hook: 'Printable wishbones made to snap, and a way to predict who wins.',
    what: 'A sheet of small wishbones with variations: a notch here, a thicker arm there. Call the break before you pull.',
    why: 'Brittle plastic fails where stress piles up, and a notch piles it up on purpose. In a flying bird the wishbone works as a spring, bending and recoiling with every wingbeat. Safety glasses on: snapped plastic flies.',
    whyLabel: 'The physics',
    refs: ['jenkins1988'],
  },
  {
    id: 'thaumatrope',
    aisle: 'lab',
    status: 'roost',
    name: 'Hen-in-the-Nest Spinner',
    hook: 'A two-sided disc on strings. Twirl it and the hen lands on her nest.',
    what: 'A hen on one face, a nest on the other, printed in two colours. Twisting the strings flips the disc faster than your eye can follow.',
    why: 'Your eye blends pictures that alternate faster than about 60 times a second. In bright light a chicken’s eye keeps up to roughly 87, so a flicker you cannot see may still be visible to her.',
    whyLabel: 'The physics',
    refs: ['lisney2011'],
  },
  {
    id: 'weathervane',
    aisle: 'lab',
    status: 'roost',
    name: 'Cat-Rooster Weathervane',
    hook: 'A rooster with cat ears who always faces the weather.',
    what: 'A flat rooster on a pivot for the coop roof, printed in ASA so the sun does not eat it.',
    why: 'There is more rooster behind the pivot than in front, so the wind pushes the tail downwind until the beak points into it. A badminton shuttlecock flies nose-first for the same reason.',
    whyLabel: 'The physics',
  },
  {
    id: 'dome-vs-flat',
    aisle: 'lab',
    status: 'roost',
    name: 'Why Eggs Don’t Crush',
    hook: 'Print a thin dome and a flat disc from the same plastic, then pile on books.',
    what: 'Two test pieces with identical thickness and span, and a tray to catch the loser.',
    why: 'The dome carries load as squeeze along its skin; the flat disc has to bend, and bending is where thin things give up. It is why a hen can sit on a shell that a chick can still break out of.',
    whyLabel: 'The physics',
  },
  {
    id: 'steadi-hen',
    aisle: 'lab',
    status: 'roost',
    name: 'Steadi-Hen',
    hook: 'Move her body any way you like; her head stays where it was.',
    what: 'A hen whose head rides on a gimbal with a counterweight hidden in her neck.',
    why: 'The model does with a weight what a real hen does with reflexes: hold the eyes still so the world does not smear. Camera stabilisers borrow the same trick.',
    whyLabel: 'The physics',
  },
  {
    id: 'egg-lander',
    aisle: 'lab',
    status: 'roost',
    name: 'Egg Lander',
    hook: 'A printed crumple cage for the classic egg drop.',
    what: 'A cage with swappable legs in several stiffnesses. Drop it, check the egg, change one thing, drop it again.',
    why: 'The fall’s momentum has to go somewhere. Legs that buckle spread the stop over more time, and more time means less force on the shell. Do this one outside.',
    whyLabel: 'The physics',
  },

  // ---------------------------------------------------------------- chicken school, on the roost
  {
    id: 'egg-anatomy',
    aisle: 'school',
    status: 'roost',
    name: 'Inside the Egg',
    hook: 'A cutaway you can take apart: shell, air cell, white, cords and yolk.',
    what: 'A nested multi-colour half egg for the AMS, with each layer lifting out of the one below.',
    why: 'The yolk hangs centred on two twisted cords, the chalazae, and the chick starts as a pale spot on the yolk’s surface. Most people have eaten hundreds of eggs without noticing either.',
    whyLabel: 'The lesson',
  },
  {
    id: 'hatch-dial',
    aisle: 'school',
    status: 'roost',
    name: '21-Day Hatch Dial',
    hook: 'Turn the ring to the day you set the eggs; it shows what happens when.',
    what: 'A two-piece dial that sits on the incubator, with raised marks for candling days, lockdown and hatch.',
    why: 'Chicken eggs take about 21 days. Candle around days 7 and 14, stop turning at day 18, then leave the lid shut and wait for the first pip.',
    whyLabel: 'The lesson',
  },
  {
    id: 'comb-genetics',
    aisle: 'school',
    status: 'roost',
    name: 'Comb Genetics Board',
    hook: 'Four comb shapes, sixteen squares, one famous surprise.',
    what: 'A Punnett board with slots, and comb tokens in single, rose, pea and walnut.',
    why: 'Cross a rose comb with a pea comb and the chicks have walnut combs, a shape neither parent had. Bateson and Punnett’s chickens gave genetics its first case of two genes working together. The DNA changes behind it were found a century later.',
    whyLabel: 'The lesson',
    refs: ['imsland2012', 'wright2009'],
  },
  {
    id: 'egg-colour',
    aisle: 'school',
    status: 'roost',
    name: 'Blue All the Way Through',
    hook: 'Three shell cross-sections that explain every colour in the egg basket.',
    what: 'Chunky two-colour slices of shell: white with a brown coat, blue throughout, and blue with a brown coat.',
    why: 'Blue pigment is built into the whole shell, so a blue egg is blue on the inside too; the cause is a retrovirus that lodged beside one gene. Brown is painted on last and stays on the surface. Brown paint over a blue shell is how you get olive.',
    whyLabel: 'The lesson',
    refs: ['wang2013'],
  },
  {
    id: 'perching-foot',
    aisle: 'school',
    status: 'roost',
    name: 'The Perching Foot',
    hook: 'Pull the tendon and the toes curl; a ratchet holds them shut.',
    what: 'A string-and-hinge model of a bird’s foot, with the tendon’s tiny locking ridges scaled up until you can feel them click.',
    why: 'Textbooks said the lock lets a sleeping bird hang on with no effort. When that was tested on starlings it did not hold up: anaesthetised birds fell off, and sleeping birds mostly just balance. Build the model, then argue about it.',
    whyLabel: 'The lesson',
    refs: ['galton2012'],
  },
  {
    id: 'daylight-dial',
    aisle: 'school',
    status: 'roost',
    name: 'Daylight Dial',
    hook: 'A sundial for the coop wall, with a ring that tracks day length.',
    what: 'A gnomon set to your latitude over an hour plate, plus a movable marker for the length of today’s shadow at noon.',
    why: 'Hens lay by the light. Laying climbs as days stretch toward 14 to 16 hours and sags in midwinter. Mark the first and last eggs of the season on the dial and the pattern is hard to miss.',
    whyLabel: 'The lesson',
  },
  {
    id: 'feather-zipper',
    aisle: 'school',
    status: 'roost',
    name: 'Feather Zipper',
    hook: 'Giant barbs and hooks that unzip, then zip back together.',
    what: 'A hand-sized slice of feather vane, scaled up until the hooks are big enough to see working.',
    why: 'A feather’s vane is hundreds of branches hooked to their neighbours. Split it, and a preening beak zips it shut again. A ruffled feather is not a ruined one.',
    whyLabel: 'The lesson',
  },
  {
    id: 'dino-feet',
    aisle: 'school',
    status: 'roost',
    name: 'Chicken vs. T. rex',
    hook: 'The same three-toed foot, printed at two sizes.',
    what: 'A life-size chicken foot skeleton beside a tyrannosaur foot scaled to fill the bed.',
    why: 'Chickens are living theropod dinosaurs: three toes forward, a wishbone, hollow bones. Put the two feet side by side and the family resemblance does the teaching.',
    whyLabel: 'The lesson',
  },
  {
    id: 'pecking-order',
    aisle: 'school',
    status: 'roost',
    name: 'Pecking Order Board',
    hook: 'Name tiles on a ladder. Move them as your flock sorts itself out.',
    what: 'A slotted board and a set of name tiles, mounted where the kids can reach and the hens cannot.',
    why: 'The phrase comes from chickens. A century ago Thorleif Schjelderup-Ebbe mapped who pecks whom and founded the study of dominance hierarchies. Watch at treat time, record who gives way, and see whether your ladder holds.',
    whyLabel: 'The lesson',
  },
];

// Each one was checked against the publisher's record before it went on this page.
export const SOURCES = {
  usda: {
    cite: 'USDA Agricultural Marketing Service. United States Standards, Grades, and Weight Classes for Shell Eggs (AMS 56).',
    url: 'https://www.ams.usda.gov/sites/default/files/media/Shell_Egg_Standard%5B1%5D.pdf',
  },
  narushin2021: {
    cite: 'Narushin VG, Romanov MN, Griffin DK (2021). Egg and math: introducing a universal formula for egg shape. Annals of the New York Academy of Sciences 1505:169–177.',
    url: 'https://doi.org/10.1111/nyas.14680',
  },
  stoddard2017: {
    cite: 'Stoddard MC, Yong EH, Akkaynak D, Sheard C, Tobias JA, Mahadevan L (2017). Avian egg shape: form, function, and evolution. Science 356:1249–1254.',
    url: 'https://doi.org/10.1126/science.aaj1945',
  },
  birkhead2018: {
    cite: 'Birkhead TR, Thompson JE, Montgomerie R (2018). The pyriform egg of the Common Murre (Uria aalge) is more stable on sloping surfaces. The Auk 135:1020–1032.',
    url: 'https://doi.org/10.1642/AUK-18-38.1',
  },
  moffatt2002: {
    cite: 'Moffatt HK, Shimomura Y (2002). Spinning eggs: a paradox resolved. Nature 416:385–386.',
    url: 'https://doi.org/10.1038/416385a',
  },
  nordenfors2001: {
    cite: 'Nordenfors H, Chirico J (2001). Evaluation of a sampling trap for Dermanyssus gallinae. Journal of Economic Entomology 94:1617–1621.',
    url: 'https://doi.org/10.1603/0022-0493-94.6.1617',
  },
  lisney2011: {
    cite: 'Lisney TJ, Rubene D, Rózsa J, Løvlie H, Håstad O, Ödeen A (2011). Behavioural assessment of flicker fusion frequency in chicken Gallus gallus domesticus. Vision Research 51:1324–1332.',
    url: 'https://doi.org/10.1016/j.visres.2011.04.009',
  },
  jenkins1988: {
    cite: 'Jenkins FA, Dial KP, Goslow GE (1988). A cineradiographic analysis of bird flight: the wishbone in starlings is a spring. Science 241:1495–1498.',
    url: 'https://doi.org/10.1126/science.241.4872.1495',
  },
  galton2012: {
    cite: 'Galton PM, Shepherd JD (2012). Experimental analysis of perching in the European starling, and the automatic perching mechanism of birds. Journal of Experimental Zoology A 317:205–215.',
    url: 'https://doi.org/10.1002/jez.1714',
  },
  wang2013: {
    cite: 'Wang Z, Qu L, Yao J, et al. (2013). An EAV-HP insertion in 5′ flanking region of SLCO1B3 causes blue eggshell in the chicken. PLoS Genetics 9:e1003183.',
    url: 'https://doi.org/10.1371/journal.pgen.1003183',
  },
  wright2009: {
    cite: 'Wright D, Boije H, Meadows JRS, et al. (2009). Copy number variation in intron 1 of SOX5 causes the Pea-comb phenotype in chickens. PLoS Genetics 5:e1000512.',
    url: 'https://doi.org/10.1371/journal.pgen.1000512',
  },
  imsland2012: {
    cite: 'Imsland F, Feng C, Boije H, et al. (2012). The Rose-comb mutation in chickens constitutes a structural rearrangement causing both altered comb morphology and defective sperm motility. PLoS Genetics 8:e1002775.',
    url: 'https://doi.org/10.1371/journal.pgen.1002775',
  },
  mcgeer1990: {
    cite: 'McGeer T (1990). Passive dynamic walking. International Journal of Robotics Research 9(2):62–82.',
    url: 'https://doi.org/10.1177/027836499000900206',
  },
  george2015: {
    cite: 'George DR, Finn RD, Graham KM, Mul MF, Maurer V, Moro CV, Sparagano OAE (2015). Should the poultry red mite Dermanyssus gallinae be of wider concern for veterinary and medical science? Parasites & Vectors 8:178.',
    url: 'https://doi.org/10.1186/s13071-015-0768-7',
  },
  cdcpoultry: {
    cite: 'Centers for Disease Control and Prevention (2025). Backyard Poultry. Healthy Pets, Healthy People.',
    url: 'https://www.cdc.gov/healthy-pets/about/backyard-poultry.html',
  },
  cdcbleach: {
    cite: 'Centers for Disease Control and Prevention (2024). How to Safely Clean and Sanitize with Bleach.',
    url: 'https://www.cdc.gov/natural-disasters/safety/how-to-safely-clean-and-sanitize-with-bleach.html',
  },
  omlethanger: {
    cite: 'Omlet Ltd. Adjustable Hanger for Feeders and Waterers: assembly guide. Its DOs and DON’Ts give the limits for hanging from mesh and from poles.',
    url: 'https://www.omlet.co.uk/files/public/manual/2026/02/adjustable-hanger-for-feeders-and-waterers-instruction-manual-designed-by-omlet.pdf',
  },
  omletpole: {
    cite: 'Omlet Ltd (2025). Walk In Run Support Pole: assembly guide.',
    url: 'https://www.omlet.co.uk/files/public/manual/2026/02/support-pole-for-walk-in-run-instruction-manual-designed-by-omlet-usa.pdf',
  },
};
