'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const evidence = path.resolve('test-results/mobile-label');
const config = require('../app.config.json');
const root = path.resolve(__dirname, '..');

async function verifyPage(page, language, width, label) {
  const at = selector => page.locator(selector);
  const desktop = width > 760;
  const ja = language === 'ja';
  await page.goto(pathToFileURL(path.join(root, 'dist/index.html')).href);
  await at('#lang').waitFor();
  if (await at('html').getAttribute('lang') !== language) await at('#lang').click();
  assert.equal(await at('#help svg path').last().evaluate(el => getComputedStyle(el).strokeLinecap), 'round');
  assert.equal(await at('header #version, header .badge, .intro h2').count(), 0, label + ': no extra title/version');
  assert.equal(await at('.brand-title').innerText(), ja ? config.nameJa : config.name);
  assert.ok(await at('.brand-name').evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 &&
      r.left >= 0 && r.right < document.querySelector('#lang').getBoundingClientRect().left;
  }), label + ': no clipping');
  assert.equal(await at('.local svg path').first().getAttribute('d'), 'M12 3 5 6v5c0 4.6 2.8 8 7 10 4.2-2 7-5.4 7-10V6z');
  const badge = at('[data-i18n="localOnly"]');
  assert.equal(await badge.innerText(), ja ? '完全ローカル処理' : 'Fully local processing');
  assert.equal(await badge.isVisible(), desktop, label + ': local badge');
  assert.equal(await at('.drop-sub:visible').count(), desktop ? 2 : 0, label + ': desktop-only drop instructions');
  assert.equal(await at('footer').count(), 1);
  assert.equal(await at('footer').isVisible(), page.viewportSize().width > 820);
  assert.equal(await at('#footerVersion').textContent(), 'v' + config.version);
  assert.match(await at('footer').textContent(), /MIT License/);
  assert.equal(await at('footer a').getAttribute('href'), 'https://github.com/' + config.repository.owner + '/' + config.repository.name);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (width !== 393) await page.screenshot({path:path.join(evidence, label + '.png')});

  await at('#help').click();
  const about = at('#helpDialog .dialog-body > :last-child');
  assert.equal(await about.getAttribute('class'), 'build-details');
  assert.equal(await about.locator('summary').first().innerText(), ja ? 'アプリ情報' : 'About this app');
  await about.locator('summary').first().click();
  assert.equal(await at('#buildVersion').innerText(), 'v' + config.version);
  const stamp = await at('#build-manifest').evaluate(el => JSON.parse(el.textContent).generatedAtUtc);
  assert.equal(await at('#builtAt').innerText(), new Date(stamp).toISOString().slice(0,16).replace('T',' ') + ' UTC');
  for (const [id, content] of [['appLicenseText', 'Tomohisa Takagi'], ['pdfjsLicenseText', 'LICENSE_LIBERATION']]) {
    const summary = at('#' + id).locator('..').locator('summary');
    await summary.click();
    assert.ok(await at('#' + id).isVisible());
    assert.ok((await at('#' + id).innerText()).includes(content));
    await summary.click();
  }
  assert.ok(await at('#helpDialog .dialog-body').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.keyboard.press('Escape');
  assert.equal(await at('#helpDialog').isVisible(), false);
  await at('#help').click();
  await at('#helpDialog .dialog-close').click();
  assert.equal(await at('#helpDialog').isVisible(), false);
  await at('#help').click();
  await page.mouse.click(2,2);
  assert.equal(await at('#helpDialog').isVisible(), false);

  // A real comparison catches sticky controls blocking short screens and lost change styles.
  await at('#oldInput').setInputFiles(path.join(root,'assets/comparison-before.pdf'));
  assert.ok(await at('#oldSub').isVisible(), label + ': show selected file details on mobile');
  await at('#newInput').setInputFiles(path.join(root,'assets/comparison-after.pdf'));
  await at('#stage canvas').first().waitFor();
  assert.equal(await at('#changed').textContent(), '1');
  await at('.text summary').click();
  for (const [cls, value, decoration] of [['diff-add','750','underline'],['diff-del','600','line-through']]) {
    const change = at('#textDiff .' + cls).filter({hasText:value}).first();
    assert.ok(await change.isVisible(), label + ': changed price');
    assert.equal(await change.evaluate(el => getComputedStyle(el).textDecorationLine), decoration);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function main() {
  fs.mkdirSync(evidence, {recursive:true});
  const browser = await chromium.launch();
  try {
    for (const language of ['ja', 'en']) for (const [width, height] of [[1360,900],[320,568],[360,640],[390,844],[393,252]]) {
      const context = await browser.newContext({viewport:{width,height},locale:language,reducedMotion:'reduce'});
      const page = await context.newPage();
      const errors = [], requests = [];
      const label = language + '-' + width + 'x' + height;
      page.setDefaultTimeout(12000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => {if (m.type() === 'error') errors.push(m.text());});
      page.on('request', r => {if (/^https?:/.test(r.url())) requests.push(r.url());});
      try {
        await verifyPage(page, language, width, label);
        assert.deepEqual(errors, [], label + ': runtime errors');
        assert.deepEqual(requests, [], label + ': external requests');
        console.log('PASS ' + label);
      } catch (error) {
        await page.screenshot({path:path.join(evidence, 'failure-' + label + '.png')}).catch(()=>{});
        throw error;
      } finally {await context.close();}
    }
  } finally {await browser.close();}
}
main().catch(error => {console.error(error);process.exitCode=1;});
