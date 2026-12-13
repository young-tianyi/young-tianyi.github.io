// Run against the static preview server with Node.js, Playwright and Chrome.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const site = process.env.SITE_URL || 'http://127.0.0.1:8000/';
let browser;
before(async () => {
  browser = process.env.BROWSER === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); });

async function openPage(t, reducedMotion = 'no-preference') {
  const page = await browser.newPage({ reducedMotion, viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  page.setDefaultTimeout(10000);
  return page;
}

// Count real ink on the left or right side, not just animation events.
function inkInRegion([left, width]) {
  const canvas = document.querySelector('h1 canvas.ink');
  if (!canvas) return 0;
  const pixels = canvas.getContext('2d').getImageData(left, 0, width, canvas.height).data;
  let filled = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] > 128) filled++;
  }
  return filled;
}

async function checkFinished(page) {
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-intro'));
  assert.equal(await page.locator('h1 .ink').count(), 0);
  assert.equal(await page.locator('h1 .signature').evaluate(el => getComputedStyle(el).opacity), '1');
}

test('a stalled cover still shows successive strokes and a crisp final name', async t => {
  const page = await openPage(t);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/horizon.*', async route => {
    await gate;
    await route.continue();
  });
  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(inkInRegion, [0, 760]);
  assert.equal(await page.evaluate(inkInRegion, [820, 760]), 0);
  assert.equal(await page.locator('#landscape').evaluate(el => el.complete), false);
  release();
  await page.waitForFunction(inkInRegion, [1200, 380]);
  await checkFinished(page);
  await page.click('#replay-signature');
  await page.waitForFunction(inkInRegion, [0, 760]);
  await checkFinished(page);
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
  assert.equal(await page.locator('h1 .ink').count(), 0);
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

test('a visit to About saves the handwriting for the first visible trip home', async t => {
  const page = await openPage(t);
  await page.route('https://api.github.com/**', route => route.abort());
  await page.goto(site + '#about');
  await page.waitForFunction(() => location.hash === '#about' && scrollY > 300);
  assert.equal(await page.locator('h1 .ink').count(), 0);
  await page.click('.logo');
  await page.waitForFunction(inkInRegion, [0, 760]);
  await page.evaluate(() => document.querySelector('#about').scrollIntoView({ behavior: 'instant' }));
  await page.waitForSelector('html[data-intro=paused]');
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(inkInRegion, [1200, 380]);
  await checkFinished(page);

  await page.evaluate(() => document.querySelector('#about').scrollIntoView({ behavior: 'instant' }));
  await page.click('.logo');
  await page.waitForFunction(() => scrollY === 0);
  await checkFinished(page);
});

test('failed drawing keeps the inline name', async t => {
  const page = await openPage(t);
  await page.addInitScript(() => {
    CanvasRenderingContext2D.prototype.stroke = () => { throw new Error('forced error'); };
  });
  await page.goto(site);
  await checkFinished(page);
  assert.equal(await page.getByRole('heading', { name: 'Tianyi Yang' }).count(), 1);
});

test('only featured papers highlight their venue and wrapped title', async t => {
  const page = await openPage(t, 'reduce');
  await page.route('https://api.github.com/**', route => route.abort());
  await page.goto(site + '#publications');
  await page.evaluate(() => document.fonts.ready);
  const paper = page.locator('.publication.featured').first();
  const appearance = () => paper.evaluate(article => {
    const title = article.querySelector('.papertitle');
    const venue = getComputedStyle(article.querySelector('.venue'));
    return {
      lines: title.getClientRects().length,
      highlight: getComputedStyle(title).backgroundImage,
      badge: venue.backgroundColor,
      text: venue.color,
    };
  });
  const style = await appearance();
  assert.ok(style.lines > 1);
  assert.match(style.highlight, /linear-gradient/);
  assert.equal(style.badge, 'rgb(255, 235, 220)');
  assert.equal(style.text, 'rgb(163, 65, 20)');
  await page.click('[data-lang=zh]');
  const translated = await appearance();
  assert.equal(translated.badge, style.badge);
  assert.equal(translated.text, style.text);
  assert.equal(translated.highlight, style.highlight);
  const regular = page.locator('.publication:not(.featured) .papertitle');
  assert.ok(await regular.evaluateAll(titles =>
    titles.every(title => getComputedStyle(title).backgroundImage === 'none')));
});
