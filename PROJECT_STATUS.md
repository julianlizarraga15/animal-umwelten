# Project status

Handoff updated: 2026-11-29.

## Project goal

Approximate what it might feel like to be a honeybee or a spider in the same
garden you first explore as a human. The [project goal](README.md#project-goal)
describes the intended first-person experience and the limits of a screen and
the available evidence.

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

## Validation

On 2026-11-29 (after the art and shader pass), `npm run typecheck`,
`npm run build`, and `npm run check:browser` passed on Windows. The build still
prints the existing chunk-size warning (about 625 kB, gzip about 162 kB). The
browser suite used Chromium's SwiftShader and covered walking, bee flight, Tab
human-lens blend, landing, spider plucking, fly capture at 40 s, rewind, garden
layers, reduced motion, focus loss, WebGL loss and recovery, a forced WebGL
init failure, and emulated touch. Desktop post mode was `bloom-dof`. Captures
are in `test-results/patio/`. Physical phones were not tested. SwiftShader
frame times are not a 60 fps hardware measurement.

## Next actions

1. Have a first-time visitor try human, bee, and spider on the same minute and
   say which cue guided them.
2. Bring the courtyard closer to `docs/art-direction/jardin-de-la-tarde.png`
   without giving up the spectral materials or the metric scale.
3. Check the same composition on a physical phone if mobile sign-off matters.

The embodied-minute plan is `docs/plans/20261129-first-person-umwelten.md`.
