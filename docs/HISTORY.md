# History

## 2026-12-15 The landing returns to the garden

Human and spider views now show the recorded approach on the garden clock.
The opening frames the rudbeckia beside a planted border. A depth conversion
fix restores focus on the flower. A visible pulse follows a pluck on the web.

## 2026-12-14 Land and watch your flight

The local bee replay follows a visitor's final turn and landing. The browser
probe checks that the actor passes through the recorded turn and repeats
the same touchdown. Visitor recognition remains untested.

## 2026-11-30: Posarse works after the wind moves you

The first perch gate only accepted a head already inside 0.45 m. Hovering
carried the bee out of that bubble, and a press while the body was changing
was dropped, so the button did nothing. **Posarse** now settles on the
rudbeckia in front of the gaze. A route that would cross the disk goes around
it and still ends on the same 77 mm eye.

## 2026-11-30: The bee perches on the disk

**Posarse** settles onto a viewpoint stored with each rudbeckia head: 77 mm
out along the head's up axis, looking at the disk center. The press does
nothing when that eye is far or off to the side. Thrust leaves along the
same axis, including while reduced motion is on, so the departure no longer
flies into the florets. `npm run check:perch`, typecheck, the production
build, and `npm run check:browser` passed. The landed frame shows the disk,
with the court past the rays.

## 2026-11-29: Bee-signal corrections

Ordered every reversed `smoothstep` so the guide and the salvia throat no
longer depend on undefined GLSL. The sharp plane follows a rudbeckia in
front of the camera, and falls back to a mid distance when none is ahead.
The drawer now states Giurfa et al. 1996 as 5° with chromatic plus green
contrast and 15° with chromatic contrast and no green contrast, and places
the speed-to-beacon link under poetic license.

## 2026-11-29: Bee vision resolves a floral guide

The bee picture now separates three documented signals. Rudbeckia is a
green-contrast beacon at distance and, once the flight slows near the head,
a false-color bullseye: violet where the upper petal absorbs UV, yellow where
it reflects it. Salvia reads blue and yarrow bright, with assigned schematic
guides the drawer labels as unmeasured. Flight adds a radial optic-flow streak
that dies with airspeed, and the sharp plane follows the nearest flower.
Sky polarization stays a compass you see by looking up. Tab still returns the
human picture, including the red brick path. Typecheck, the production build,
and `npm run check:browser` passed on Windows with SwiftShader. Not committed
or deployed.

## 2026-11-29: Quieter wing audio and clearer bee-view wording

Replaced the two wing oscillators with one quieter triangle tone.
The tone responds to flight effort and fades out on landing. The science
drawer now explains how the palette encodes the flower's UV guide and where
the rest of the garden colors come from.

## 2026-11-29: The bee carries and the spider crawls

Bee flight now accelerates, coasts, and yields to the wind. The wing tone and
a few millimeters of camera tremor follow that effort, and both fall away on
landing while a gust still shifts a braced body. The garden clock stays at
full rate during flight. Sound sits at the head: the fly, the leaf, and a
pluck have positions in the yard. The spider takes about a third of a second
per span of silk. A pluck is a tap, then a later answer whose pitch depends
on an empty line, the leaf, or the fly. The drawer no longer says the minute
slows down in flight. Typecheck, the production build, and `npm run
check:browser` passed on Windows with SwiftShader. A local probe measured
about 12 cm of travel in the 350 ms after the bee releases thrust, and the
spider's node changed only after the span was underway. The three sentences
in `docs/plans/20261129-astonish.md` are not yet said by a person. Not
committed or deployed.

## 2026-11-29: One minute, three bodies

Replaced the patio quiz with a metric courtyard and three embodied controllers:
walking, bee flight with a garden-wide spectral shader, and movement on a
mass-spring web. The Spanish drawer separates evidence, translation, and
poetic license. Typecheck, the production build, and `npm run check:browser`
passed on Windows with SwiftShader. Not committed or deployed.

## 2026-11-28: Publish Umwelt Explorer

