const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../../assets/scrapbook-bentos/volunteer-experience.json');
const base = process.env.DEMO_BASE || 'http://127.0.0.1:8042/';
const output = process.env.SCREENSHOTS || '/private/tmp/photocard-qa/bento';
const viewports = [[1920,1080],[1440,900],[1280,800],[1024,768],[820,1180],
  [768,1024],[430,932],[390,844],[375,667],[320,568]];
const areas = Object.keys(config.tiles);
const books = areas.map(area => require('../../assets/scrapbooks/' + config.tiles[area].scrapbookId + '.json'));
fs.mkdirSync(output, { recursive: true });

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await Promise.all(document.getAnimations().filter(a => a.animationName?.startsWith('bento-'))
      .map(a => a.finished));
  });
}

async function checkGrid(page, width) {
  await page.locator('#width').evaluate((input, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }, width);
  await settle(page);
  const grid = page.locator('.bento-overview');
  const size = (await grid.boundingBox()).width;
  const limit = size >= 605 ? 3 : size >= 371 ? 2 : 1;
  const expected = areas.map((area, i) => {
    const count = ['research','leadership'].includes(area) ? Math.min(2, limit) : limit;
    return (config.tiles[area].previewPhotoCards ?? books[i].photoCards ?? []).slice(0, count);
  });
  await page.waitForFunction(n => {
    const images = [...document.querySelectorAll('scrapbook-preview img:not([hidden])')];
    return images.length === n && images.every(img => img.naturalWidth);
  }, expected.flat().length);
  const result = await grid.evaluate((grid, areas) => {
    const rect = grid.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(grid).gap);
    const step = (rect.width + gap) / 3;
    if (rect.width !== rect.height || document.documentElement.scrollWidth > innerWidth) throw Error('Page geometry');
    const cells = { operations:[0,0,2,1], research:[2,0,1,2], leadership:[0,1,1,2],
      roles:[1,1,1,1], events:[1,2,2,1] };
    for (const [name, coords] of Object.entries(cells)) {
      const tile = grid.querySelector('.bento-' + name);
      const box = tile.getBoundingClientRect();
      const actual = [box.left-rect.left, box.top-rect.top, box.width+gap, box.height+gap];
      if (actual.some((v,i) => Math.abs(v - coords[i]*step) > 1)) throw Error(name + ' placement');
      for (const el of [tile,...tile.querySelectorAll('*:not([hidden])')]) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (r.left < box.left-1 || r.top < box.top-1 || r.right > box.right+1 || r.bottom > box.bottom+1 ||
            el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+1) {
          throw Error(name + ' overflow at ' + rect.width + ' on ' + el.tagName);
        }
      }
    }
    return areas.map(area => {
      const button = grid.querySelector('.bento-' + area + ' button');
      const title = button.firstElementChild.getBoundingClientRect();
      const icon = button.querySelector('.expand-indicator').getBoundingClientRect();
      if (button.offsetWidth < 44 || button.offsetHeight < 44 || !icon.width || icon.top < title.bottom ||
          button.querySelector('a,button,photo-card')) throw Error(area + ' target');
      return [...button.querySelectorAll('img:not([hidden])')].map(img => {
        if (getComputedStyle(img).objectFit !== 'cover' || img.getBoundingClientRect().top < title.bottom) {
          throw Error(area + ' image');
        }
        return img.src.split('/').at(-2);
      });
    });
  }, areas);
  assert.deepEqual(result, expected);
  assert.equal(size, Math.min(width, Number(await page.locator('#width').getAttribute('max'))));
}

