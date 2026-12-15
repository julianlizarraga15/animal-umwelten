# Project status

Handoff updated: 2026-12-15.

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

## Local visual pass

The [living court](docs/plans/20261215-living-court.md) starts beside
a raised rudbeckia. The shader projects moving sun patches through the
garden. The focus pass now uses positive camera distance. Instanced
planting frames the border. Silk carries a visible pulse after a pluck.
All are design choices. The science drawer remains under **Notas de campo**.

## Flight memory

**Ver mi vuelo** follows the last three seconds of a landing. Short clips
play in slow motion. The garden clock continues. **Humano** returns to
the walking pose. The gold marker moves the visitor beside the landing
flower and seeks to the start of the flight. Ordinary scrubbing preserves
the viewer's position. The spider sees the same bee. Takeoff clears the
take. Reduced motion holds the minute and shows a still landing.

The local build includes these changes. GitHub Pages has not been updated.
Run `npm run build:offline` to regenerate `dist/Umwelt.html`.

## Validation

On 2026-12-15, typecheck, production build and the perch probe passed.
Chromium verified the shared turn across 59 seconds and the minute boundary.
The browser suite passed on a Linux copy with locked dependencies. Windows
produced the same bundle. A separate offline Chromium run checked audio,
touch, landing and replay. See `test-results/patio/comparar.html` for the four
before and after views. Vite warns about
bundle size. No physical phone or human recognition test ran.

## Next actions

1. Run the [recognition trial](BACKLOG.md#next-experiment) before extending
   replay to the whole minute. Check wing comfort in flight and on landing.
2. Run the [headphone trial](docs/plans/20261130-spider-embodiment.md)
   with one person. Record both headings and what they used to choose.
3. Check the new focus, mobile layout and flight responsiveness on a
   physical phone. Software WebGL does not establish frame pacing.

## Spider redesign proposal

The standalone trial at `experiments/spider-headphone/index.html` tests whether
a person can turn and pluck to find the louder of four sectors. The
Chromium probe verified rendered sound contrast, both input methods,
recorded headings, and delayed disclosure of the answers. A human
headphone sitting is pending. The garden's hub pluck still plays its return
at the visitor's position. Directional return audio remains experimental.