Deployed the patio to [GitHub Pages](https://julianlizarraga15.github.io/animal-umwelten/).
GitHub Actions builds and publishes the static app from `main`.

## 2026-11-23: A living patio and a flight to the flower

The garden drifts on its own, and the bee's wings stay in motion. Choosing
the flower plays an arrival flight that ends beside her head. Reduced motion
still snaps and then holds still. The UV lesson remains a control. Browser
suite passed. Not committed or deployed.

## 2026-11-21: Give the courtyard a planted afternoon

Replaced the bare upper plaster with an ivy mantle, turned the floor into a
darker court with a brick runner, and lit the scene with a lower raking sun.
The web is a silk spiral with a faint threaded sheet and a readable spider;
the bee sits clearly on the Rudbeckia. Browser suite passed. Not committed
or deployed.

## 2026-11-21: Enclose the afternoon patio

Replaced the open soil plane and floating leaves with a courtyard: side walls,
brick paving to those walls, soil beds, and plants rooted in the beds or in
pots. Kept the Rudbeckia, bee, web, door, window, and the two lessons. Browser
suite passed at desktop and mobile viewports. Not committed or deployed.

## 2026-11-21: Make the opening patio readable

Added a short two-lesson introduction and state-derived interface visibility,
so the patio shows destinations and camera controls without specimen or lesson
panels. Replaced the wall leaf grid with four sparse vines, reduced the ground
leaves, planted the path pots, brightened the full-size silk web, and enlarged
the bee. Typecheck, build, and the browser suite pass at desktop and mobile
viewports. Not committed or deployed.

## 2026-11-20: Refine the spider web and silhouette

Changed the web from dense concentric rings to a wider, softer spiral with fewer
spokes. Modeled a distinct cephalothorax and abdomen with eight jointed legs,
and gave curved supports connected garden leaves. Removed the canopy leaf that
crossed the patio heading and reduced the lower-left frame leaf. Typecheck,
build, and browser suite pass; captures are in `test-results/patio/`. Not
deployed.

## 2026-11-18: Composition and sky prototypes

Captured two isolated garden treatments beside the afternoon concept at the
same desktop view. Removing two secondary pots and a tile sprout gives the
Rudbeckia more space. A soft peach glow makes the open background read as
sunset, though it may be too bright when paired with other changes. Both
variants built and captured in Chromium with SwiftShader without page errors.
No production code or UV rendering changed. The next step is to review and
select a treatment before implementation.

## 2026-11-18: Refine canopy leaves and ray palette

Added a low-resolution curved blade and central vein to the upper canopy.
Disabled canopy shadows on the flower and pot after the first capture showed
hard bands. Shifted the human ray base toward warm gold and kept the UV guide
unchanged. Typecheck, build, browser suite, garden capture, and isolated
specimen recapture pass in a Linux worktree. The browser suite reports no page
errors. Not deployed.

## 2026-11-18: Rudbeckia in the garden

Replaced the schematic flower with the accepted Rudbeckia head and basal broad
leaves. The bee UV guide stays on the upper ray faces. Modeled broad leaves
frame the lower corners. Typecheck, build, and the browser suite passed. The
first hardware-WebGL timing was taken on an Intel UHD GPU. Not deployed.

## 2026-11-18: Authored Rudbeckia specimen

Modeled a Rudbeckia head and broad leaf in code: thick overlapping rays, a
floret-covered dark disk, phyllaries, a hairy stem, and a folded, veined leaf
with a visible edge. A material pass added ray striations, transmitted-light
glow, instanced hairs, and leaf texture. Captures beside the concept pass in
close and oblique views. The specimen stays in the isolated page. No garden
integration, commit, or deployment.

## 2026-11-18: Isolated flower and leaf model test

Compared a Poly Haven syngonium and a CC0 Grab3D sunflower in a specimen page,
outside the garden. Browser captures rejected both for the afternoon concept:
thin glossy leaves without a flower, or solid but simple petals and leaves.
No garden integration, commit, or deployment.

## 2026-11-17: Full-viewport garden iteration

Added overlay navigation, a modal scientific lesson, responsive camera framing,
more procedural planting, and a revised flower silhouette. The initial view is
human reference. Preserved the art reference, plans, and independent critique.
This iteration remains below the artistic target; foreground occlusion and asset
quality require further work. The user requested saving this state to main.


## 2026-11-17: Afternoon garden opening

Replaced the isolated patio composition with a garden frame: flower and pot to
the left of a worn path, horizontal web to the right, peach house and window
behind, and a bee that arrives only with the flower camera. Upper-petal UV
contrast, web sectors, reduced motion, and the idle-frame rule stay in place.
The bee is described as a scene character, not a flight model. Typecheck, build,
and the Chromium browser suite passed on Windows with SwiftShader. The back wall
is still more open than the generated concept. No physical phone, visitor study,
or deployment.

## 2026-11-17: Interactive spider web in the shared patio

Added a second camera destination with a schematic horizontal web, spider, and
four numbered sectors. Visitors can create directional vibration graphics and
locate a hidden fly, with human-reference comparison, retry, replay, new rounds,
keyboard and touch equivalents, and static reduced-motion cues. Contextual
lessons cite the new primary-source research brief and state rendering limits.

Independent plan and code reviews resolved a mobile heading overlap and a
context-loss test timing gap. Typecheck, production build, and the extended
Chromium browser suite pass in the shared checkout. Existing bee checks remain
green. Browser evidence in `test-results/patio/` includes desktop/mobile web
captures and five stable idle RAF/draw checks. No physical phone, hardware GPU
timing, visitor comprehension study, deployment, or PR was performed. The user
subsequently requested committing and pushing the completed increment to main.

## 2026-11-16: Naturalistic flower and patio upgrade

Rebuilt the flower as deterministic curved laminae with upper-only UV textures,
venation, two attached leaves, a receptacle, and 610 instanced disk florets.
Rebuilt the pot as an open lathe profile with a mounded soil surface and 90 soil
clods. Added procedural patio surface maps with no external assets.

Compared soft and directional daylight in matching Chromium captures. Retained
directional daylight because it separated overlapping petals and reduced dark
pixel clipping. Moved the view selector below the scene and fitted the complete
scene bar in the first screen at 1440x1000 and 390x844.

`npm run typecheck`, `npm run build`, and `npm run check:browser` pass. The
browser check includes first-screen bounds, viewport occlusion, reverse-face
mode equality, renderer statistics, and the existing interaction coverage.

## 2026-11-16: Bee patio implementation

Implemented `docs/plans/20261116-bee-patio.md`: placed the schematic
*Rudbeckia hirta* flower in a potted patio corner (`src/patio.ts`), replaced
orbit/zoom with stationary first-person look-around, added raycasted
click/tap-to-approach and HTML equivalents ("Acercarse a la flor", "Volver al
patio"), started in UV contrast mode with human reference toggle, honored
`prefers-reduced-motion`, and updated Spanish perceptual limit copy.

Typecheck, production build, and `npm run check:browser` pass on Chromium
159.0.8154.6 with SwiftShader software WebGL. Evidence is saved under
`test-results/patio/` while preserving `test-results/flower/`. User comprehension
review remains open.

## 2026-11-16: Bee patio plan

Recorded the user's priority of perception over gameplay. Planned a small patio,
first-person inspection, one selectable flower approach, and a stable comparison
of human reference with the documented bee-relevant UV signal. Kept camera choices
separate from sensory evidence. No patio implementation started.

## 2026-11-16: Local flower experiment

Built one schematic flower with orbit, bounded zoom, keyboard camera controls,
reset, and human/UV mode selection. Added Spanish explanations, scientific links,
representation limits, and WebGL failure recovery. Selected violet bases with
yellow tips after inspecting trial palettes in the browser.

Typecheck and production build pass. Automated Chromium checks exercise desktop
and narrow layouts, repeated toggles with exact restored rendering, petal backs,
keyboard controls, mouse orbit, zoom limits, simulated touch/pinch, and WebGL
failure and context restoration. Screenshots and a recording are saved locally
under `test-results/flower/`. No deployment or educational validation performed.
## 2026-11-16: Browser stack selected

Completed the official-documentation comparison of Three.js, React Three Fiber,
Godot, and Unreal. Selected Three.js with TypeScript, Vite, and npm for one scene
and HTML controls. Recorded tradeoffs and reconsideration criteria in
`DECISIONS.md`. Verified local Node and npm availability. No dependencies or
application code added.

## 2026-11-16: First scientific brief

Completed the first research step with primary sources for honeybee spectral
sensitivity and the floral UV pattern of *Rudbeckia hirta*. Recorded one lesson,
schematic rendering limits, and sourced draft Spanish copy in
`docs/research/bee-vision.md`. No application code or stack selection yet.

## 2026-11-16

Initialized the repository workflow from watering-system conventions. Preserved
the user's exploratory project brief, added planning and handoff support, and
recorded the existing environment-level pstack availability.

Expanded the first-experiment plan without implementing the prototype. The user
clarified that prehistoric ecosystems are an unrelated project; removed that
idea from this project's backlog. Saved a handoff distinguishing the published
initial commit from subsequent local documentation changes.
