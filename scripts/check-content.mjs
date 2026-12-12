import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const data=JSON.parse(fs.readFileSync(new URL('../dist/content.json',import.meta.url),'utf8'));
const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const idSet=(items,label)=>{const ids=items.map(x=>x.id);assert.equal(new Set(ids).size,ids.length,`${label}: duplicate ID`);return new Set(ids);};
const cases=idSet(data.cases,'cases'),sources=idSet(data.sources,'sources'),practices=idSet(data.practices,'practices'),guidance=idSet(data.practiceSources,'practiceSources'),topics=idSet(data.topics,'topics');
for(const r of [...data.cases,...(data.referenceCases||[])]) {
  assert(r.summary&&r.status&&r.sourceIds.length,`${r.id}: missing evidence`);
  r.sourceIds.forEach(id=>assert(sources.has(id),`${r.id}: source ${id}`));
}
for(const r of data.cases) {assert(r.practiceIds.length,`${r.id}: missing linked practice`);r.practiceIds.forEach(id=>assert(practices.has(id),`${r.id}: practice ${id}`));assert(Array.isArray(r.categories));}
for(const p of data.practices) {
  assert.equal(p.steps.length,3,`${p.id}: three steps required`);
  assert(p.sourceIds.length,`${p.id}: missing guidance`);p.sourceIds.forEach(id=>assert(guidance.has(id),`${p.id}: guidance ${id}`));
  for(const s of p.steps) {assert(s.title&&s.body&&s.confirmLabel,`${p.id}: incomplete step`);if(s.options)s.options.forEach(o=>assert(o.label&&o.response));}
  assert.equal(data.topics.filter(t=>t.practiceId===p.id).length,1,`${p.id}: exactly one story`);
}
for(const t of data.topics) {assert(practices.has(t.practiceId));t.caseIds.forEach(id=>assert(cases.has(id)));assert.equal(t.child.choices.length,3);}
for(const s of [...data.sources,...data.practiceSources]) {assert(/^https:\/\//.test(s.url),s.id);assert(/^\d{4}-\d{2}-\d{2}$/.test(s.checkedAt));}
const main={innerHTML:'',focus(){},scrollIntoView(){}};
const context=vm.createContext({data,document:{getElementById(){return main;},addEventListener(){},querySelector(){return null;},querySelectorAll(){return[];}},location:{hash:'#/',origin:'https://example.test',pathname:'/'},window:{addEventListener(){},scrollTo(){}},navigator:{},setTimeout,clearTimeout,fetch:()=>new Promise(()=>{})});
vm.runInContext(app,context);
vm.runInContext('state.data=data',context);
let pages=0;
function checkRoute(hash) {
  context.location.hash=hash;
  vm.runInContext('route()',context);
  assert(main.innerHTML.length>100,`${hash}: empty page`);
  assert(!/undefined|NaN|null年/.test(main.innerHTML),`${hash}: missing value`);
  assert(!/\[[^\]\n]+\|[^\]\n]+\]/.test(main.innerHTML),`${hash}: raw ruby markup`);
  assert(!main.innerHTML.includes('みつからなかったよ'),`${hash}: route failed`);
  pages++;
}
['#/','#/practice','#/topics','#/help','#/about','#/sources','#/coverage'].forEach(checkRoute);
for(const t of data.topics) {for(let i=1;i<=5;i++)checkRoute(`#/story/${t.id}/${i}`);checkRoute(`#/read/${t.id}`);checkRoute(`#/done/${t.id}`);}
for(const p of data.practices) {for(let i=1;i<=3;i++)checkRoute(`#/practice/${p.id}/${i}`);checkRoute(`#/practice-done/${p.id}`);}
for(const r of data.cases)checkRoute(`#/case/${r.id}`);
vm.runInContext("state.recordQuery='存在しない検索語';state.recordCategory='all';",context);
checkRoute('#/sources');assert(main.innerHTML.includes('条件に合う記録はありません'));
vm.runInContext("state.recordQuery='電車';",context);checkRoute('#/sources');assert(!main.innerHTML.includes('条件に合う記録はありません'));
console.log(`${data.cases.length} cases / ${data.practices.length} practices / ${pages} page renders checked. References, absent years, ruby, empty/search states valid.`);
