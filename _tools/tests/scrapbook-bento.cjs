const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    await page.goto(new URL('demo/scrapbook-bento/', process.env.DEMO_BASE || 'http://127.0.0.1:8042/').href);
    const preview = page.locator('scrapbook-preview button').first();
    await preview.click();
    await page.locator('photo-card .photo-trigger').first().click();
    await page.locator('dialog[open] img').first().evaluate(image => image.decode());
    await page.keyboard.press('Escape');
    await page.locator('.bento-back').click();
    await preview.waitFor();
  } finally {
    await browser.close();
  }
})();
