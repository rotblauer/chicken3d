# CatShack Chickens

3D prints for a backyard flock: coop gear that stays clear of feed and water, physics
demos that look like cheating, and models for hatching season.

**Gallery: <https://rotblauer.github.io/chicken3d/>**

![The CatShack Chickens gallery](docs/assets/social-card.jpg)

## What's here

Thirty-five ideas, sorted into three aisles. Nine are modelled, checked and ready to download.
One more is a prototype on the workbench. The rest are written up in the gallery and in
[IDEAS.md](IDEAS.md), waiting their turn.

| Ready to print | Aisle | What it does |
| --- | --- | --- |
| Tightrope Rooster | Physics lab | Balances on one toe: on his perch, a fingertip or a taut string. |
| Nickel Egg Scale | Physics lab | Weighs an egg against a stack of US nickels and points to its USDA size. |
| Egg Roll-Off | Physics lab | Three eggs of equal volume and different shape, each rolling its own curve. |
| Stand-Up Egg | Physics lab | Rights itself with pennies sealed low; cannot stand with them seated high. |
| Lift-Out Roost Brackets | Coop gear | Cradles for a 2×4 roost bar that lifts straight out for cleaning. |
| Mite Watch | Coop gear | Holds a standard corrugated card under the roost for counting red mites. |
| Pocket Egg Armor | Coop gear | A cat-eared capsule that carries one egg through the chores. |
| Coop Sign & Name Plate | Coop gear | A two-colour CatShack Chickens sign and a matching name plate. |
| Egg Candler Cup | Chicken school | Sits on a phone flashlight so you can see inside an egg. |

### On the workbench

A prototype is modelled and checked on screen, but it is not ready: something about it is still
open. Its card says what is wrong with it and asks what you would change.

| Prototype | What it does | What is still open |
| --- | --- | --- |
| Hen Swing | A perch on two ropes for an Omlet walk-in run, with cat-head caps, roof fish and a short film of it in use. | As drawn it hangs from the roof mesh alone, which Omlet limits to 3 kg, so it is for bantams only. A version that hangs from a roof pole is the open question. |

## House rules

Every design here is drawn to the same rules.

1. **Nothing touches feed or water.** Layer lines hold grime and hobby filament is not certified
   for food. Feeders and drinkers stay store-bought.
2. **Chunky, or out of reach.** Parts inside the coop are thick, with no thin tabs or loose
   bits. Anything fiddly mounts outside the run.
3. **Plastic is not predator-proofing.** Doors, locks and perimeter mesh stay steel.
4. **Pick the plastic for the place.** PETG inside the coop and for demo parts that get pulled
   about, ASA in full sun, PLA for indoor things that only sit there.
5. **Coins stay sealed.** Two demos use pennies or nickels as ballast, sealed inside the plastic
   as it prints: at least 2 mm of it all round, and no lid to open.
6. **Have someone check it.** These are hobby designs that have been modelled and simulated. They
   have not been lab tested, and nobody has printed them yet. Have a qualified adult look over
   anything that carries weight or goes to a child before it is used.

## Before the coop gear goes up

The coop gear went through the same kind of safety review on screen, and was changed after it.
Nobody has printed or load-tested it. Each card in the gallery lists its notes; these are the ones
that matter most:

- **The roost brackets are for hens only**, and say so on the part. The limit is 15 kg on each
  bracket, bar included: one pair for a bar up to 4 ft long and six hens. An adult's weight is
  several times what a bracket is estimated to carry, and it would break without warning. Where
  people might lean or climb on the roost, use steel joist hangers or a wooden ledger instead.
- **Solid wood behind the brackets.** Their screws need wood at least 1-1/2 in thick. On studs
  and thin sheathing, screw a 2×4 backer flat across two studs first.
- **No screw point may show.** The sign and name plate take 1/2 in screws. Check the far side of
  any wall, most of all inside a nest box, where eggs are collected by feel.
- **Red mites bite people.** Bag a used mite card at the roost, count it outdoors, and wash your
  hands.
- **Eggs from the nest carry germs.** Wash the Egg Armor by hand after each use. If an egg breaks
  in it, throw the egg away and sanitize the capsule or bin it.
- **Do not look into the lit candler cup.** Set the egg on it before the light goes on.

## Before a child uses the physics lab

The four demos went through a safety review on screen, and parts were made thicker, blunter and
steadier because of it. Nobody has printed or drop-tested them, and a review like that can miss
things. What is left is for an adult to act on:

- **Coins.** The pennies and nickels are sealed inside the plastic, but checking the egg scale
  takes eleven loose nickels. Loose coins are a swallowing hazard.
- **Hot printer.** The coins go in during a pause, while the nozzle and bed are still hot. Use
  tweezers.
