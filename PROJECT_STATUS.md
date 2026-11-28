# Project status

Handoff updated: 2026-11-28.

## Deployment

[Umwelt Explorer](https://julianlizarraga15.github.io/animal-umwelten/) is
public over HTTPS. GitHub Actions publishes the Vite build on pushes to
`main`. The [first deployment](https://github.com/julianlizarraga15/animal-umwelten/actions/runs/46114606955)
completed on 2026-11-28.

## Current application

Umwelt Explorer opens in a planted afternoon courtyard. Leaves drift and the
bee's wings keep moving until the visitor asks for reduced motion. Choosing
the flower plays a short flight: the camera arcs in, the bee darts ahead, and
both settle close to the head. From there the visitor can look around. The
UV contrast remains an explicit control on the upper petals. The silk spiral,
spider, and glowing window stay the second subject. Specimen captions and
lesson controls stay hidden until arrival. Renderings remain explanatory and
do not claim literal animal subjective experience. The right-hand plaster and
the door are still simpler than `docs/art-direction/jardin-de-la-tarde.png`.

## Validation

On 2026-11-28, typecheck, the Pages build, and `npm run check:browser` on
Windows passed. The browser suite covered the flower flight, UV switching,
reverse-petal inspection, web sectors, touch, reduced motion, and WebGL
recovery. Captures and metadata are in `test-results/patio/`. The build
retains its existing chunk-size warning.

Chromium loaded the public URL at 1440×1000 and 390×844 with no request or
page errors. Both viewports completed the flower approach, switched to UV
contrast, and opened the web challenge. Physical phones remain untested.

## Next actions

1. Break up the remaining bare plaster on the right wall and give the door a
   thicker recess.
2. Try the opening with a first-time visitor and ask them to name the place
   and both lessons before interacting.
3. Check the same composition on a physical phone if mobile sign-off matters.

The patio plan is `docs/plans/20261123-bee-flight.md`. The hosting plan is
`docs/plans/20261128-public-hosting.md`.
