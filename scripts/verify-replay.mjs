import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 4186, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ reducedMotion: 'no-preference', viewport: { width: 960, height: 640 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:4186');
  await page.waitForSelector('canvas[data-ready="true"]');
  const pose = () => page.locator('canvas').getAttribute('data-pose');
  const human = await pose();
  await page.locator('#species-bee').click();
  await page.waitForFunction(() => document.body.dataset.species === 'bee' && document.body.dataset.phase === 'explore');
  assert(await page.locator('#replay').isHidden());
  const flight = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const positions = [];
    const timeline = document.querySelector('#timeline');
    timeline.value = '59.5';
    timeline.dispatchEvent(new Event('input'));
    await new Promise(requestAnimationFrame);
    for (const code of ['KeyD', 'KeyA']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      const start = Number(document.body.dataset.timeline);
      do {
        await new Promise(requestAnimationFrame);
        positions.push(canvas.dataset.pose.split(',').slice(0, 3).map(Number));
      } while (positions.length < 100 && (60 + Number(document.body.dataset.timeline) - start) % 60 < 0.14);
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    }
    document.querySelector('#land').click();
    return positions;
  });
  await page.waitForFunction(() => document.body.dataset.landed === 'true');
  const eye = (await pose()).split(',').slice(0, 3).map(Number);
  assert(await page.locator('#replay').isVisible());
  const playback = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const positions = [];
    document.querySelector('#replay').click();
    for (let i = 0; i < 600; i++) {
      await new Promise(requestAnimationFrame);
      if (document.body.dataset.replay === 'ended') break;
      if (canvas.dataset.beePosition) positions.push(canvas.dataset.beePosition.split(',').map(Number));
    }
    return positions;
  });
  const state = () => page.locator('body').getAttribute('data-replay');
  assert.equal(await state(), 'ended');
  await page.screenshot({ path: 'test-results/patio/bee-replay.png' });
  const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const turn = flight.reduce((best, p) => p[0] > best[0] ? p : best);
  assert(distance(flight[0], turn) > 0.04, 'Visitor made a lateral maneuver');
  const first = playback.findIndex(p => distance(p, flight[0]) < 0.035);
  assert(first >= 0 && playback.slice(first + 1).some(p => distance(p, turn) < 0.025),
    'The bee retraces the visitor’s approach and lateral turn in order');
  const landed = await page.locator('canvas').getAttribute('data-bee-position');
  const offset = distance(eye, landed.split(',').map(Number));
  assert(offset > 0.04 && offset < 0.08, 'Bee settles below the first-person eye');
  await page.locator('#replay').click();
  await page.waitForFunction(() => document.body.dataset.replay === 'playing');
  await page.screenshot({ path: 'test-results/patio/bee-replay-flight.png' });
  await page.waitForFunction(() => document.body.dataset.replay === 'ended');
  assert.equal(await page.locator('canvas').getAttribute('data-bee-position'), landed);
  await page.locator('#species-human').click();
  await page.waitForFunction(() => document.body.dataset.replay === 'off' && document.body.dataset.phase === 'explore');
  assert.equal(await pose(), human);
  assert.equal(await page.locator('canvas').getAttribute('data-bee-position'), landed,
    'The same bee stays on the flower after returning to the human body');
  const garden = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const positions = [];
    document.querySelector('#landing-marker').click();
    for (let i = 0; i < 450; i++) {
      await new Promise(requestAnimationFrame);
      const at = Number(document.body.dataset.timeline);
      positions.push({ at, point: canvas.dataset.beePosition.split(',').map(Number) });
      if (at > 1.7 && at < 5) break;
    }
    return positions;
  });
  assert(garden.some(({ at, point }) => at > 59 && distance(point, turn) < 0.025),
    'The marker restores the turn before the minute wraps');
  assert(distance(garden.at(-1).point, landed.split(',').map(Number)) < 0.001,
    'The garden repeats the landing after the minute wraps');
  await page.screenshot({ path: 'test-results/patio/bee-shared-minute.png' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector('canvas[data-ready="true"]');
  await page.locator('#species-bee').click();
  await page.locator('#land').click();
  await page.locator('#replay').click();
  await page.waitForFunction(() => document.body.dataset.replay === 'ended');
  assert.equal(await page.locator('body').getAttribute('data-timeline'), '0.00');
  await page.screenshot({ path: 'test-results/patio/bee-replay-mobile.png' });
  await page.locator('#rewind').click();
  await page.waitForFunction(() => document.body.dataset.replay === 'off');
  assert.deepEqual(errors, []);
  console.log('Flight, turn, touchdown, repeat, exit, shared minute wrap, reduced motion and rewind passed.');
} finally {
  await browser?.close();
  await server.close();
}
