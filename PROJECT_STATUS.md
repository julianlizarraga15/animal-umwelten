# Project status

Handoff updated: 2026-11-29.

## Project goal

Approximate what it might feel like to be a honeybee or a spider in the same
garden you first explore as a human. The [project goal](README.md#project-goal)
describes the intended first-person experience and the limits of a screen and
the available evidence. The current bar is three sentences from a person with
headphones: they fought the air and the flower got huge, they found the fly
with their eyes closed, and they rewound to catch the same event in the other
body ([horizon](docs/plans/20261129-astonish.md)).

## Deployment

[Umwelt Explorer](https://julianlizarraga15.github.io/animal-umwelten/) is
public over HTTPS. GitHub Actions publishes the Vite build on pushes to
`main`. The [first deployment](https://github.com/julianlizarraga15/animal-umwelten/actions/runs/46114606955)
completed on 2026-11-28.

## Current application

The app is one deterministic 60-second courtyard at metric scale. A visitor
walks it at 1.65 m, flies it as a honeybee, or stands on the horizontal web as
a spider, and can rewind or switch bodies during that same minute. Bee vision
is a whole-garden spectral shader plus a polarization dome. The spider view
uses a mass-spring web, plucking, macro blur, and HRTF thread audio. Returning
to the human body can show "Capas del jardín". The Spanish drawer separates
documented evidence, screen/audio translation, and poetic license.

Code is split into `src/world/`, `src/umwelt/`, `src/controllers/`, and
`src/ui/`. `src/main.ts` only starts the session. Insects are named groups so a
glTF body could replace the procedural one later. A follow-up art and shader
pass replaced the cone grid and floating blades with tiled paving, running-bond
bricks, mullioned window framing, anchored basal rosettes, purple salvia, white
yarrow, climbing wall vines, a sharp violet/yellow UV bullseye in linear space,
and finer luminous silk threads with clear turquoise/amber signal coloring in
both spider view and "Capas del jardín".

The bee wing tone is quieter and fades out on landing. The science drawer
explains the false-color UV guide and the assigned material values behind the
garden palette.

## Validation

For the bee feedback pass, typecheck, the production build, and
`npm run check:browser` passed. The browser suite ran on Windows with
SwiftShader and refreshed the captures in `test-results/patio/`.
Chromium Web Audio rendered the original and revised audio graphs and
confirmed lower wing output in flight, louder wings under effort, no wing
output while landed, and a silent mix when muted. Headphone comfort remains
unverified.

On 2026-11-29, after the air-and-silk pass, `npm run typecheck`, `npm run build`,
and `npm run check:browser` passed on Windows. The build still prints the
chunk-size warning (about 629 kB, gzip about 163 kB). The browser suite used
Chromium's SwiftShader and covered walking, bee flight, Tab human-lens blend,
landing, spider plucking, fly capture at 40 s, rewind, garden layers, reduced
motion, focus loss, WebGL loss and recovery, a forced WebGL init failure, and
emulated touch. Desktop post mode was `bloom-dof`. Captures are in
`test-results/patio/`. A headless probe on the production build measured about
12 cm of bee travel in the 350 ms after thrust was released, and a spider node
change only after a held crawl had been underway for about half a second.
Physical phones were not tested. SwiftShader frame times are not a 60 fps
hardware measurement. Nobody has yet said the three sentences in the horizon.

## Next actions

1. Listen to flight, coasting, and landing with headphones to judge the
   revised wing tone in the garden mix. Continue the embodied-minute
   listening pass in `docs/plans/20261129-astonish.md`.
2. Write down the words actually used.
3. Phone sign-off stays after that sitting.

The embodied-minute plan is `docs/plans/20261129-first-person-umwelten.md`.
The experience horizon is `docs/plans/20261129-astonish.md`.