- **Raw eggs.** They can carry salmonella. Wash hands after weighing, and wipe out the pan.
- **String.** A string stretched for the rooster to balance on is a strangling risk around small
  children. Take it down when the show is over.
- **Floor.** Pick the rolling eggs up afterwards. A solid egg underfoot is a slip hazard.
- **Stands.** The rooster's perch and the egg scale are tabletop stands and not toys to lean on.
  A sideways push of 1.3 to 1.7 N at the top, about the weight of an apple, tips either one over.
  The perch stands at a small child's eye level, so keep it back from the table's edge.
- **Small parts.** The stand-up egg's yolk weight is 39.5 mm across, so keep it screwed inside
  the egg, and keep the whole kit away from children under three. Putting the perch and the
  scale together takes short pins of filament and a drop of glue, which is a job for an adult.

Each card in the gallery lists the notes for that demo.

## Printing

Everything fits a 256 mm bed and was laid out for a Bambu Lab P2S with a 0.4 mm nozzle. Other
printers of that size should cope.

The print files are in `docs/models/`, one folder per kit (`coop-gear`, `physics-lab`,
`hen-swing`).

- `*.3mf` are build plates ready to slice, with walls, infill and colours already set.
- `*.stl` are the single parts, laid the way they print, if you would rather slice them yourself.
- `*.step` are the same parts as solids, for changing in any CAD program.
- `view/` holds display meshes for the gallery's 3D viewer. They are not for printing.

The gallery's print notes list the settings behind the 3MF files. Printing all nine takes about
1.65 kg of filament: roughly 1.1 kg of PETG and 560 g of PLA.

## Check the numbers yourself

The physics cards quote figures. Two small scripts recompute them from the files in this repo,
without the CAD program that drew the parts. They need Node 22 or newer and nothing else.

```bash
node tools/check-physics.mjs
```

works out where the rooster's weight hangs, what the egg scale's needle does for each USDA size,
how each egg rests and rolls, and whether the stand-up egg can stand. It also measures how much
plastic covers the sealed coins and how hard a push tips each stand over. For example:

```text
Tightrope Rooster
  centre of mass            28.5 mm below the toe, 0.04 mm behind it
Nickel Egg Scale
  plastic over the nickels  at least 2.20 mm, round 2 sealed pockets
Egg Roll-Off
  hen              62.7 x 48.4 mm, 76.6 cm3, 95.0 g solid, rests tilted 5.7 degrees, rolls a circle 243 mm in radius
  pointed (murre)  75.1 x 47.2 mm, 76.6 cm3, 95.0 g solid, rests tilted 14.8 degrees, rolls a circle 85 mm in radius
```

Print the eggs, roll them across the floor, and see how close the predictions land.

```bash
node tools/mesh-facts.mjs docs/models/coop-gear/*.stl
```

prints any part's size, volume, solid mass and centre of mass. Add `--egg` to treat a part as an
egg and predict its roll.

## Working on the gallery

The site is plain HTML, CSS and JavaScript in `docs/`, with no build step and no libraries.

```bash
python3 -m http.server 4173 --directory docs
```

serves it at <http://localhost:4173>.

```bash
node tools/render-thumbs.mjs
```

redraws the card pictures from the STL files. Everything the gallery shows comes from
`docs/assets/catalog.js`; add an entry there to add a card.

```bash
node tools/import-kit.mjs physics-lab path/to/export --dry
```

shows what a fresh CAD export of a kit would put in `docs/models/`: the print plates, each part
laid as printed, the STEP files and the display meshes. The kit is `physics-lab`, `coop-gear` or
`hen-swing`. Drop `--dry` to write them.

```bash
node tools/swing-video.mjs
```

redraws the hen swing's short film from its display meshes. That one needs two outside programs,
ffmpeg and ImageMagick; everything else here needs only Node.

To publish the site, turn on GitHub Pages for this repository: **Settings → Pages → Deploy from a
branch → `main`, folder `/docs`**.

## Where the designs came from

The parts were modelled in CAD with Claude, checked there for printability and strength, and
simulated where the physics is the point. The science on the cards was checked against the
published sources listed at the bottom of the gallery.

If you print one, open an issue and say how it went. A photo of a rooster on a tightrope is the
best bug report there is.

## License

Two licenses, split by what the file is.

- **Models, pictures and write-ups** are under
  [Creative Commons Attribution 4.0](LICENSE-CC-BY-4.0). That covers the print files in
  `docs/models/`, the gallery's pictures and text, and `IDEAS.md`. Share them and change them,
  commercially too, as long as you give credit: "CatShack Chickens,
  github.com/rotblauer/chicken3d, CC BY 4.0" does it.
- **Code** is under the [MIT License](LICENSE-MIT). That covers the gallery's HTML, CSS and
  JavaScript in `docs/` and the scripts in `tools/`.
