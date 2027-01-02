'use strict';
// Local regression with two ordinary 1-page image-only PDFs containing the
// same red rectangle and a blue/green rectangle. No third-party media.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {mkdtempSync}=fs;
const {tmpdir}=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {gzipSync,gunzipSync}=require('node:zlib');
const {chromium,firefox,webkit}=require('playwright');
const {createServer}=require('node:http');
const root=path.join(__dirname,'..');
const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/jpx-color-pdfs.json'),'utf8')).map(x=>Buffer.from(x,'base64'));
function missingDecoders(html,all){
 const re=/(<script[^>]*id="embedded-assets"[^>]*>)([\s\S]*?)(<\/script>)/;
 return html.replace(re,(_,start,payload,end)=>{
   const bundle=JSON.parse(gunzipSync(Buffer.from(payload.trim(),'base64')).toString('utf8'));
   const assets=bundle.dependencies.pdfjs.assets;
   delete assets['wasm/openjpeg.wasm']; // Drive the embedded JavaScript fallback with otherwise healthy inputs.
   if(all)delete assets['wasm/openjpeg_nowasm_fallback.js'];
   return start+gzipSync(JSON.stringify(bundle)).toString('base64')+end;
 });
}
async function scenario(browser,url,label,failed){
 const context=await browser.newContext({viewport:{width:1200,height:850},locale:'en'});
 const page=await context.newPage(),requests=[];
 try{
   page.on('request',request=>{if(/^https?:/i.test(request.url())&&request.url()!==url)requests.push(request.url())});
   await context.route(/^https?:/i,route=>route.request().url()===url?route.continue():route.abort('internetdisconnected'));
   await page.goto(url);
   await page.locator('#oldInput').waitFor({state:'attached'});
   await page.locator('#oldInput').setInputFiles({name:'old.pdf',mimeType:'application/pdf',buffer:fixture[0]});
   await page.locator('#newInput').setInputFiles({name:'new.pdf',mimeType:'application/pdf',buffer:fixture[1]});
   if(failed){
     await page.waitForFunction(()=>document.querySelector('#unknown')?.textContent==='1'&&
       document.querySelector('#stage')?.textContent?.includes('Visual changes are unverified'),{},{timeout:30000});
     assert.equal(await page.locator('#changed').textContent(),'0');
     await page.locator('#changedOnly').check();
     assert.equal(await page.locator('.page-item').count(),1);
   }else{
     await page.locator('#stage canvas').first().waitFor({timeout:30000});
     await page.locator('[data-mode=side]').click();
     await page.waitForFunction(()=>document.querySelectorAll('#stage canvas').length===2);
     const colors=await page.locator('#stage canvas').evaluateAll(canvases=>canvases.map(c=>{
       const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
       const count=[0,0,0];
       for(let i=0;i<data.length;i+=4){
         if(data[i]>160&&data[i+1]<90&&data[i+2]<80)count[0]++;
         if(data[i+2]>150&&data[i]<80&&data[i+1]<100)count[1]++;
         if(data[i+1]>120&&data[i]<100&&data[i+2]<100)count[2]++;
       }
       return count;
     }));
     assert.ok(colors[0][0]>1000&&colors[1][0]>1000&&colors[0][1]>1000&&colors[1][2]>1000,JSON.stringify(colors));
     assert.equal(colors[0][2],0);assert.equal(colors[1][1],0);
     assert.equal(await page.locator('#changed').textContent(),'1');
     assert.equal(await page.locator('#unknown').textContent(),'0');
   }
   assert.deepEqual(requests,[]);console.log('PASS',browser.browserType().name(),label);
 }finally{await context.close()}
}
async function main(){
 const engine=process.env.PDF_COMPARE_ENGINE||'chromium',browser=await ({chromium,firefox,webkit})[engine].launch();
 const tmp=mkdtempSync(path.join(tmpdir(),'pdf-image-decoders-'));let server;
 try{
   const dist=path.join(root,'dist'),normal=fs.readFileSync(path.join(dist,'index.html'),'utf8');
   fs.writeFileSync(path.join(tmp,'no-wasm.html'),missingDecoders(normal,false));
   fs.writeFileSync(path.join(tmp,'missing-image-decoder.html'),missingDecoders(normal,true));
   await scenario(browser,pathToFileURL(path.join(dist,'index.html')).href,'file normal',false);
   await scenario(browser,pathToFileURL(path.join(dist,'index.self-extract.html')).href,'file compact',false);
   await scenario(browser,pathToFileURL(path.join(tmp,'no-wasm.html')).href,'file local JS fallback',false);
   await scenario(browser,pathToFileURL(path.join(tmp,'missing-image-decoder.html')).href,'file missing local decoder',true);
   server=createServer((req,res)=>{
     const file={'/normal':path.join(dist,'index.html'),'/fallback':path.join(tmp,'no-wasm.html'),'/failed':path.join(tmp,'missing-image-decoder.html')}[req.url];
     if(!file){res.writeHead(404).end();return}
     res.setHeader('content-type','text/html;charset=utf-8');res.end(fs.readFileSync(file));
   }).listen(0,'127.0.0.1');
   await new Promise(resolve=>server.once('listening',resolve));
   const base='http://127.0.0.1:'+server.address().port;
   await scenario(browser,base+'/normal','module Worker',false);
   await scenario(browser,base+'/fallback','module Worker local JS fallback',false);
   await scenario(browser,base+'/failed','module Worker missing local decoder',true);
 }finally{
   await browser.close();
   if(server)await new Promise(resolve=>server.close(resolve));
   fs.rmSync(tmp,{recursive:true,force:true});
 }
}
if(require.main===module)main().catch(err=>{console.error(err);process.exitCode=1});
