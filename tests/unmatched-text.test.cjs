const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');
const html = fs.readFileSync(process.env.PDF_COMPARE_HTML || path.join(__dirname,'../src/index.template.html'),'utf8');
const source = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const start = source.indexOf('function renderTextDiff(pair)');
const end = source.indexOf('async function selectPair(',start);
assert.ok(start>=0&&end>start,'text diff implementation available');
function render(status,page){
 const nodes=[];
 const container={textContent:'',appendChild(node){nodes.push(node);}};
 const S={oldPages:status==='deleted'?[page]:[],newPages:status==='added'?[page]:[]};
 const ctx={S,$:id=>{assert.equal(id,'textDiff');return container;},t:key=>key,
  document:{createElement:tag=>({tag,className:'',textContent:''})}};
 vm.runInNewContext(source.slice(start,end)+'\nrenderTextDiff({status:'+JSON.stringify(status)+',oldIndex:1,newIndex:1});',ctx);
 return {text:container.textContent.trim(),nodes};
}
for(const status of ['added','deleted']){
 test(status+' page displays all extracted text with a single suitable change marker',()=>{
  const text=Array.from({length:1000},(_,i)=>'item '+i).join(' ');
  const r=render(status,{textState:'ok',text});
  assert.equal(r.text,status==='added'?'addedText':'deletedText');
  assert.deepEqual(r.nodes,[{tag:'span',className:status==='added'?'diff-add':'diff-del',textContent:text}]);
 });
 test(status+' page distinguishes absent, failed and empty text extraction',()=>{
  for(const [page,want] of [
   [undefined,'textUnavailable'],[{textState:'failed',text:''},'textUnavailable'],
   [{textState:'empty',text:''},'noText']]){
    const r=render(status,page);assert.equal(r.text,want);assert.equal(r.nodes.length,0);
   }
 });
}
