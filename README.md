# Umwelt Explorer

## Project goal

Umwelt Explorer asks what it might feel like to be another animal. It uses a
screen to give visitors a first-person approximation of what an animal can
sense, what stands out, and how those signals guide what it does.

The intended experience starts with a human view of one garden. Then you
explore that same place as a honeybee and as a web-building spider. You can
look around, notice different cues, and respond to what happens. The honeybee
and the spider are the full scope for now.

Use scientific evidence to guide what the experience represents. A screen can
translate signals such as vibrations into forms we can perceive. Those
translations are design choices, and gaps in the evidence limit what we can
say about how the animal experiences the world.

## Current prototype

One afternoon minute in a metric courtyard, inhabited as a human (1.65 m), a
honeybee, or an orb-weaving spider. Walk, fly, or move along the web; rewind
the minute; and open the Spanish drawer that separates documented evidence,
screen and audio translation, and poetic license. The picture is not a claim
about animal subjective experience. The project is inspired by Ed Yong's
*An Immense World*.

[Open Umwelt Explorer](https://julianlizarraga15.github.io/animal-umwelten/).
GitHub Pages publishes the production build after pushes to `main`.

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173. File polling is
enabled for this Windows-mounted WSL checkout. The interface is in Spanish.

Walk with WASD, look by dragging, and switch bodies with 1, 2, and 3 (or the
Humano / Abeja / Araña buttons). R rewinds the shared minute. As the bee, W
thrusts, Space climbs, X descends, F lands, and holding Tab blends back to
human color. As the spider, W and S move along silk, A and D change radial, and
Space plucks. "Capas del jardín" overlays the translated signals on the human
view. **Notas de campo** opens the evidence drawer. The first
gesture unlocks sound; "Sonido" mutes it. Reduced motion snaps body changes and
holds the minute. Narrow screens show touch buttons instead of the keyboard hint.

### Watch your landing

Choose **Abeja**, tap D and then A to make a small correction, and press F
while facing the flower. Choose **Ver mi vuelo** to watch the final approach
through a human lens. Choose **Humano** to resume walking. Tap the gold
diamond above the clock to see the same approach from a human viewpoint
beside the flower. The spider shares this timeline too. The last three seconds
stay in memory until takeoff. Reduced motion shows a still under
**Ver aterrizaje** and keeps the garden clock paused.

### Open offline

Run `npm run build:offline` and open `dist/Umwelt.html` in a WebGL2 browser.
The garden runs locally. The scientific references link to external sites.
A regular build replaces the contents of `dist/`.

## Check the application

```sh
npm run typecheck
npm run build
npm run preview
```

The production build is in `dist/`. Preview serves it locally and is not a
production hosting service.

For the automated browser check, install Chromium once, then run the check.

```sh
npx playwright install chromium
npm run check:browser
npm run check:replay
```

The browser check uses the production build, launches a temporary preview server on port
4174, and writes screenshots, a recording, and metadata to `test-results/patio/`
(preserving `test-results/flower/` as historical baseline evidence).
On Linux, Playwright may also need system libraries installed with
`npx playwright install-deps chromium`. Browser rendering in automated checks uses
software WebGL. This does not establish hardware performance or educational value.

The replay check uses the same build on port 4186. It compares a recorded
turn with the bee’s path, including a landing across the minute boundary.

## Science and limits

The [research brief](docs/research/bee-vision.md) records primary sources and their
limits. *Apis mellifera* is the sensory reference. The schematic floral pattern is
based on *Rudbeckia hirta*. Pattern extent and colors are not measured reflectance.
The two sources of evidence do not constitute a behavioral test of this exact
bee and flower pairing.

The [spider research brief](docs/research/spider-vibrations.md) separates observed
vibration-guided orientation in *Uloborus diversus* from the schematic web,
numbered sectors, and turquoise pulse graphics used here. The hidden insect is
a teaching choice and does not imply spider blindness.

## Working on the project

Start with [PROJECT_STATUS.md](PROJECT_STATUS.md) and [AGENTS.md](AGENTS.md).
Plans live in [docs/plans](docs/plans). Settled choices go in
[DECISIONS.md](DECISIONS.md). Ideas go in [BACKLOG.md](BACKLOG.md).
Use `$handoff` to refresh the status before ending a session.
