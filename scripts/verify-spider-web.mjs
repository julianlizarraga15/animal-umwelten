import assert from 'node:assert/strict';

async function scrub(page, value) {
  await page.locator('#timeline').evaluate((input, next) => {
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

export async function verifySpiderEmbodiment(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await scrub(page, 0);
  await page.locator('#species-spider').click();
  await page.waitForFunction(() => document.body.dataset.species === 'spider' && document.body.dataset.phase === 'explore');
  const near = Number(await page.locator('canvas').getAttribute('data-near'));
  assert(near < 0.002, `Spider camera near plane stays close to the silk (${near})`);
  assert.equal(await page.locator('#pluck').isVisible(), true, 'Pluck control is available on the web');
  await page.locator('#pluck').click();
  await page.waitForFunction(() => document.body.dataset.pluckEcho === 'weak');
  await scrub(page, 40);
  await page.waitForFunction(() => document.body.dataset.fly === 'caught');
  await page.locator('#pluck').click();
  await page.waitForFunction(() => document.body.dataset.pluckEcho === 'strong');
  const node = await page.evaluate(() => document.body.dataset.spiderNode);
  await page.keyboard.press('KeyW');
  await page.waitForFunction((start) => document.body.dataset.spiderNode !== start, node);
  const caught = await page.locator('canvas').screenshot();
  await page.locator('#rewind').click();
  await page.waitForFunction(() => document.body.dataset.fly === 'waiting' && document.body.dataset.timeline.startsWith('0'));
  return { near, caught };
}
