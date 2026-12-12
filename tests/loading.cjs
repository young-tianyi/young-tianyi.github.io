// Run against the static preview server with Node.js, Playwright and Chrome.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const site = process.env.SITE_URL || 'http://127.0.0.1:8000/';
let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(async () => { await browser?.close(); });

async function openPage(t, reducedMotion = 'no-preference') {
  const page = await browser.newPage({ reducedMotion, viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    window.strokes = [];
    document.addEventListener('animationstart', event => {
      if (event.animationName === 'write') window.strokes.push(event.target.parentElement.id);
    });
  });
  return page;
}

test('a stalled cover cannot block the signature or cause a second play', async t => {
  const page = await openPage(t);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/horizon.*', async route => {
    await gate;
    await route.continue();
  });
  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.strokes.length > 0);
  assert.equal(await page.locator('#landscape').evaluate(el => el.complete), false);
  release();
  await page.waitForLoadState('load');
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'));
  const strokes = await page.evaluate(() => window.strokes);
  assert.equal(strokes.length, 13);
  assert.equal(new Set(strokes).size, 13);
  assert.equal(strokes[0], 'pen-T-bar');
  assert.equal(strokes.at(-1), 'pen-g');
  assert.ok(await page.locator('.signature').isVisible());
});

test('defer auxiliary requests, cancel pending views and reuse downloaded data', async t => {
  const page = await openPage(t, 'reduce');
  let counts = 0;
  let maps = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('https://api.github.com/**', route => {
    counts++;
    return route.fulfill({ json: { stargazers_count: 919 } });
  });
  await page.route('**/assets/distance.*', async route => {
    maps++;
    await gate;
    await route.continue();
  });
  await page.goto(site);
  await page.waitForSelector('.modes:not([hidden])');
  assert.deepEqual(await page.evaluate(() => window.strokes), []);
  assert.ok(await page.locator('.signature').isVisible());
  assert.equal(maps, 0);
  assert.equal(counts, 0);

  await page.click('[data-view=points]');
  await page.waitForSelector('[data-view=points][aria-busy=true]');
  await page.click('[data-view=scene]');
  release();
  await page.click('[data-view=depth]');
  await page.waitForSelector('[data-view=depth][aria-pressed=true]');
  assert.equal(await page.locator('#visualization').evaluate(el => el.width), 924);
  await page.click('[data-view=points]');
  await page.waitForSelector('[data-view=points][aria-pressed=true]');
  assert.equal(await page.locator('#visualization').evaluate(el => el.width), 1848);
  assert.equal(maps, 1);

  await page.locator('#publications').scrollIntoViewIfNeeded();
  const refreshed = () => Array.from(document.querySelectorAll('.github-stars'))
    .every(el => el.textContent === '★ 919');
  await page.waitForFunction(refreshed);
  assert.equal(counts, 3);
  await page.reload();
  await page.locator('#publications').scrollIntoViewIfNeeded();
  await page.waitForFunction(refreshed);
  assert.equal(counts, 3);
});
