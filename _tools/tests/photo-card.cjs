const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const base = process.env.DEMO_BASE || 'http://127.0.0.1:8042/';
const output = process.env.SCREENSHOTS || '/private/tmp/photocard-qa/screenshots';
fs.mkdirSync(output, { recursive: true });
const errors = [];
const monitor = page => {
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  page.on('requestfailed', r => errors.push(r.url() + ' ' + r.failure().errorText));
};
const shot = (page, name, fullPage = false) => page.screenshot({
  path: path.join(output, name + '.png'), fullPage, animations: 'disabled',
});

async function checkPhoto(root, data) {
  await root.locator('img').evaluate(img => img.decode());
  const metrics = await root.evaluate(el => {
    const img = el.querySelector('img');
    const b = img.getBoundingClientRect();
    const svg = el.querySelector('svg');
    const e = svg?.querySelector('ellipse').getBoundingClientRect();
    return {
      aspectError: Math.abs(b.width - b.height * img.naturalWidth / img.naturalHeight),
      circle: e && [(e.x + e.width/2 - b.x)/b.width, (e.y + e.height/2 - b.y)/b.height,
        e.width/2/b.width, e.height/2/b.height],
      arrow: !!svg?.querySelector('path'),
      color: svg?.getAttribute('stroke'), weight: svg?.getAttribute('stroke-width'),
    };
  });
  assert(metrics.aspectError < 1);
  const a = data.annotation;
  if (!a) return assert.equal(metrics.circle, undefined);
  for (const [i,key] of ['cx','cy','rx','ry'].entries()) {
    assert(Math.abs(metrics.circle[i] - a.circle[key]) < .001, key);
  }
  assert.equal(metrics.arrow, !!a.showArrow);
  assert.equal(metrics.color, a.color || '#fff16b');
  assert.equal(+metrics.weight, a.strokeWidth || 3);
}

async function demo(browser, name, width, height) {
  const page = await browser.newPage({viewport:{width,height}});
  monitor(page);
  const links = [];
  await page.context().route('https://www.instagram.com/**', route => {
    links.push(route.request().url());
    return route.fulfill({contentType:'text/html', body:'test destination'});
  });
  await page.goto(base + 'demo/photo-cards/');
  const cards = page.locator('photo-card');
  const modal = page.locator('dialog');
  await cards.nth(2).locator('img').waitFor();
  assert.equal(await cards.count(),3);
  const data = await cards.evaluateAll(nodes => Promise.all(nodes.map(async node =>
    (await fetch(node.getAttribute('src'))).json())));
  for (let i=0;i<3;i++) await checkPhoto(cards.nth(i),data[i]);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const animation = () => page.locator('.expand-indicator').first().evaluate(el =>
    getComputedStyle(el,'::before').animationName);
  assert.equal(await animation(),'expand-pulse');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await animation(),'none');
  await shot(page,name,true);
  const first = cards.first().locator('button');
  await first.focus();
  await page.keyboard.press('Enter');
  await modal.waitFor();
  assert(await modal.locator('.photo-close').evaluate(el => el === document.activeElement));
  assert(await page.evaluate(() => getComputedStyle(document.body).overflow === 'hidden'));
  for (let i=0;i<3;i++) {
    await checkPhoto(modal,data[i]);
    assert.deepEqual(await modal.locator('p').allTextContents(),[data[i].caption.long || data[i].caption.short]);
    assert.equal(await modal.locator('a').count(),i===1?1:0);
    if (i===1) {
      await shot(page,name+'-lightbox');
      await page.keyboard.press('Tab');
      assert(await modal.locator('a').evaluate(el=>el===document.activeElement));
    }
    await page.keyboard.press('ArrowRight');
  }
  await checkPhoto(modal,data[0]);
  await page.keyboard.press('ArrowLeft');
  await checkPhoto(modal,data[2]);
  await page.keyboard.press('Escape');
  await modal.waitFor({state:'detached'});
  assert(await first.evaluate(el=>el===document.activeElement));
  assert(await page.evaluate(() => getComputedStyle(document.body).overflow !== 'hidden'));
  // Exercise optional fields and carousel parameters without modifying the fixtures.
  const sample = {...data[1],instagramUrl:data[1].instagramUrl+'?img_index=3&test=1'};
  delete sample.caption;
  delete sample.annotation;
  sample.image = new URL('photo.png',new URL(await cards.nth(1).getAttribute('src'),page.url())).href;
  await cards.nth(1).evaluate((el,json)=>el.setAttribute('src',URL.createObjectURL(new Blob([JSON.stringify(json)]))),sample);
  for (const root of [cards.nth(1),modal]) {
    if (root===modal) {
      await cards.nth(1).locator('button').click();
      await modal.waitFor();
      assert.equal(await modal.locator('p').count(),0);
    }
    const anchor = root.locator('a');
    assert.equal(await anchor.getAttribute('rel'),'noopener noreferrer');
    const popup = page.waitForEvent('popup');
    await anchor.click();
    const tab = await popup;
    await tab.waitForLoadState();
    assert.equal(links.at(-1),sample.instagramUrl);
    await tab.close();
    assert.equal(await modal.count(),root===modal?1:0);
  }
  await modal.locator('button').click();
  await modal.waitFor({state:'detached'});
  await first.click();
  await page.mouse.click(1,1);
  await modal.waitFor({state:'detached'});
  await page.close();
  console.log(name,'passed');
}

