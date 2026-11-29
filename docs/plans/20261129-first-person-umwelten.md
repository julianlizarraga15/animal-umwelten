# One living minute, three umwelten

## Question

What happens when a visitor inhabits the **same living minute** of an afternoon
garden at three radically different scales and sensory regimes—human (1.65 m),
honeybee (~15 mm), and orb-weaving spider (~8 mm)—and can rewind or jump across
bodies at the exact same moment to feel what they missed?

## Target experience (full vision, built directly)

No watered-down "first prototype" with radio buttons or 4-sector quizzes. Build
the complete desktop-first sensory experience directly, with a clean functional
fallback for touch/mobile and `prefers-reduced-motion`.

### Shared living world (metric scale + deterministic 60 s timeline)

A sunlit afternoon courtyard inspired by `docs/art-direction/jardin-de-la-tarde.png`,
built to **consistent metric scale** so walking on brick, flying between petals,
and standing on a 25 cm horizontal web all feel physically coherent.

- **Deterministic 60-second ecosystem clock** (`world/timeline.ts`): continuous
  gusting wind field, drifting pollen/dust motes in sunbeams, a falling dry leaf,
  and a fly that enters near the glowing window, orbits the garden, and strikes
  the web at a repeatable timestamp. Visitors can **rewind or scrub** the minute
  (or let it loop seamlessly) and switch species mid-minute.
- **Visual craft (desktop-first, procedural + GPU shaders):** instanced dense
  foliage, multiple *Rudbeckia* heads (some UV-rich, some spent/buds), companion
  lavender/yarrow clusters, terracotta pots, warm plaster walls, brick path, and
  a GPU post-processing pipeline (warm afternoon bloom, scale-dependent depth of
  field, ACES filmic tone mapping, and a physically styled sky dome).
- **Somatic scale transition:** switching species smoothly dives or rises
  between bodies (1.65 m → 15 mm → 8 mm) so the shift in scale is felt
  viscerally (instant cut under `prefers-reduced-motion`).

### 1. Human (1.65 m) — *The world you think you know*

- Free first-person walking across the courtyard with soft wall/pot collisions,
  smooth look (drag or optional pointer lock), and crouch/lean-in to inspect
  flowers or the web.
- The garden looks warm, calm, and ordinary. The bee circles the flowers; the
  fly crosses toward the backlit web near the window.
- **Return & "Layers of the Garden" overlay:** returning to the human body lets
  the visitor replay the same minute and optionally toggle live **signal
  overlays** (floral UV guides, sky polarization arcs, and real-time web
  vibration waves) directly inside the human view—delivering the "click" moment.

### 2. Honeybee (*Apis mellifera*, ~15 mm) — *Invisible light, airflow, and speed*

- **Whole-world spectral shader (`uBeeVision: 0..1`):** instead of recoloring
  one flower, every material in the garden carries spectral reflectance weights
  (UV ~344 nm, blue ~436 nm, green ~544 nm; red-insensitive). Brick and
  terracotta mute down, foliage flattens into a low-contrast backdrop, and **all**
  UV-patterned *Rudbeckia* heads light up like landing targets (UV-absorbing
  bases vs. UV-reflecting tips).
- **Sky polarization compass:** looking upward reveals subtle directional arcs
  encoding the celestial polarization pattern bees use for navigation.
- **True 3D flight & temporal resolution:** responsive 6-DOF-lite flight
  (thrust, yaw/pitch, altitude, hover, and landing on a flower disk) buffeted
  gently by the live wind field. Time scales subtly slower (~0.55–0.65×) to
  evoke higher flicker fusion / temporal resolution, making wingbeats and
  drifting leaves crisp.
- **Instant human-lens comparison:** hold `Tab` (or touch button) at any point
  in flight for a smooth split/blend back to human RGB vision.
- **Procedural spatial audio:** harmonic wingbeat hum modulated by thrust and
  wind gusts, dropping to warm quiet on landing.

### 3. Orb-weaving spider (*Uloborus diversus*, ~8 mm) — *The web is your sense organ*

- **Visual de-emphasis:** the distant patio falls into extreme, desaturated
  macro blur (shifting sensory priority without claiming total blindness).
- **Real mass-spring web simulation (`world/web-physics.ts`):** ~300 nodes
  across 16–24 radials and capture spirals, running in <0.5 ms/frame. Responds
  physically to wind gusts (broad low-frequency sway), a falling dry leaf
  (single damped thud), the spider's own weight, and the struggling fly
  (erratic high-frequency bursts strongest along its radial line).
- **Active sensing (*plucking*):** visitors rotate freely at the hub, walk
  along any radial or spiral thread, and **pluck** a thread (`Space` / click)
  to send an outgoing tension wave that reflects asymmetrically off trapped
  mass—even when the fly goes still.
- **Binaural 3D web audio (Web Audio API + HRTF):** radial threads drive
  spatialized resonant string filters positioned around the spider's head.
  Turning the spider rotates the vibration soundscape in real time so visitors
  can hunt by ear + tension waves, not numbered buttons.

### Transparent science without breaking immersion

