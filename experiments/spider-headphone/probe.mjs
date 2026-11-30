import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const draws = [0, 0.25, 0.8, 0.5];
    Math.random = () => draws.shift() ?? 0.5;
    const BaseContext = AudioContext;
    window.AudioContext = class extends BaseContext {
      createGain() {
        const gain = super.createGain();
        const analyser = this.createAnalyser();
        gain.connect(analyser);
        window.peak = () => {
          const samples = new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(samples);
          return Math.max(...samples.map(Math.abs));
        };
        return gain;
      }
    };
  });
  await page.goto(new URL('./index.html', import.meta.url).href);
  await page.getByRole('button', {name: 'Start headphone trial'}).click();
  await page.getByRole('button', {name: 'Pluck', exact: true}).waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await page.getByRole('status').textContent(), 'Round 1 of 2');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.peak?.() > 0.012);
  const quiet = await page.evaluate(() => window.peak());
  assert.ok(quiet < 0.035, `Unexpected quiet peak: ${quiet}`);
  for (let index = 0; index < 3; index++) await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.peak?.() > 0.07);
  const loud = await page.evaluate(() => window.peak());
  assert.ok(loud > quiet * 2, `Expected clear contrast: ${quiet}, ${loud}`);
  await page.keyboard.press('Enter');
  assert.equal(await page.getByRole('status').textContent(), 'Round 2 of 2');
  assert.equal(await page.getByRole('list', {name: 'Round results'}).isVisible(), false);
  const right = page.getByRole('button', {name: 'Turn right'});
  for (let index = 0; index < 3; index++) await right.click();
  await page.getByRole('button', {name: 'Pluck', exact: true}).click();
  await page.waitForFunction(() => window.peak?.() > 0.07);
  await page.getByRole('button', {name: 'Here', exact: true}).click();
  assert.equal(await page.getByRole('status').textContent(), '2 of 2 sectors found.');
  const rows = await page.getByRole('listitem').allTextContents();
  assert.match(rows[0], /Started at 90° and chose 0°.*12 o’clock.*2 plucks across 2 sectors/);
  assert.match(rows[1], /Started at 180° and chose 270°.*9 o’clock/);
  await page.getByRole('button', {name: 'Try again'}).click();
  assert.equal(await page.getByRole('list', {name: 'Round results'}).isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('Chromium played distinct returns through Web Audio. Keyboard and on-screen controls recorded both hidden targets; round results stayed hidden until the end.');
} finally {
  await browser.close();
}
