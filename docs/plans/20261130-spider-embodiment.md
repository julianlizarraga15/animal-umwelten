# Find the fly by feel

## Question

Can a first-time visitor learn what the silk tells them, locate the fly
without seeing it, and reach it by following the vibration? The payoff is
recognizing the same impact from the human body after rewinding.

## What the current scene tells the visitor

The spider already crawls on a mass-spring web. A pluck has an outgoing tap
and a delayed return. In a probe of the existing web, the same central node
returned a weak echo before impact and a strong one after. The pluck audio
places both tap and return at the player's position at the time of the press.
The separate fly sound has a world position. The browser test verifies the
fly's timeline phase, the pluck strength, and one movement input. It
does not require the visitor to pick the fly's thread or reach it.

At 0:40 in the current spider capture, thick foreground silk and pale,
blurred shapes occupy most of the frame. The visitor has little visual
context for which silk they stand on or where the lines lead.

## The scene to build

Enter at the hub with a readable view of the silk under the front feet and
one recognizable detail of the garden beyond it. A first pluck sends a
small pulse down the silk. The leaf impact at 0:18 gives the visitor a
short, dull signal from elsewhere on the web. Let a late arrival learn from
their own pluck or the next live signal. Keep the common garden clock and
its impact at 0:36.

The fly's impact pulls one side of the silk. As the pulse reaches the
spider, the same contact drives a directional sound and a visible change
at the feet. Each footfall adds a quiet local vibration. When the visitor
stops, the useful signal becomes easier to pick out. The visitor can turn,
pluck, and follow the silk. At close range the fly comes into focus and a
deliberate approach can end the struggle in the spider's playthrough. Test
the approach and reveal before committing to a capture action.

Keep the art at the scale of the body. Use grazing light to distinguish
radials and cross threads, brief highlights to show motion on a thread, and
feet that visibly plant and load it. Keep stable framing in reduced motion.
For sound off, keep the direction legible from motion and contrast together.
For headphones, let the signal lead with the image out of view. The human
replay preserves the impact's source and time.

[Hung, Corver, and Gordus](https://doi.org/10.1371/journal.pcbi.1014802)
observed that *Uloborus diversus* oriented toward the radius with the highest
vibration amplitude and that spider behavior changed the signals available
during prey capture. Directional audio, slowed pulses, camera behavior,
and a deliberate pluck control are human-facing design choices inspired by
that work. The science drawer should explain that boundary.

## First experiment

Open `experiments/spider-headphone/index.html` directly in a browser.
It holds the listener at the hub and divides the web into four sectors.
Turn with the arrow keys, pluck with Space, and log the chosen heading
with Enter. Each pluck samples the sector you face. Every return uses the
same note. The loaded sector is louder. The trial uses its own audio and
has no deadline. It changes both the target and the starting heading for
round two and reports both answers after the trial.

Run one sitting with headphones. After starting, the participant closes
their eyes, compares returns, and confirms each answer when ready.
Check the chosen heading against the hidden sector. Record what the
participant says they used and whether they compared multiple sectors.
Finding both sectors is enough to justify the next experiment. Repeat
with a longer return or a different loudness gap if the comparison is
hard to make. This trial tests directional comparison with a designed
signal. The garden playback and the ability to reach the fly are later
questions.

Chromium verified that turning and plucking changes the rendered return,
that both input methods record the direction, and that the answers stay
hidden through both rounds. Rerun the check with
`node experiments/spider-headphone/probe.mjs` after installing the project
dependencies and Playwright Chromium. The headphone sitting is pending.

## If the signal is legible

First add one step from the hub in a local garden experiment. The
supported thread keeps the return strong, a neighboring thread reduces
it, and the fly comes into focus on arrival. Keep the world-positioned
fly buzz silent during that experiment so the return carries the result.

### Give the cue a body

- [ ] Use the contact cue for silk movement and sound. Show feet loading
  the line, keep the direction of travel visible, and test a discernible
  pulse against grazing light. Start with `src/controllers/spider.ts`,
  `src/spider-web.ts`, `src/umwelt/post.ts`, and the spider browser probe.
- [ ] Check hub entry, one outward span, a lateral move, and one impact in
  the production browser build. Keep the supporting thread identifiable
  throughout a span. Repeat muted and in reduced motion. Verify the
  composition on desktop and touch.

### Give the encounter an ending

- [ ] Tune the reveal and approach at the fly's thread. Try a change on
  physical arrival before adding any control. Keep the leaf and fly
  events replayable from both bodies. Start with
  `src/controllers/session.ts`, `src/world/actors.ts`, `src/ui/hud.ts`,
  `index.html`, and the spider browser probe.
- [ ] Play the full minute with first-time visitors and headphones.
  Record whether each visitor can locate the fly, reach it, and chooses
  to rewind. Consider a capture action after an unprompted rewind.
- [ ] Check late entry, a wrong thread, arrival at the fly, timeline
  scrubbing, rewind, and switching bodies after arrival. Repeat the
  localization test muted with the visible signal, and check touch input.

For garden changes, run `npm run typecheck`, `npm run build`, and
`npm run check:browser`. Check audio timing and clipping when replacing
the garden return. Check frame times on desktop and phone when changing
the rendered scene.

## Unresolved choices

How much contrast the return needs, how the signal survives the step
onto a thread, and how long the visual reveal should take. Resolve those
in small prototypes. Consider optional haptics after the headphone and
muted playtests.