Minimal diegetic HUD during exploration. A single discreet button
(`¿Qué es real y qué es traducción?`) opens a structured evidence drawer with
three columns: **Documented evidence (with citations)** · **Screen/audio
translation** · **Poetic license & open unknowns**.

## Architecture (clean 4-layer split)

Replace the monolithic `src/main.ts` controller with four focused modules:

1. `src/world/` — Metric courtyard scene, instanced foliage/flowers,
   deterministic 60 s ecosystem timeline (`timeline.ts`), wind field, fly/leaf
   actors, and mass-spring spider web physics (`web-physics.ts`).
2. `src/umwelt/` — Sensory pipelines: global spectral material hook
   (`spectral.ts`), sky polarization dome, post-processing composer (bloom +
   scale-aware DOF), and procedural HRTF spatial audio (`audio.ts`).
3. `src/controllers/` — Unified discriminated navigation/body state plus three
   embodied controllers: human walker, bee flyer (with landing), and spider
   web-graph crawler (with plucking), plus somatic camera transitions.
4. `src/ui/` — Minimal Spanish HUD, species switcher (`1`/`2`/`3`), timeline
   rewind (`R`), hold-to-compare lens (`Tab`), "Layers of the Garden" toggles,
   touch fallback controls, and the science/license transparency drawer.

### Asset strategy

Start **100% procedural + GPU shaders + post-processing**, building on the
already-accepted authored *Rudbeckia* and broad-leaf geometry (earlier external
plant downloads clashed with the art direction and UV shader needs). Keep clean
mesh seams for the bee, spider, and fly so sculpted glTF insects or a lightweight
HDRI can be dropped in later *only* if close-ups demand it, without blocking
any system.

## Science, translations, and poetic licenses

| Element | Category | Basis / note |
| --- | --- | --- |
| Bee UV/blue/green receptors (~344, 436, 544 nm) & *R. hirta* basal UV absorption | **Documented evidence** | Peitsch et al. (1992), Reser et al. (2012), Thompson et al. (1972), Horth et al. (2014), Schlangen et al. (2009). See `docs/research/bee-vision.md`. |
| Bee sky polarization navigation & high temporal resolution (CFF ~200–250 Hz) | **Documented capability** | von Frisch (1967), Wehner (2001), Srinivasan & Lehrer (1984) / Autrum (1958). |
| *U. diversus* vibration orientation & dynamic feedback on horizontal webs | **Documented evidence** | Hung, Corver & Gordus (2026); active web plucking documented broadly in orb-weavers (e.g., Masters & Markl 1981; Mortimer et al. 2016). See `docs/research/spider-vibrations.md`. |
| False-color spectral palette, sky arcs, luminous tension pulses, binaural string audio | **Visual / audio encoding** | Screen/speaker translations for human senses; never presented as literal animal qualia. |
| Subtle slow-motion in bee flight, exaggerated macro DOF in spider view, "Layers of the Garden" overlay, cinematic afternoon bloom | **Poetic / design license** | Chosen to make perceptual contrasts immediately felt; explicitly disclosed in the UI drawer. |

## Build sequence (vertical slices, no throwaway work)

1. **Core engine & metric world:** split `src/` into `world/`, `umwelt/`,
   `controllers/`, `ui/`; rebuild courtyard at metric scale with instanced
   foliage, multiple *Rudbeckia* heads, post-processing bloom/DOF, and the
   deterministic 60 s timeline (wind, fly, falling leaf).
2. **Human body + somatic transitions + audio foundation:** free walking, look,
   crouch/inspect, Web Audio HRTF ambience, and smooth scale transitions.
3. **Honeybee umwelt:** global spectral shader hook (`uBeeVision`), sky
   polarization dome, 3D flight + wind + flower landing, slowed time scale,
   `Tab` human-lens blend, and wingbeat audio.
4. **Spider umwelt:** mass-spring `web-physics.ts`, free radial/spiral movement,
   active thread plucking with mass-reflection echoes, macro DOF, and binaural
   Karplus-Strong/resonant web audio.
5. **Return & "Layers of the Garden" + polish:** live signal overlays in human
   view, science/license transparency drawer, reduced-motion & touch fallback,
   and visual polish pass against `docs/art-direction/jardin-de-la-tarde.png`.

## Acceptance criteria and validation

- **Interactive completeness:** in one uninterrupted session, a desktop visitor
  can walk the garden as a human, switch into the bee to fly/land using whole-
  garden UV contrast and sky polarization (and blend back to human vision with
  `Tab`), switch into the spider to locate the fly via vibration waves + active
  plucking + binaural audio, and return to the human view to replay the minute
  with signal layers visible.
- **Automated checks:** `npm run typecheck`, `npm run build`, and an updated
  `npm run check:browser` covering all three bodies, timeline rewind, `Tab`
  comparison, spider plucking + fly capture, human signal overlays, reduced
  motion, focus loss, and WebGL recovery.
- **Performance & feel:** smooth 60 fps on desktop hardware (verified with frame
  timing capture); graceful degradation (reduced post-processing / particle
  count) on mobile viewports.
- **Scientific honesty:** every perceptual claim and poetic license is
  accurately categorized and cited in the transparency drawer.
