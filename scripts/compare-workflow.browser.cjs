'use strict';
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium,firefox,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const bin=(x)=>Buffer.from(x,'ascii');

// Synthetic text/graphics only. No user PDFs and no PDF writer dependency.
function pdf(pages){
 const kids=pages.map((_,i)=>3+2*i);
 const stub=['<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids ['+kids.map(i=>i+' 0 R').join(' ')+'] /Count '+pages.length+' >>'];
 const font=3+pages.length*2;
 for(const [i,p] of pages.entries()){
  const stream='0.10 0.34 0.25 rg\n'+p.map(([x,y,t])=>t
   ? 'BT /F1 24 Tf '+x+' '+y+' Td ('+t+') Tj ET\n'
   : x+' '+y+' 40 18 re f\n').join('');
  stub.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Resources << /Font << /F1 '+font+' 0 R >> >> /Contents '+(kids[i]+1)+' 0 R >>',
   '<< /Length '+bin(stream).length+' >>\nstream\n'+stream+'endstream');
 }
 stub.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
 let out='%PDF-1.4\n',offsets=[];
 for(const [i,s] of stub.entries()){offsets.push(bin(out).length);out+=(i+1)+' 0 obj\n'+s+'\nendobj\n'}
 const xref=bin(out).length;
 return bin(out+'xref\n0 '+(stub.length+1)+'\n0000000000 65535 f \n'
  +offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')
  +'trailer\n<< /Size '+(stub.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
}
const a=[
 [[52,548,'Table of contents for the example document'],[72,315,'Anchored first page']],
 [[52,548,'Itemized estimate and project details'],[40,457,'Price 600 USD'],[40,301,'Approval: lower amount'],[40,100,'Delivery 14 days']],
 [[55,500],[200,233],[100,83]],
 [[34,539,'Final terms'],[54,210,'Example page four complete']]];
const b=[a[0],
 [[52,548,'Itemized estimate and project details'],[40,457,'Price 750 USD'],[40,301,'Approval: higher amount'],[40,100,'Delivery 11 days']],
 [[64,540,'Additional page for the example'],[74,231,'Supplementary item']],
 a[2],a[3]];
const file=(name,pages)=>({name,mimeType:'application/pdf',buffer:pdf(pages)});
function fixture(page,sides=[a,b]){
 return Promise.all([page.locator('#oldInput').setInputFiles(file('before.pdf',sides[0])),
  page.locator('#newInput').setInputFiles(file('after.pdf',sides[1]))]);
}
async function waitForPage(page){
 await page.locator('#stage canvas').first().waitFor();
 await page.locator('#progress').evaluate(el=>new Promise(resolve=>{
  if(!el.classList.contains('show'))resolve();
  else{const ob=new MutationObserver(()=>{if(!el.classList.contains('show')){ob.disconnect();resolve()}});ob.observe(el,{attributes:true,attributeFilter:['class']})}
 }));
}
function csv(buf){return buf.toString('utf8').replace(/^\ufeff/,'').split('\r\n').map(line=>line.slice(1,-1).split('","'))}
const urlOf=(variant)=>pathToFileURL(path.join(root,'dist',variant)).href;
async function dividerPoint(page){
 const point=await page.evaluate(()=>{
  const handle=document.querySelector('#wipeHandle');
  const r=handle.getBoundingClientRect(), x=r.left+r.width/2;
  // A very tall handle can sit behind the sticky toolbar or the bottom page
  // controls. Use a point that really hits the handle in each engine.
  for(let y=Math.min(innerHeight-95,r.bottom-8);y>=Math.max(75,r.top+12);y-=4)
   if(document.elementFromPoint(x,y)===handle)return {x,y};
 });
 assert.ok(point,'the actual drag hit target must be visible');
 return point;
}
async function checkTouch(ctx,page){
 const session=await ctx.newCDPSession(page);
 const slider=page.locator('#wipeHandle');
 const value=()=>slider.getAttribute('aria-valuenow').then(Number);
 const move=async(dx,dy)=>{
  const {x,y}=await dividerPoint(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  for(let i=1;i<=12;i++)await session.send('Input.dispatchTouchEvent',{
   type:'touchMove',touchPoints:[{x:x+dx*i/12,y:y+dy*i/12,id:1}]
  });
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 try{
  await slider.focus();await page.keyboard.press('Home');
  await page.keyboard.press('PageUp');await page.keyboard.press('PageUp');
  await slider.locator('.wipe-grip').scrollIntoViewIfNeeded();
  const y=await page.evaluate(()=>scrollY);
  await move(70,0);
  const horizontal=await value();
  assert.ok(horizontal>29,'horizontal touch moves the line');
  assert.equal(await page.evaluate(()=>scrollY),y);
  await move(0,-105);
  await page.waitForFunction(start=>scrollY>start+25,y);
  assert.equal(await value(),horizontal,'vertical touch scrolls without moving the line');
 }finally{await session.detach()}
}

async function checkPageControls(p,locale){
 const at=selector=>p.locator(selector),ja=locale==='ja';
 const current=at('.page-item[aria-current="page"]');
 assert.equal(await current.count(),1);
 assert.equal(await current.locator('.page-title').textContent(),await at('#viewerTitle').textContent());
 assert.equal(await at('#qualityValue').textContent(),ja?'標準':'Standard');
 assert.match(await at('#metricShift').textContent(),/px$/);

 await at('#help').click();
 const filter=await at('[data-i18n="changedOnly"]').textContent();
 assert.ok((await at('[data-i18n="help2"]').textContent()).includes(filter));
 const keys=await at('[data-i18n="helpKeyboard"]').textContent();
 assert.match(keys,/Tab/);
 assert.match(keys,ja?/左右キー.*スクロール/:/arrow keys to scroll/);
 await p.keyboard.press('Escape');
 await at('#reset').click();
 assert.ok(await p.getByRole('dialog',{name:ja?'比較をやり直しますか？':'Reset this comparison?'}).isVisible());
 await p.keyboard.press('Escape');
 assert.equal(await p.getByLabel(ja?'PDFのパスワード':'PDF password',{exact:true}).getAttribute('id'),'passwordDialog');
 assert.equal(await p.getByLabel(ja?'パスワード':'Password',{exact:true}).getAttribute('id'),'passwordInput');

 await at('[data-mode=side]').click();
 await at('#zoomFit').click();
 assert.equal(await at('#zoomFit').getAttribute('aria-pressed'),'true');
 assert.ok(await at('#canvasArea').evaluate(el=>el.scrollWidth<=el.clientWidth),'both pages fit horizontally');
 if(p.viewportSize().width<761)assert.ok(parseInt(await at('#zoomValue').textContent())<100);
 await at('#zoomReset').click();
 assert.equal(await at('#zoomFit').getAttribute('aria-pressed'),'false');
 assert.equal(await at('#zoomValue').textContent(),'100%');
 await at('[data-mode=diff]').click();
 await at('#zoomFit').click();
 const paper=await at('#stage .paper').boundingBox(),zoom=await at('#zoomFit').boundingBox();
 const toolbar=await at('.toolbar').boundingBox(),mobileNav=await at('#mobileNav').boundingBox();
 assert.ok(zoom.y>=toolbar.y+toolbar.height,'zoom controls clear the sticky toolbar');
 assert.ok(paper.y>=zoom.y+zoom.height && paper.y+paper.height<=(mobileNav?.y??p.viewportSize().height),'whole page fits between controls');
 assert.ok((await at('#zoomReset').getAttribute('aria-label')).includes(await at('#zoomValue').textContent()));
 if(p.viewportSize().width>760)assert.ok(parseInt(await at('#zoomValue').textContent())<100);
 await p.keyboard.press('+');
 assert.equal(await at('#zoomFit').getAttribute('aria-pressed'),'false');
 await p.keyboard.press('0');
 assert.equal(await at('#zoomValue').textContent(),'100%');
 assert.equal(await at('#zoomFit').getAttribute('aria-pressed'),'false');

 await current.focus();
 await p.keyboard.press('ArrowRight');
 assert.equal(await current.count(),1);
 assert.equal(await current.locator('.page-title').textContent(),await at('#viewerTitle').textContent());
 assert.ok(await current.evaluate(el=>document.activeElement===el),'page navigation retains focus');
 assert.match(await at('#viewerTitle').textContent(),ja?/追加/:/Added/);
 await at('#stage canvas').first().waitFor();
 assert.match(await at('#textDiff').textContent(),ja?/追加ページの抽出テキスト/:/Text from the added page/);
 assert.match(await at('#textDiff .diff-add').textContent(),/Additional page for the example Supplementary item/);
 assert.equal(await at('#textDiff .diff-del').count(),0);

 await at('#quality').selectOption('high');
 await at('#stage canvas').first().waitFor();
 assert.equal(await at('#qualityValue').textContent(),ja?'高精細':'High');
 assert.equal(await at('#metricShift').textContent(),'-');
 await at('#lang').click();
 assert.equal(await at('#qualityValue').textContent(),ja?'High':'高精細');
 await at('#resetSettings').click();
 assert.equal(await at('#qualityValue').textContent(),ja?'Standard':'標準');
}

async function run(browser,viewport,locale,variant,base=''){
 const ctx=await browser.newContext({viewport,locale,reducedMotion:'reduce',hasTouch:viewport.width<761&&(process.env.PDF_COMPARE_ENGINE||'chromium')!=='firefox',acceptDownloads:true});
 const p=await ctx.newPage();
 const messages=[],requests=[];
 p.on('console',m=>{if(m.type()==='error')messages.push(m.text());});p.on('pageerror',e=>messages.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url())&&(!base||r.resourceType()!=='document'))requests.push(r.url())});
 p.setDefaultTimeout(16000);
 const at=s=>p.locator(s);
 try{
  await p.goto(base?base+'/'+variant:urlOf(variant));
  if(!base){
   // Playwright WebKit's offline emulation also rejects local File and Blob
   // reads. Block network requests explicitly and still fail on any attempt.
   if(browser.browserType().name()==='webkit')await ctx.route(/^https?:/i,route=>route.abort('internetdisconnected'));
   else await ctx.setOffline(true);
  }
  // The self-extracting loader starts in Japanese and replaces the document.
  // Wait for the app to initialize before reading or switching its language.
  await p.waitForFunction(()=>document.querySelector('#footerVersion')?.textContent.startsWith('v'));
  if(await at('html').getAttribute('lang')!==locale)await at('#lang').click();
  assert.equal(await at('html').getAttribute('lang'),locale);
  await fixture(p);await waitForPage(p);
  assert.match(await at('#viewerTitle').textContent(),/2 → 2/);
  assert.equal(await at('#changed').textContent(),'1');
  assert.equal(await at('#added').textContent(),'1');
  assert.equal(await at('#unknown').textContent(),'0');
  await at('.text summary').click();
  assert.match(await at('.diff-del').first().textContent(),/600/);
  assert.match(await at('.diff-add').first().textContent(),/750/);
  await at('[data-mode="slider"]').click();
  assert.equal(await at('#stage input[type=range]').count(),0,'no secondary range for comparison');
  assert.equal(await at('#threshold,#minRegion').count(),2,'both analysis ranges remain');
  const slider=at('#wipeHandle');await slider.focus();
  await p.keyboard.press('ArrowRight');assert.equal(await slider.getAttribute('aria-valuenow'),'51');
  assert.match(await at('#viewerTitle').textContent(),/2 → 2/);
  await p.keyboard.press('Home');assert.equal(await slider.getAttribute('aria-valuenow'),'0');
  await p.keyboard.press('End');assert.equal(await slider.getAttribute('aria-valuenow'),'100');
  await p.keyboard.press('Home');await p.keyboard.press('PageUp');assert.equal(await slider.getAttribute('aria-valuenow'),'10');
  await at('#zoomIn').click();
  await slider.scrollIntoViewIfNeeded();
  const line=await slider.boundingBox(),scene=await at('.overlay-stage').boundingBox();
  assert.ok(line.width>=44,'tap target');
  const point=await dividerPoint(p);
  const {x,y}=point,move=Math.min(scene.width*.22,(viewport.width-x-14));
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+move,y,{steps:6});await p.mouse.up();
  const value=Number(await slider.getAttribute('aria-valuenow'));
  assert.ok(Math.abs(value-(10+move/scene.width*100))<=2,'drag maps to zoomed PDF: '+value);
  await p.mouse.move(x+move/2,y);
  assert.equal(Number(await slider.getAttribute('aria-valuenow')),value,'released pointer no longer moves the divider');

  await at('#zoomFit').click();assert.equal(Number(await slider.getAttribute('aria-valuenow')),value,'zoom keeps split');
  if((process.env.PDF_COMPARE_ENGINE||'chromium')==='chromium'&&viewport.width<=390&&variant==='index.html')await checkTouch(ctx,p);
  await at('#changeNext').click();
  assert.match(await at('#changeCounter').textContent(),/1\s*\/\s*[2-9]/);
  assert.equal(await at('[data-mode=diff]').getAttribute('aria-pressed'),'true');
  let box=at('.region-box.is-active');
  assert.equal(await box.count(),1);
  const target=await box.boundingBox();
  assert.ok(target.y+target.height/2>80&&target.y+target.height/2<viewport.height-55,'first jump in viewport '+JSON.stringify(target));
  await at('#changeNext').click();assert.match(await at('#changeCounter').textContent(),/2\s*\/\s*[2-9]/);
  const region=await box.getAttribute('data-region');
  await at('#zoomIn').click();assert.equal(await box.getAttribute('data-region'),region);
  await at('#changePrev').click();assert.match(await at('#changeCounter').textContent(),/1\s*\/\s*[2-9]/);
  await at('#regionList > summary').click();await at('.region-button').last().click();assert.equal(await box.count(),1);
  await at('#changedOnly').check();
  assert.equal(await at('.page-item').count(),2);
  await at('#saveCsv').click();
  const [simple]=await Promise.all([p.waitForEvent('download'),at('#csvSummary').click()]);
  const snapshot=csv(fs.readFileSync(await simple.path()));
  assert.equal(snapshot.length,6);assert.equal(snapshot.slice(1).filter(r=>r[7]!=='').length,1);
  await at('#saveCsv').click();
  const [complete]=await Promise.all([p.waitForEvent('download'),at('#csvFull').click()]);
  const full=csv(fs.readFileSync(await complete.path()));
  assert.equal(full.length,6);assert.deepEqual(full.slice(1).map(r=>!!r[7]),[true,true,false,true,true]);
  assert.equal(full[2][7],snapshot[2][7]);
  assert.equal(full[4][10],'no_text');assert.equal(full[4][6],'');
  assert.equal(full[3][10],'not_applicable');assert.deepEqual(full[3].slice(7,10),['','','']);
  await checkPageControls(p,locale);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(messages,[]);assert.deepEqual(requests,[]);
  console.log('PASS',locale,viewport.width,variant,'direct separator, zoom and region navigation, both CSV modes');
 }finally{await ctx.close()}
}
async function main(){
 const engine=process.env.PDF_COMPARE_ENGINE||'chromium',baseArg=process.env.PDF_COMPARE_TEST_HTTP==='1';
 let localhost;
 if(baseArg){
  localhost=createServer((req,res)=>{
   const name=req.url.slice(1);
   if(!['index.html','index.self-extract.html'].includes(name)){res.writeHead(404).end();return;}
   res.writeHead(200,{'content-type':'text/html'});fs.createReadStream(path.join(root,'dist',name)).pipe(res);
  });
  await new Promise(resolve=>localhost.listen(0,'127.0.0.1',resolve));
 }
 const browser=await ({chromium,firefox,webkit})[engine].launch();
 try{
  for(const [locale,viewport] of [['en',{width:360,height:740}],['ja',{width:1360,height:960}]])
   for(const variant of ['index.html','index.self-extract.html'])
    await run(browser,viewport,locale,variant,localhost?'http://127.0.0.1:'+localhost.address().port:'');
 }finally{await browser.close();if(localhost)await new Promise(resolve=>localhost.close(resolve))}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={pdf,a,b};
