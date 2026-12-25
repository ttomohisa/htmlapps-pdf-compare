// Source/release contracts; native geometry is checked separately in browser QA.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'app.config.json'), 'utf8'));
const targets = process.argv.includes('--source-only') ? ['src/index.template.html'] :
  ['src/index.template.html', 'dist/index.html', 'dist/index.self-extract.html', 'pdf-compare.html'];
for (const target of targets) {
  let html = fs.readFileSync(path.join(root, target), 'utf8');
  if (target.includes('self-extract') && !html.includes('class="brand-name"')) {
    const payload = html.match(/<script\b[^>]*id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/)?.[1]
      || html.match(/['"](H4sI[A-Za-z0-9+/=]+)['"]/)?.[1];
    assert.ok(payload, target + ': gzip payload exists');
    html = zlib.gunzipSync(Buffer.from(payload.trim(), 'base64')).toString('utf8');
  }
  const help = html.match(/<button\b[^>]*id="help"[^>]*>([\s\S]*?)<\/button>/)?.[1];
  assert.ok(help, target + ': Help control exists');
  assert.match(help, /M12 17h\.01/, target + ': question-mark dot geometry');
  assert.match(help, /<svg\b[^>]*stroke-linecap="round"/, target + ': Help dot has round caps');
  const header = html.match(/<header>([\s\S]*?)<\/header>/)[1];
  assert.doesNotMatch(header, /id="version"|class="badge"|v\d+\.\d+\.\d+/, target + ': no header version');
  assert.doesNotMatch(html, /data-i18n="introTitle"/, target + ': no second title');
  assert.match(html, /<details data-bk-about class="build-details">[\s\S]*?class="about-icon"[\s\S]*?id="buildVersion"[\s\S]*?id="builtAt"/, target + ': app details in Help');
  assert.match(html, /<footer data-bk-footer>[\s\S]*?id="footerVersion"[\s\S]*?MIT License/, target + ': footer source');
  assert.ok(html.includes('href="https://github.com/' + config.repository.owner + '/' + config.repository.name + '"'), target + ': repository link');
  const local = html.match(/<div class="local">([\s\S]*?)<\/div>/)[1];
  assert.match(local, /M12 3 5 6v5/, target + ': local-processing badge uses the shared shield');
  assert.doesNotMatch(local, /<rect/, target + ': old lock is removed');
  console.log('PASS header UI: ' + target);
}
