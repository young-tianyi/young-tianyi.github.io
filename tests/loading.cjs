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
  const repoCount = await page.locator('[data-github-repo]').count();
  assert.ok(repoCount > 0);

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
  assert.equal(counts, repoCount);
  await page.reload();
  await page.locator('#publications').scrollIntoViewIfNeeded();
  await page.waitForFunction(refreshed);
  assert.equal(counts, repoCount);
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

test('the mobile Projects menu and both DC-SLAM news links work in either language', async t => {
  const page = await openPage(t, 'reduce');
  await page.route('https://api.github.com/**', route => route.abort());
  await page.goto(site + '#news');
  const project = 'https://depthcore-intelligence.github.io/dc-slam/';
  const news = page.locator('#news li').filter({ hasText: 'DC-SLAM' });
  for (const lang of ['en', 'zh']) {
    await page.click(`[data-lang="${lang}"]`);
    assert.equal(await news.getByText('DC-SLAM', { exact: true }).getAttribute('href'), project);
    assert.equal(await news.getByText('LaMAria', { exact: true }).getAttribute('href'),
      'https://lamaria.ethz.ch/leaderboard?in=mono');
    await page.click('#menu');
    await page.click('nav a[href="#projects"]');
    await page.waitForSelector('nav a[href="#projects"][aria-current]', { state: 'attached' });
    assert.equal(await page.locator('#menu').getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('#projects-title').innerText(), lang === 'zh' ? '精选项目' : 'Selected projects');
    assert.equal(await page.locator('#dc-slam video').getAttribute('src'), null);
    const coverLink = await page.locator('#dc-slam .project-cover').evaluate(cover => {
      const box = cover.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('a')?.href;
    });
    assert.equal(coverLink, project);
  }
});

test('the courtyard clip loads only on entry, pauses off screen and respects manual pause', async t => {
  const page = await openPage(t);
  await page.route('https://api.github.com/**', route => route.abort());
  const requests = new Set();
  page.on('request', request => {
    if (request.url().endsWith('.mp4')) requests.add(request.url());
  });
  await page.goto(site);
  const clip = page.locator('#dc-slam video');
  assert.equal(await clip.getAttribute('src'), null);
  assert.equal(requests.size, 0);
  const jump = id => page.evaluate(id => {
    document.getElementById(id).scrollIntoView({ behavior: 'instant' });
  }, id);
  await jump('projects');
  await page.waitForFunction(() => document.querySelector('#dc-slam video').currentTime > .1);
  assert.deepEqual([...requests], [new URL('assets/dc-slam-courtyard-sm.mp4', site).href]);
  await page.click('[data-lang=zh]');
  assert.ok(await clip.evaluate(video => video.getBoundingClientRect().top > 0));
  await jump('news');
  await page.waitForFunction(() => document.querySelector('#dc-slam video').paused);
  await jump('projects');
  await page.getByRole('button', { name: '暂停 DC-SLAM 预览' }).click();
  await jump('news');
  await page.waitForSelector('nav a[href="#news"][aria-current]', { state: 'attached' });
  await jump('projects');
  await page.waitForSelector('nav a[href="#projects"][aria-current]', { state: 'attached' });
  assert.ok(await clip.evaluate(video => video.paused));
});

test('only featured papers highlight their venue and wrapped title', async t => {
  const page = await openPage(t, 'reduce');
  await page.route('https://api.github.com/**', route => route.abort());
  await page.goto(site + '#publications');
  await page.evaluate(() => document.fonts.ready);
  const paper = page.locator('#drive3r');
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

test('Drive3R follows RSS and DriveVerse keeps its preprint citation and regular style', async t => {
  const page = await openPage(t, 'reduce');
  await page.route('https://api.github.com/**', route => route.abort());
  await page.goto(site + '#publications');
  const entries = await page.locator('#omninavbench, #drive3r, #driveverse').evaluateAll(papers =>
    papers.map(paper => [paper.id, paper.querySelector('.venue').textContent, paper.classList.contains('featured')]));
  assert.deepEqual(entries, [
    ['omninavbench', 'RSS 2026', true],
    ['drive3r', 'ICLR 2027', true],
    ['driveverse', 'arXiv 2026', false],
  ]);
  await page.click('[data-bib="drive3r"]');
  const citation = page.locator('#citation-text');
  assert.match(await citation.innerText(), /@inproceedings[\s\S]*International Conference on Learning Representations[\s\S]*year = \{2027\}/);
  await page.click('#close-dialog');
  await page.click('[data-lang=zh]');
  await page.click('[data-bib="driveverse"]');
  assert.match(await citation.innerText(), /@article\{yang2026driveverse,[\s\S]*arXiv:2612\.17071/);
});
