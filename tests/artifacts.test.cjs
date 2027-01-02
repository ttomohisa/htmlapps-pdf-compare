function expandAboutSource() {
  const script = "$t=[IO.File]::ReadAllText((Join-Path $PWD 'src/index.template.html'));" +
    "$s=& ./scripts/expand-app-info.ps1 -Template $t;" +
    "[Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($s)))";
  const bytes = require('node:child_process').execFileSync('pwsh', ['-NoProfile','-Command',script],
    {cwd: root, encoding:'utf8', maxBuffer: 12 * 1024 * 1024});
  return Buffer.from(bytes, 'base64').toString('utf8');
}

function normalizeAboutBuild(value) {
  return value.replace(/ data-built="\d{4}-\d\d-\d\d \d\d:\d\d UTC" data-revision="(?:[a-f0-9]{40})?"/g, ' data-built="BUILD_TIME" data-revision=""')
    .replace(/(https:\/\/github\.com\/ttomohisa\/htmlapps-pdf-compare)\/tree\/[0-9a-f]{40}(?=["<])/g, '$1')
    .replace(/(<span data-bk-en>Built<\/span><\/dt><dd>)\d{4}-\d\d-\d\d \d\d:\d\d UTC<\/dd>/g, '$1BUILD_TIME</dd>');
}

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {gunzipSync}=require('node:zlib');
const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const appScript=html=>html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const stylesheet=html=>html.match(/<style>([\s\S]*?)<\/style>/)[1];
const data=(html,id)=>html.match(new RegExp(`<script[^>]*id="${id}"[^>]*>([\\s\\S]*?)<\\/script>`))[1];
const source=normalizeAboutBuild(expandAboutSource()).replace(/\r\n/g,'\n');
function templateShape(html){
 html=normalizeAboutBuild(html);
 for(const [id,placeholder] of [['app-config','__APP_CONFIG_JSON__'],['build-manifest','__BUILD_MANIFEST_JSON__'],['embedded-assets','__EMBEDDED_ASSET_BUNDLE_GZIP_BASE64__']]){
  html=html.replace(new RegExp(`(<script[^>]*id="${id}"[^>]*>)[\\s\\S]*?(<\\/script>)`),`$1${placeholder}$2`);
 }
 return html;
}
test('tracked standalone has the current application and styles',()=>{
 const html=read('pdf-compare.html');
 assert.match(html,/data-revision=""/, "The tracked file cannot reference a preceding commit");
 assert.equal(templateShape(html),source);
 assert.equal(appScript(html),appScript(source));assert.equal(stylesheet(html),stylesheet(source));
 assert.deepEqual(JSON.parse(data(html,'app-config')),JSON.parse(read('app.config.json')));
 assert.match(html,/connect-src 'none'/);
});
test('generated standalone and self-extract match the tracked runtime',()=>{
 const html=read('dist/index.html'),tracked=read('pdf-compare.html'),wrapper=read('dist/index.self-extract.html');
 assert.equal(templateShape(html),source);
 assert.equal(appScript(html),appScript(source));assert.equal(stylesheet(html),stylesheet(source));
 assert.deepEqual(JSON.parse(data(html,'app-config')),JSON.parse(data(tracked,'app-config')));
 const bundle=x=>JSON.parse(gunzipSync(Buffer.from(data(x,'embedded-assets'),'base64')).toString('utf8'));
 assert.deepEqual(bundle(html),bundle(tracked));
 assert.equal(gunzipSync(Buffer.from(data(wrapper,'self-extract-payload'),'base64')).toString('utf8').replace(/\r\n/g,'\n'),html);
});

test('Help shows the app license and the PDF.js notices from the pinned package',()=>{
 const expected=JSON.parse(read('dependencies.json')).dependencies.find(d=>d.id==='pdfjs');
 const files=['LICENSE','cmaps/LICENSE','iccs/LICENSE','standard_fonts/LICENSE_FOXIT',
  'standard_fonts/LICENSE_LIBERATION','wasm/LICENSE_JBIG2','wasm/LICENSE_OPENJPEG',
  'wasm/LICENSE_PDFJS_JBIG2','wasm/LICENSE_PDFJS_OPENJPEG','wasm/LICENSE_PDFJS_QCMS','wasm/LICENSE_PDFJS_QUICKJS','wasm/LICENSE_QCMS','wasm/LICENSE_QUICKJS'];
 for(const name of ['pdf-compare.html','dist/index.html']){
  const manifest=JSON.parse(data(read(name),'build-manifest'));
  assert.equal(manifest.app.licenseText.replace(/\r\n/g,'\n'),read('LICENSE'));
  const pdfjs=manifest.dependencies.find(d=>d.id==='pdfjs');
  assert.equal(pdfjs.version,expected.version);
  assert.deepEqual(pdfjs.notices.map(n=>n.path).sort(),files);
  for(const notice of pdfjs.notices){
   const sourcePath='.cache/'+expected.package+'-'+expected.version+'/extracted/package/'+notice.path;
   assert.equal(notice.text.replace(/\r\n/g,'\n'),read(sourcePath),name+': '+notice.path);
  }
 }
});
