const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const source=fs.readFileSync('demo_dist/index.html','utf8'),json=source.match(/<script type="application\/json" id="dataset">([\s\S]*?)<\/script>/)[1];
class Node {
 constructor(tag='div',attrs={}){this.tag=tag;this.attrs={...attrs};this.children=[];this.textContent='';this.checked=false;this.hidden=!!attrs.hidden;this.style={};this.dataset={};this.classList={add:x=>this.attrs.class=(this.attrs.class||'')+' '+x};this.value=attrs.value||''}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='value')this.value=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5)]=String(v)}
 append(...xs){this.children.push(...xs)}
 replaceChildren(...xs){this.children=xs}
 querySelectorAll(s){const tags=[];const matches=x=>s.startsWith('.')? (x.attrs.class||'').split(' ').includes(s.slice(1)):s.includes('input:checked')?x.tag==='input'&&x.checked:s==='input[type=checkbox]'?x.tag==='input'&&x.attrs.type==='checkbox':s.startsWith('#')?x.attrs.id===s.slice(1):x.tag===s;function walk(x){x.children.forEach(c=>{if(c instanceof Node){if(matches(c))tags.push(c);walk(c)}})}walk(this);return tags;}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 scrollIntoView(){} click(){if(this.onclick)this.onclick()} remove(){}
}
const ids={};let body=new Node('body');
for(const [id,tag,value] of [['dataset','script',''],['questions','div',''],['candidates','div',''],['outcome','div',''],['kit','section',''],['test','section',''],['find','button',''],['count','select','3'],['budget','input','30000'],['judges','select','3'],['format','select','원두']]) {ids[id]=new Node(tag,{id,value});body.append(ids[id]);}
ids.dataset.textContent=json;
ids.kit.hidden=true;ids.test.hidden=true;ids.candidates.hidden=true;
const doc={body,querySelector:s=>ids[s.slice(1)]||body.querySelector(s),createElement:t=>new Node(t)};
const ctx=vm.createContext({document:doc,window:{scrollTo(){},print(){}},crypto,URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},Blob,location:{reload(){}},setTimeout(){}});
vm.runInContext(fs.readFileSync('src/logic.js','utf8')+'\n'+fs.readFileSync('src/app.js','utf8'),ctx);
const text=(e)=>e.textContent+' '+e.children.map(c=>c instanceof Node?text(c):String(c)).join(' ');
const findButton=(e,label)=>e.querySelectorAll('button').find(b=>b.textContent===label);
let n=0;function test(l,fn){fn();console.log('PASS',++n,l)}
test('7 questions; defaults two selected',()=>{assert.equal(ids.questions.querySelectorAll('input').length,7);assert.equal(ids.questions.querySelectorAll('input:checked').length,2)});
ids.find.click();
test('candidate selection rendered with six demo entries',()=>{assert(!ids.candidates.hidden);assert.equal(ids.candidates.querySelectorAll('.candidate-row').length,6);assert(text(ids.candidates).includes('가상 예시'))});
findButton(ids.candidates,'예산 내 실험 묶음 찾기').click();
test('optimized comparison and baseline actually displayed',()=>{assert(text(ids.outcome).includes('단순 언급 빈도 중심'));assert(text(ids.outcome).includes('준비 비용'))});
findButton(ids.outcome,'이 묶음으로 블라인드 라벨 만들기').click();
test('labels and rotated ballots present',()=>{assert(!ids.kit.hidden);assert.equal(ids.kit.querySelectorAll('.printballot').length,3);assert(text(ids.kit).includes('진행자용 이름-라벨 매핑'))});
findButton(ids.kit,'평가자 모드 시작').click();
test('blind mode starts, no product names in evaluation area',()=>{assert(!ids.test.hidden);assert(body.attrs.class.includes('judgeonly'));assert(!text(ids.test).includes('가상 새벽 원두'));assert.equal(ids.test.querySelectorAll('select').length,27)});
findButton(ids.test,'점수 집계 및 이름 공개').click();
test('cannot reveal without complete ratings',()=>assert(text(ids.test).includes('평가 점수는 1~5')));
ids.test.querySelectorAll('select').forEach(x=>x.value='4');
findButton(ids.test,'점수 집계 및 이름 공개').click();
test('complete ratings trigger actual result',()=>{assert(text(ids.test).includes('4.00 / 5'));assert(text(ids.test).includes('익명 실험 결과 CSV'))});
console.log('PASS '+n+'/'+n+' (DOM shim only, not real browser)');
