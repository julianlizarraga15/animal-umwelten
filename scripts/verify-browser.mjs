import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { measureFirstScreen, pixelDifference, readRenderStats } from './scene-page.mjs';
import { verifySpiderEmbodiment } from './verify-spider-web.mjs';

const output = 'test-results/patio';
await mkdir(output, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } });
let browser;
let context;
let recording;
const errors = [];
const observations = [];
const transferred = [];
let desktopFirstScreen;
let mobileFirstScreen;
let humanStats;
let beeStats;
let spiderEvidence;

try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    recordVideo: { dir: output, size: { width: 1440, height: 1000 } },
  });
  const page = await context.newPage();
  recording = page.video();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', (response) => {
    const url = response.url();
    if (!url.startsWith('http://127.0.0.1:4174')) transferred.push(url);
  });
  await page.addInitScript(() => {
    window.sceneCounters = { raf: 0, draw: 0 };
    const originalRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback) => {
      window.sceneCounters.raf++;
      return originalRaf.call(window, (timestamp) => callback(window.sceneHoldTime ?? timestamp));
    };
  });
  await page.goto('http://127.0.0.1:4174');
  const canvas = page.locator('canvas');
  await canvas.waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.ready === 'true', null, { timeout: 60000 });
  const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await settle();
  desktopFirstScreen = await measureFirstScreen(page);
  assert.equal(desktopFirstScreen.scrollY, 0, 'Desktop starts at the top');
  assert(desktopFirstScreen.viewportBottom <= desktopFirstScreen.innerHeight, 'Desktop viewport fits the first screen');
  assert(desktopFirstScreen.selectorBottom <= desktopFirstScreen.innerHeight, 'Desktop species switch fits the first screen');
  assert(desktopFirstScreen.sceneBarBottom <= desktopFirstScreen.innerHeight, 'Desktop HUD fits the first screen');
  assert(desktopFirstScreen.scrollWidth <= desktopFirstScreen.innerWidth, 'Desktop has no horizontal overflow');
  assert.equal(desktopFirstScreen.occluders, 0, 'No element covers the viewport');
  assert.equal(await page.evaluate(() => document.body.dataset.species), 'human', 'Opens in the human body');
  assert.equal(await page.evaluate(() => document.body.dataset.phase), 'explore', 'Opens ready to walk');
  assert(Number(await canvas.getAttribute('data-near')) > 0.02, 'Human near plane matches walking scale');
  assert.equal(await canvas.getAttribute('data-uv-petals'), 'true', 'Rudbeckia petals carry the UV guide');
  humanStats = await readRenderStats(page);
  const post = await canvas.getAttribute('data-post');
  assert(post === 'bloom-dof' || post === 'direct', `Post mode is reported (${post})`);
  observations.push(`Desktop post mode: ${post}.`);

  await page.screenshot({ path: `${output}/human-garden-desktop.png`, fullPage: true });
  const science = page.getByRole('button', { name: '¿Qué es real y qué es traducción?' });
  await science.click();
  assert(await page.locator('#science-drawer').evaluate((dialog) => dialog.open), 'Science drawer opens');
  await page.screenshot({ path: `${output}/science-drawer-desktop.png`, fullPage: true });
  assert(await page.getByRole('link', { name: /Horth/ }).isVisible(), 'Floral source is in the drawer');
  assert(await page.getByRole('link', { name: /Hung/ }).isVisible(), 'Spider source is in the drawer');
  assert(await page.getByRole('heading', { name: 'Licencias poéticas' }).isVisible(), 'Poetic licenses are separated');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#science-drawer').evaluate((dialog) => dialog.open)), 'Escape closes the drawer');

  const pose = await canvas.getAttribute('data-pose');
  const beforeLook = await canvas.screenshot();
  const bounds = await canvas.boundingBox();
  assert(bounds, 'Canvas has a visible bounding box');
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.5 + 90, bounds.y + bounds.height * 0.45 + 20, { steps: 8 });
  await page.mouse.up();
  await settle();
  assert.notEqual(await canvas.getAttribute('data-pose'), pose, 'Pointer drag changes the human pose');
  assert(!beforeLook.equals(await canvas.screenshot()), 'Pointer drag changes the picture');

  await page.keyboard.down('KeyW');
  await page.waitForTimeout(250);
  await page.keyboard.up('KeyW');
  await settle();
  assert.notEqual(await canvas.getAttribute('data-pose'), pose, 'Walking changes the human pose');

  await page.locator('#species-bee').click();
  await page.waitForFunction(() => document.body.dataset.species === 'bee' && document.body.dataset.phase === 'explore');
  await settle();
  const beeNear = Number(await canvas.getAttribute('data-near'));
  assert(beeNear < 0.01 && beeNear > 0.0005, `Bee near plane matches a 15 mm body (${beeNear})`);
  assert.equal(await page.evaluate(() => document.body.dataset.beeVision), '1.00', 'Bee spectral hook is fully on');
  beeStats = await readRenderStats(page);
  await page.screenshot({ path: `${output}/bee-flight-desktop.png`, fullPage: true });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settle();
  const beePose = await canvas.getAttribute('data-pose');
  const beeShot = await canvas.screenshot();
  await page.keyboard.down('Tab');
  await page.waitForFunction(() => document.body.dataset.humanLens === '1');
  await settle();
  assert.equal(await canvas.getAttribute('data-pose'), beePose, 'Human lens keeps the bee pose');
  const lensShot = await canvas.screenshot();
  const lensDifference = await pixelDifference(page, beeShot, lensShot);
  assert(lensDifference > 0.01, `Tab blends back toward human vision (${lensDifference})`);
  await page.screenshot({ path: `${output}/bee-human-lens-desktop.png`, fullPage: true });
  await page.keyboard.up('Tab');
  await page.waitForFunction(() => document.body.dataset.humanLens === '0');
  await page.locator('#land').click();
  await page.waitForFunction(() => document.body.dataset.landed === 'true');
  await page.screenshot({ path: `${output}/bee-perch-desktop.png`, fullPage: true });

  spiderEvidence = await verifySpiderEmbodiment(page);
  await writeFile(`${output}/spider-web-desktop.png`, spiderEvidence.caught);

  await page.locator('#species-human').click();
  await page.waitForFunction(() => document.body.dataset.species === 'human' && document.body.dataset.phase === 'explore');
  await settle();
  const humanShot = await canvas.screenshot();
  await page.locator('#layers').click();
  await page.waitForFunction(() => document.body.dataset.layers === 'on');
  await settle();
  const layersDifference = await pixelDifference(page, humanShot, await canvas.screenshot());
  assert(layersDifference > 0.005, `Garden layers change the human view (${layersDifference})`);
  await page.screenshot({ path: `${output}/human-layers-desktop.png`, fullPage: true });
  assert.equal(await page.evaluate(() => document.body.dataset.fly), 'waiting', 'Rewind returns the fly to the window');

  const frameMs = Number(await canvas.getAttribute('data-frame-ms'));
  assert(frameMs > 0 && frameMs < 2000, `Frames keep advancing (${frameMs} ms)`);

  await page.setViewportSize({ width: 390, height: 844 });
  await settle();
  mobileFirstScreen = await measureFirstScreen(page);
  assert(mobileFirstScreen.viewportBottom <= mobileFirstScreen.innerHeight, 'Mobile viewport fits');
  assert(mobileFirstScreen.sceneBarBottom <= mobileFirstScreen.innerHeight, 'Mobile HUD fits');
  assert(mobileFirstScreen.scrollWidth <= mobileFirstScreen.innerWidth, 'Mobile has no horizontal overflow');
  assert(mobileFirstScreen.smallestTarget.width >= 36 && mobileFirstScreen.smallestTarget.height >= 36, 'Mobile targets are at least 36px');
  assert.equal(mobileFirstScreen.occluders, 0, 'No element covers the mobile view');
  assert.equal(await page.evaluate(() => document.body.dataset.quality), 'mobile', 'Narrow viewport uses the lighter quality path');
  await page.screenshot({ path: `${output}/human-garden-mobile.png`, fullPage: true });

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForFunction(() => document.body.dataset.focus === 'away');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(() => document.body.dataset.focus === 'here');

  const lossState = await page.evaluate(async () => {
    const el = document.querySelector('canvas');
    const ext = el?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!ext) throw new Error('Context-loss extension unavailable');
    el.addEventListener('webglcontextlost', (event) => event.preventDefault(), { once: true });
    const species = document.body.dataset.species;
    ext.loseContext();
    await new Promise((resolve) => setTimeout(resolve, 150));
    const lost = {
      species,
      messageVisible: !(document.querySelector('#webgl-error')?.hidden ?? true),
      controlsDisabled: [...document.querySelectorAll('.hud button, #mute')].every((button) => button.disabled),
      scienceEnabled: !document.querySelector('#science-toggle')?.disabled,
    };
    ext.restoreContext();
    return lost;
  });
  assert.equal(lossState.species, 'human', 'Context loss keeps the current body');
  assert(lossState.messageVisible && lossState.controlsDisabled && lossState.scienceEnabled, 'Context loss explains recovery and leaves the science drawer available');
  await page.waitForFunction(() => document.querySelector('#webgl-error')?.hidden && document.querySelector('canvas')?.dataset.ready === 'true');
  assert.equal(await page.evaluate(() => document.body.dataset.species), 'human', 'Restoration stays in the human body');
  assert(await page.locator('#species-bee').isEnabled(), 'Species switch works after context restoration');

  observations.push('Human walk, bee flight, Tab lens, landing, spider pluck, fly capture, layers, rewind, reduced motion, focus, and context restoration pass.');

  const fallback = await context.newPage();
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (String(kind).startsWith('webgl')) return null;
      return original.call(this, kind, ...args);
    };
  });
  await fallback.goto('http://127.0.0.1:4174');
  await fallback.locator('#webgl-error').waitFor({ state: 'visible' });
  assert(await fallback.locator('.hud button, .hud input, #mute').evaluateAll((controls) => controls.every((control) => control.disabled)), 'Initialization failure disables scene controls');
  await fallback.getByRole('button', { name: '¿Qué es real y qué es traducción?' }).click();
  assert(await fallback.getByRole('link', { name: /Horth/ }).isVisible(), 'Sources remain available without WebGL');
  await fallback.screenshot({ path: `${output}/webgl-fallback.png`, fullPage: true });
  await fallback.close();

  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const touchPage = await touchContext.newPage();
    await touchPage.goto('http://127.0.0.1:4174');
    await touchPage.waitForSelector('canvas[data-ready="true"]', { timeout: 60000 });
    await touchPage.getByRole('button', { name: 'Abeja', exact: true }).tap();
    await touchPage.waitForFunction(() => document.body.dataset.species === 'bee' && document.body.dataset.phase === 'explore');
    await touchPage.getByRole('button', { name: 'Humano', exact: true }).tap();
    await touchPage.waitForFunction(() => document.body.dataset.species === 'human' && document.body.dataset.phase === 'explore');
    const touchCanvas = touchPage.locator('canvas');
    const touchBounds = await touchCanvas.boundingBox();
    assert(touchBounds, 'Touch canvas is visible');
    const beforeTouch = await touchCanvas.screenshot();
    const session = await touchContext.newCDPSession(touchPage);
    const x = touchBounds.x + touchBounds.width * 0.5;
    const y = touchBounds.y + touchBounds.height * 0.45;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 70, y: y + 16, id: 1 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touchPage.waitForTimeout(100);
    assert(!beforeTouch.equals(await touchCanvas.screenshot()), 'Touch drag looks around');
    observations.push('Touch species switch and look pass on an emulated phone. No physical device was tested.');
  } finally {
    await touchContext.close();
  }

  assert.equal(transferred.length, 0, `External requests: ${transferred.join(', ')}`);
  assert.equal(errors.length, 0, `Application errors: ${errors.join('\n')}`);
  await writeFile(`${output}/verification.json`, JSON.stringify({
    browser: browser.version(),
    platform: process.platform,
    desktop: '1440x1000',
    mobile: '390x844',
    graphics: 'Chromium software WebGL via SwiftShader',
    observations,
    errors,
    firstScreen: { desktop: desktopFirstScreen, mobile: mobileFirstScreen },
    renderStats: { human: humanStats, bee: beeStats },
    spider: { near: spiderEvidence.near },
    post,
    lighting: 'afternoon',
  }, null, 2));
  console.log(observations.join('\n'));
  console.log(`Screenshots, recording, and verification metadata saved in ${output}.`);
} finally {
  await context?.close();
  await recording?.saveAs(`${output}/interaction.webm`);
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) => (error ? reject(error) : resolve())));
}