async function editor(browser) {
  const page = await browser.newPage({viewport:{width:1280,height:1024}});
  monitor(page);
  await page.goto('http://127.0.0.1:8042/_tools/photo-card/');
  const dir = 'assets/photocards/biofest_fa24/';
  const json = dir+'biofest_fa24.json';
  const input = JSON.parse(fs.readFileSync(json,'utf8'));
  await page.setInputFiles('#file',dir+input.image);
  await page.waitForSelector('#stage');
  await page.setInputFiles('#json',json);
  await page.waitForSelector('#stage svg');
  const read = async () => JSON.parse(await page.textContent('#output'));
  assert.deepEqual(await read(),input);
  await checkPhoto(page.locator('#stage'),input);
  await shot(page,'editor',true);
  await page.click('#preview');
  await checkPhoto(page.locator('photo-card'),input);
  await page.click('.photo-trigger');
  await checkPhoto(page.locator('dialog'),input);
  await page.keyboard.press('Escape');
  await page.click('#edit');
  await page.click('#remove');
  const b = await page.locator('#image').boundingBox();
  async function drag(x,y,u,v) {
    await page.mouse.move(b.x+b.width*x,b.y+b.height*y);
    await page.mouse.down();
    await page.mouse.move(b.x+b.width*u,b.y+b.height*v,{steps:5});
    await page.mouse.up();
  }
  await drag(.2,.2,.6,.6);
  await drag(.4,.4,.5,.5);
  await drag(.7,.5,.75,.5);
  await drag(.5,.7,.5,.65);
  const edited = await read();
  assert.deepEqual(edited.annotation.circle,{cx:.5,cy:.5,rx:.25,ry:.15});
  // Real file handles in private browser storage keep the repository untouched.
  await page.evaluate(() => {
    window.showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getDirectoryHandle('photocards',{create:true});
    };
  });
  await page.click('#save');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Saved '));
  // A successful export must let New card clear without a prompt.
  const prompts = [];
  page.on('dialog', async dialog => {
    prompts.push(dialog.message());
    await dialog.dismiss();
  });
  await page.click('#newCard');
  assert.equal(prompts.length,0);
  assert.equal((await read()).id,'');
  await page.setInputFiles('#file',dir+input.image);
  await page.waitForSelector('#stage');
  await page.evaluate(async id=>{
    const root = await navigator.storage.getDirectory();
    const dir = await (await root.getDirectoryHandle('photocards')).getDirectoryHandle(id);
    const file = await (await dir.getFileHandle(id+'.json')).getFile();
    const dt = new DataTransfer();
    dt.items.add(file);
    const picker = document.querySelector('#json');
    picker.files = dt.files;
    picker.dispatchEvent(new Event('change'));
  },input.id);
  await page.waitForSelector('#stage svg');
  assert.deepEqual(await read(),edited);
  await page.setViewportSize({width:390,height:844});
  await checkPhoto(page.locator('#stage'),edited);
  await page.fill('#rx','0.17');
  await page.locator('#rx').blur();
  await page.click('#newCard');
  assert.match(prompts.pop(), /unsaved changes/);
  await page.fill('#rx',String(edited.annotation.circle.rx));
  await page.locator('#rx').blur();
  await page.fill('#short','Unsaved caption');
  await page.click('#save');
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='Export canceled');
  assert.match(prompts.pop(), /Replace the existing/);
  await page.click('#newCard');
  assert.match(prompts.pop(), /unsaved changes/);
  assert.equal((await read()).caption.short,'Unsaved caption');
  await page.fill('#short',edited.caption.short);
  await page.click('#arrow');
  await page.click('#newCard');
  assert.match(prompts.pop(), /unsaved changes/);
  await page.click('#arrow');
  await page.click('#newCard');
  assert.equal(prompts.length,0);
  assert.equal((await read()).id,'');
  await page.close();
  console.log('Editor and JSON round trip passed');
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    await demo(browser,'desktop',1440,1000);
    await demo(browser,'tablet',768,1024);
    await demo(browser,'mobile',390,844);
    await editor(browser);
    assert.deepEqual(errors,[]);
    console.log('No console errors, broken URLs or failed requests');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error,errors);process.exitCode=1;});