async function openBook(host, index, keyboard = true) {
  const book = books[index];
  const button = host.locator('.bento-' + areas[index] + ' button');
  const width = (await host.boundingBox()).width;
  if (keyboard) await button.press('Enter');
  else await button.click();
  const full = host.locator('photo-scrapbook');
  await full.locator('[data-scrapbook="' + book.id + '"]').waitFor();
  assert(await host.locator('.bento-back').evaluate(el => el === document.activeElement));
  assert(await host.locator('.bento-overview').isHidden());
  assert.equal(await full.locator('h2').textContent(), book.title);
  assert.deepEqual(await full.locator('li').allTextContents(), book.bullets);
  await full.locator('photo-card img').nth(book.photoCards.length - 1).waitFor();
  await full.evaluate(el => Promise.all([...el.querySelectorAll('img')].map(img => img.decode())));
  await settle(host.page());
  const box = await full.boundingBox();
  assert.equal(box.width, width);
  assert(box.height > width);
  assert(await full.evaluate(el => el.scrollWidth === el.clientWidth && document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(await full.locator('photo-card').evaluateAll(cards =>
    cards.map(card => card.getAttribute('src').split('/').at(-2))), book.photoCards);
}

async function closeBook(host, index) {
  await host.locator('.bento-back').press('Space');
  await host.locator('.bento-overview').waitFor();
  await settle(host.page());
  assert.equal(await host.locator('photo-scrapbook').count(), 0);
  assert(await host.locator('.bento-' + areas[index] + ' button').evaluate(el => el === document.activeElement));
}

async function run(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (['warning','error'].includes(msg.type())) errors.push(msg.text()); });
  page.on('requestfailed', req => errors.push(req.url() + ' ' + req.failure().errorText));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  await page.addInitScript(() => {
    window.motions = [];
    document.addEventListener('animationstart', event => motions.push(event.animationName));
  });
  await page.goto(new URL('demo/scrapbook-bento/', base).href);
  const host = page.locator('scrapbook-bento').first();
  await host.locator('scrapbook-preview button').nth(3).waitFor();
  assert.deepEqual(await host.locator('.bento-roles li').allTextContents(), config.roles);
  for (const [i, area] of areas.entries()) {
    assert.equal(await host.locator('.bento-' + area + ' button').textContent(), books[i].title);
  }
  for (const size of [1200,240,288,370,371,480,481,604,605,640,864]) await checkGrid(page, size);

  for (const [i,[width,height]] of viewports.entries()) {
    const name = width + 'x' + height;
    const reduced = i % 2 === 0;
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.setViewportSize({ width, height });
    await settle(page);
    await checkGrid(page, 864);
    await page.evaluate(() => scrollTo(0,0));
    await host.screenshot({ path: path.join(output, name + '-overview.png') });
    const index = i % books.length;
    const button = host.locator('.bento-' + areas[index] + ' button');
    assert.equal(await button.locator('.expand-indicator').evaluate(el =>
      getComputedStyle(el,'::before').animationName), reduced ? 'none' : 'expand-pulse');
    await button.focus();
    const before = await page.evaluate(() => { motions.length = 0; return scrollY; });
    await openBook(host, index, i !== 1);
    await host.screenshot({ path: path.join(output, name + '-expanded.png') });
    if (areas[index] === 'events') {
      const first = host.locator('photo-card').first();
      assert(await first.locator('figcaption').isVisible());
      await first.locator('.photo-trigger').press('Enter');
      const dialog = page.locator('dialog[open]');
      await dialog.locator('svg').waitFor();
      assert(await dialog.locator('.photo-instagram').isVisible());
      const label = await dialog.getAttribute('aria-label');
      await page.keyboard.press('ArrowRight');
      assert.notEqual(await dialog.getAttribute('aria-label'), label);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
    }
    await closeBook(host, index);
    const animations = await page.evaluate(() => [...new Set(motions.filter(n => n.startsWith('bento-')))].sort());
    assert.deepEqual(animations, reduced ? [] : ['bento-close','bento-enter','bento-leave','bento-recede','bento-return']);
    assert(Math.abs(await page.evaluate(() => scrollY) - before) < 2, name + ' scroll');
    console.log(name, books[index].id, reduced ? 'reduced' : 'normal');
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await host.evaluate(el => el.after(el.cloneNode(false)));
  const second = page.locator('scrapbook-bento').nth(1);
  await second.locator('scrapbook-preview button').nth(3).waitFor();
  await host.locator('.bento-operations button').focus();
  await page.keyboard.press('Tab');
  assert(await host.locator('.bento-research button').evaluate(el => el === document.activeElement));
  await openBook(host, 3);
  assert(await second.locator('.bento-overview').isVisible());
  await openBook(second, 0);
  assert(await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
    return new Set(ids).size === ids.length;
  }));
  await closeBook(second, 0);
  assert(await host.locator('photo-scrapbook').isVisible());
  await closeBook(host, 3);
  assert.deepEqual(errors, []);
  console.log('Passed. Screenshots in', output);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await run(await browser.newPage({ viewport: { width: 1440, height: 900 } }));
  } finally {
    await browser.close();
  }
})();
