# A courtyard someone stops to look at

## Question

Can the opening read, in one glance, as a late-afternoon courtyard: a lit
Rudbeckia and bee, a path, and a silk web, with the house behind foliage?

## This experiment

Keep the flower, the bee, the web, the door, the window, and both lessons.
Change the picture, not the interactions.

- Rake a warmer sun across a tighter shadow map and haze the far wall.
- Turn the floor into a darker court with a brick runner toward the door.
- Cover the bare upper plaster with a mantle of ivy that casts shadows.
- Frame the opening with large foreground leaves.
- Draw the web as lit silk tubes plus a faint catching sheet.
- Cluster taller violet spikes beside the flower so the left bed has a second color.

Wall coverage, camera height, and fog distance stay tentative until a real
browser frame is compared with `docs/art-direction/jardin-de-la-tarde.png`.
The picture stays an explanation, not a claim of animal vision.

## Acceptance

At the desktop opening, a person can name the place and both subjects without
reading the heading: flower with a bee, path, web. The upper wall is foliage
and light, not a flat peach field. The web reads as silk. Mobile still shows
the flower and the web. Foreground leaves stay out of the click targets.

## Validation

Look at the opening in the browser and adjust until the before/after is
obvious. Then run `npm run typecheck`, `npm run build`, and
`npm run check:browser`.

## Result on 2026-11-21

The opening is a planted courtyard. A raking sun, a brick runner, and an ivy
mantle replace the empty peach wall. The Rudbeckia and bee stay the first
subject; the silk spiral and spider are the second. The right plaster and the
door are still simpler than the reference. The picture remains an explanation.

`npm run typecheck`, `npm run build`, and `npm run check:browser` passed.
SwiftShader reports 1,728,924 triangles on the patio frame. Captures are in
`test-results/patio/`. Not committed or deployed.
