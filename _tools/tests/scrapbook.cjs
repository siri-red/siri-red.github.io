const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.DEMO_BASE || 'http://127.0.0.1:8042/';
const output = process.env.SCREENSHOTS || '/private/tmp/photocard-qa/scrapbooks';
const viewports = [[1920,1080],[1440,900],[1280,800],[1024,768],[820,1180],
  [768,1024],[430,932],[390,844],[375,667],[320,568]];
const widths = [240, 567, 568, 569, 863, 864, 865, 1200];
const configs = ['outreach','conferences','campus','leadership'].map(name =>
  require('../../demo/scrapbooks/' + name + '.json'));
const ids = configs.flatMap(config => config.photoCards ?? []);
const metadata = ids.map(id => require(`../../assets/photocards/${id}/${id}.json`));
fs.mkdirSync(output, { recursive: true });

async function checkLayout(page, name, width) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const result = await page.evaluate(cards => {
    const issues = [];
    const check = (ok, message) => { if (!ok) issues.push(message); };
    for (const el of document.querySelectorAll('html,main,#examples,photo-scrapbook,section,h2,ul,li,.scrapbook-gallery,photo-card,figcaption')) {
      check(el.scrollWidth <= el.clientWidth + 1, 'horizontal overflow ' + el.tagName);
      if (el !== document.documentElement) check(el.scrollHeight <= el.clientHeight + 1, 'vertical overflow ' + el.tagName);
    }
    for (const parent of document.querySelectorAll('#examples,section,ul,.scrapbook-gallery')) {
      const boxes = [...parent.children].map(el => el.getBoundingClientRect());
      boxes.forEach((box, i) => boxes.slice(0, i).forEach(prev => {
        check(box.top >= prev.bottom || (box.top === prev.top && box.left >= prev.right), 'order or overlap');
      }));
    }
    document.querySelectorAll('photo-card').forEach((el, i) => {
      const data = cards[i];
      const img = el.querySelector('img');
      const rect = img.getBoundingClientRect();
      check(rect.width > 0 && Math.abs(rect.width - rect.height * img.naturalWidth / img.naturalHeight) < 1, data.id);
      check(el.querySelector('figcaption')?.textContent === data.caption.short, 'caption ' + data.id);
      check(el.querySelector('figcaption').getBoundingClientRect().top >= rect.bottom, 'caption overlap');
      const link = el.querySelector('a');
      check((link?.href ?? null) === data.instagramUrl, 'link ' + data.id);
      if (link) check(link.offsetWidth >= 44 && link.offsetHeight >= 44 && link.target === '_blank', 'link target');
      const ellipse = el.querySelector('ellipse')?.getBoundingClientRect();
      check(!!ellipse === !!data.annotation, 'annotation ' + data.id);
      if (ellipse) {
        const {cx, cy, rx, ry} = data.annotation.circle;
        check(Math.abs(ellipse.x - rect.x - (cx-rx)*rect.width) < 1 &&
          Math.abs(ellipse.y - rect.y - (cy-ry)*rect.height) < 1 &&
          Math.abs(ellipse.width - 2*rx*rect.width) < 1 &&
          Math.abs(ellipse.height - 2*ry*rect.height) < 1, 'ellipse ' + data.id);
      }
    });
    return {
      issues, width: document.querySelector('#examples').clientWidth,
      books: [...document.querySelectorAll('section')].map(section => ({
        id: section.dataset.scrapbook, title: section.querySelector('h2').textContent,
        bullets: [...section.querySelectorAll('li')].map(li => li.textContent),
        photoCards: [...section.querySelectorAll('photo-card')].map(card =>
          new URL(card.getAttribute('src')).pathname.split('/').at(-2)),
        columns: new Set([...section.querySelectorAll('photo-card')].map(el => el.offsetLeft)).size
      }))
    };
  }, metadata);
  const clip = await page.evaluate(() => ({
    x:0, y:0, width:window.innerWidth, height:document.documentElement.scrollHeight
  }));
  await page.screenshot({path:path.join(output, name + '.png'), clip, fullPage:true});
  assert.equal(result.width, width);
  assert.deepEqual(result.issues, [], name + ' ' + result.issues.join(', '));
  assert.deepEqual(result.books, configs.map(({id,title,bullets=[],photoCards=[]}) => ({
    id,title,bullets,photoCards,columns:Math.min(photoCards.length, width >= 864 ? 3 : width >= 568 ? 2 : 1)
  })));
  console.log(name, width, result.books[0].columns, 'columns');
}

async function interactions(page, name) {
  const first = page.locator('.photo-trigger').first();
  const modal = page.locator('dialog');
  const key = value => page.keyboard.press(value);
  await page.locator('#width').focus();
  await key('Tab');
  assert(await first.evaluate(el => el.matches(':focus')));
  await key('Enter');
  await modal.locator('img').evaluate(img => img.decode());
  await modal.locator('ellipse').waitFor();
  assert.equal(await modal.locator('p').textContent(), metadata[0].caption.long);
  assert.equal(await modal.locator('a').getAttribute('href'), metadata[0].instagramUrl);
  await page.screenshot({path:path.join(output, name + '-modal.png')});
  await key('ArrowLeft');
  assert.equal(await modal.locator('p').textContent(), metadata.at(-1).caption.short);
  await key('ArrowRight');
  await key('Escape');
  await modal.waitFor({state:'detached'});
  assert(await first.evaluate(el => el.matches(':focus')));
  await key('Tab');
  const popup = page.waitForEvent('popup');
  await key('Enter');
  const tab = await popup;
  await tab.waitForLoadState();
  assert.equal(tab.url(), metadata[0].instagramUrl);
  await tab.close();
  await first.click();
  await modal.locator('button').click();
  await modal.waitFor({state:'detached'});
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    page.on('requestfailed', r => errors.push(r.url()));
    await page.context().route('https://www.instagram.com/**', r => r.fulfill({body:'test destination',contentType:'text/html'}));
    await page.route('**/biofest_fa24.json', async route => {
      await new Promise(resolve => setTimeout(resolve, 250));
      await route.continue();
    });
    await page.goto(base + 'demo/scrapbooks/');
    await page.waitForFunction(n => document.images.length === n, ids.length);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(img => img.decode())]));
    for (const [width,height] of viewports) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(() => +document.querySelector('#width').max === document.querySelector('header').clientWidth);
      const name = width + 'x' + height;
      await checkLayout(page, name, await page.evaluate(() => Math.min(document.querySelector('header').clientWidth, 1088)));
      if ([1440,320].includes(width)) await interactions(page, name);
    }
    await page.setViewportSize({width:1440,height:900});
    await page.waitForFunction(() => +document.querySelector('#width').max === 1200);
    for (const width of widths) {
      await page.locator('#width').fill(String(width));
      await checkLayout(page, 'parent-' + width, width);
    }
    assert.deepEqual(errors, []);
    console.log('Passed. Screenshots in', output);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
