'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium,firefox,webkit}=require('playwright');
const fs=require('node:fs');

// These small, ordinary PDF fixtures use text and drawn rectangles only.
function pdf(streams){
 const kids=streams.map((_,i)=>3+2*i),font=3+2*streams.length;
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+kids.map(i=>i+' 0 R').join(' ')+'] /Count '+kids.length+' >>'];
 for(const [i,stream] of streams.entries()){
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 525 525] /Resources << /Font << /F1 '+font+' 0 R >> >> /Contents '+(kids[i]+1)+' 0 R >>',
   '<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'endstream');
 }
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
 let out='%PDF-1.4\n',offsets=[];
 for(const [i,s] of objects.entries()){offsets.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+s+'\nendobj\n'}
 const start=Buffer.byteLength(out);
 return Buffer.from(out+'xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
}
const text=(x,y,content,size=10)=>'BT /F1 '+size+' Tf '+x+' '+y+' Td ('+content+') Tj ET\n';
const box=(x,y,w,h)=>x+' '+y+' '+w+' '+h+' re f\n';
const unit=value=>text(22,460,'Power limit: 5 '+value)+Array.from({length:19},(_,i)=>text(22,440-21*i,'Instrument specifications. Read the measurements as printed.')).join('');
const color=(rgb,size=400)=>text(22,480,'Project status and chart')+rgb+' rg\n'+box(60,50,size,size);
const shift=x=>Array.from({length:22},(_,i)=>text(17+(i*29)%45+x,500-21*i,'Schedule '+(i+1)+'   Observe instrument. Record values for this sample.')+
 box(360+(17*i)%84+x,485-i*21,20+(i*7)%35,11+(i%3))).join('');
const long=decision=>Array.from({length:47},(_,i)=>text(12,509-i*10,'Item '+(i+1)+' one two three four five six seven eight nine ten eleven twelve',7)).join('')+text(12,25,'Decision: '+decision,7);
const oldColor='1 0 0',newColor='0 '+130/255+' 0';
const file=name=>pathToFileURL(path.resolve(name)).href;
async function run(engine){
 const browser=await {chromium,firefox,webkit}[engine].launch(process.env.PDF_COMPARE_BROWSER_PATH?{executablePath:process.env.PDF_COMPARE_BROWSER_PATH}:undefined);
 const context=await browser.newContext({locale:'en-US',viewport:{width:1350,height:900},acceptDownloads:true});
 // WebKit's offline emulation rejects even local File/Blob; explicitly
 // forbid all network access rather than breaking the local file API.
 const external=[];context.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
 if(engine==='webkit')await context.route(/^https?:/i,r=>r.abort('internetdisconnected'));
 try{
  let p;
  async function open(before,after){
   if(p)await p.close();p=await context.newPage();p.setDefaultTimeout(45000);
   if(engine!=='webkit')await context.setOffline(false);
   await p.goto(file(process.env.PDF_COMPARE_HTML||path.join(__dirname,'../dist/index.html')));
   if(engine!=='webkit')await context.setOffline(true);
   await p.locator('#oldInput').setInputFiles({name:'before.pdf',mimeType:'application/pdf',buffer:pdf(before)});
   await p.locator('#newInput').setInputFiles({name:'after.pdf',mimeType:'application/pdf',buffer:pdf(after)});
   await p.locator('#metricVisual').filter({hasText:/%/}).waitFor();return p;
  }
  async function csv(){
   await p.locator('#saveCsv').click();
   const downloaded=p.waitForEvent('download');await p.locator('#csvFull').click();
   const d=await downloaded;const body=fs.readFileSync(await d.path(),'utf8').replace(/^\ufeff/,'');
   const [keys,...rows]=body.split('\r\n').map(l=>l.slice(1,-1).split('","'));
   return rows.map(values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]])));
  }
  await open([unit('mW')],[unit('MW')]);
  assert.equal(await p.locator('#changed').textContent(),'1');
  assert.equal(await p.locator('#textDiff .diff-del').textContent(),'mW');
  assert.equal(await p.locator('#textDiff .diff-add').textContent(),'MW');
  assert.ok(parseFloat(await p.locator('#metricText').textContent())<100);
  await p.locator('#changedOnly').check();assert.equal(await p.locator('#pageList .page-item').count(),1);
  assert.equal((await csv())[0].changed,'true');

  await open([color(oldColor),color(oldColor,3)],[color(newColor),color(newColor,3)]);
  assert.ok(parseFloat(await p.locator('#metricVisual').textContent())>50);
  const report=await csv();assert.ok(report.every(r=>r.changed==='true'&&r.visual_status==='available'&&Number(r.detailed_visual_diff_percent)>0),JSON.stringify(report));
  assert.equal(await p.locator('#changed').textContent(),'2');
  await p.locator('#changedOnly').check();assert.equal(await p.locator('#pageList .page-item').count(),2);
  assert.match(await p.locator('#pageList .page-item').nth(1).textContent(),/Changed/);
  await p.locator('#lang').click();assert.match(await p.locator('#pageList .page-item').nth(1).textContent(),/変更あり/);

  await open([shift(0)],[shift(4)]);
  assert.ok(parseFloat(await p.locator('#metricVisual').textContent())<.5);
  assert.equal(await p.locator('#metricShift').textContent(),'-8, 0px');
  await p.locator('[data-mode=side]').click();await p.locator('#stage canvas').nth(1).waitFor();
  const centers=await p.locator('#stage canvas').evaluateAll(cs=>cs.map(c=>{
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let sum=0,count=0;for(let i=0;i<data.length;i+=4){if(data[i]<100){sum+=(i/4)%c.width;count++;}}
   return sum/count;
  }));
  assert.ok(Math.abs(centers[0]-centers[1])<.5,'corrected before/after images should overlap, not move further apart');
  await open([''],['']);assert.equal(await p.locator('#metricShift').textContent(),'0, 0px');

  await open([long('REJECTED')],[long('APPROVED')]);
  assert.equal(await p.locator('#textDiff .diff-del').textContent(),'REJECTED');
  assert.equal(await p.locator('#textDiff .diff-add').textContent(),'APPROVED');
  assert.equal(await p.locator('#textDiff .diff-notice').count(),0);
  assert.equal(external.length,0);
  console.log(engine+': case, large & tiny color/CSV, signed alignment, blank, long text, JA/EN and offline passed');
 }finally{await context.close();await browser.close()}
}
run(process.env.PDF_COMPARE_ENGINE||'chromium').catch(e=>{console.error(e);process.exitCode=1});
