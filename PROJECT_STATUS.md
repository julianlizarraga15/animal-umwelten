# Project status

Handoff updated: 2026-11-30.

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
keeps the measured rudbeckia guide: a coarser contrast beacon at a distance,
and a violet/yellow UV bullseye near the head. Opening the guide with
airspeed is a screen choice. A radial streak follows airspeed. The sharp
plane follows the flower in front of the camera. The sky compass stays quiet
until the gaze goes up. The spider view uses a mass-spring web, plucking,
macro blur, and HRTF thread audio. Returning to the human body can show
"Capas del jardín". The Spanish drawer separates documented evidence,
screen/audio translation, and poetic license.

Code is split into `src/world/`, `src/umwelt/`, `src/controllers/`, and
`src/ui/`. `src/main.ts` only starts the session. Insects are named groups so a
glTF body could replace the procedural one later. A follow-up art and shader
pass replaced the cone grid and floating blades with tiled paving, running-bond
bricks, mullioned window framing, anchored basal rosettes, purple salvia, white
yarrow, climbing wall vines, a sharp violet/yellow UV bullseye in linear space,
and finer luminous silk threads with clear turquoise/amber signal coloring in
both spider view and "Capas del jardín".

The bee wing tone is quieter and fades out on landing. **Posarse** settles
onto an eye 77 mm out along the head's own up axis, looking at the disk.
The head is the primary rudbeckia within about 55° of the gaze, including
after the wind has carried the opening body away. If the straight line would
cross the disk, the route steps outside it and comes in along that up axis.
A press with no head in front does nothing. A press during the body change
is kept until the bee can use it. Takeoff thrust leaves along that axis,
including while reduced motion is on. The science drawer explains the
distance-dependent UV guide, the assigned salvia and yarrow patterns, the
optic-flow streak, and the sky compass. The pass is
`docs/plans/20261129-bee-signals.md`. The perch is
`docs/plans/20261130-bee-perch.md`.

## Validation

For the bee feedback pass, typecheck, the production build, and
`npm run check:browser` passed. The browser suite ran on Windows with
SwiftShader and refreshed the captures in `test-results/patio/`.
Chromium Web Audio rendered the original and revised audio graphs and
confirmed lower wing output in flight, louder wings under effort, no wing
output while landed, and a silent mix when muted. Headphone comfort remains
unverified.

On 2026-11-30, after the perch change, `npm run typecheck`, `npm run check:perch`,
`npm run build`, and `npm run check:browser` passed on Windows. The perch probe
checked both heads, the opening landing, the half-second settle, a refused
press while facing away, reduced-motion departure, and thrust staying outside
the florets. The browser suite still lands from the opening pose with reduced
motion on. The landed frame is `test-results/patio/bee-perch-desktop.png`:
the disk fills the view and the court is visible past the rays.

Later the same day the 0.45 m gate was removed. `npm run typecheck`,
`npm run check:perch`, `npm run build`, and `npm run check:browser` passed.
The probe now lands from across the court, after three seconds of drift, and
from behind the disk, and the sampled routes do not hit the head. In the
running garden a press during the body change landed on the hero eye, and a
press after three seconds of wind landed on the head in front. Headphone
comfort remains unverified. Nobody has yet said the three sentences in the
horizon.

## Next actions

1. Run the local headphone trial in
   [Find the fly by feel](docs/plans/20261130-spider-embodiment.md) with
   one person. Record both headings and what they used to choose.
2. If the visitor finds both sectors by comparing returns, test one step
   onto the supporting thread and one onto a neighbor in the garden.
3. Finish the bee listening pass in `docs/plans/20261129-astonish.md`.
   Judge one unreduced landing across the court and listen to the wing
   tone in flight and on landing.

## Spider redesign proposal

The standalone trial at `experiments/spider-headphone/index.html` tests whether
a person can turn and pluck to find the louder of four sectors. The
Chromium probe verified rendered sound contrast, both input methods,
recorded headings, and delayed disclosure of the answers. A human
headphone sitting is pending. The production app is unchanged.

The current garden's hub pluck indicates that the fly has landed but
plays its return at the visitor's position. The production build and
targeted spider browser check passed. The full Windows browser run
wrote its passing assertions, then exited with status 143. The capture
at `test-results/patio/spider-baseline.png` informed the visual diagnosis.

The embodied-minute plan is `docs/plans/20261129-first-person-umwelten.md`.
The experience horizon is `docs/plans/20261129-astonish.md`.
