const assert=require('node:assert/strict'),fs=require('node:fs'),L=require('../src/lab_logic');
const D=JSON.parse(fs.readFileSync('dist/index.html','utf8').match(/<script type="application\/json" id="dataset">([\s\S]*?)<\/script>/)[1]);
if(D.mode==="live"){
const q=D.questions[0].slug;let p=L.plan(D,q);const r={question:q,mode:D.mode,methodology:D.methodology,pair:p.pair,winner:p.pair[1].id,group:{received:2}};
const t=L.plan(D,q,[r]);
assert.equal(t.pair[1].name,"인도네시아 만델링");assert.equal(t.selectedTrend.kind,"public");assert.equal(t.selectedTrend.gain,5);assert.equal(t.selectedTrend.previous,7);assert.equal(t.selectedTrend.current,2);
assert.equal(L.trend(D,q,p.pair[1].id),null);
const stale=structuredClone(D);stale.week="2027-01-03";assert.equal(L.trend(stale,q,t.pair[1].id),null);
const other=structuredClone(D);other.mode="demo";assert.equal(L.trend(other,q,t.pair[1].id),null);
// Synthetic test alteration only: prove the observed trend priority can change challenger selection.
const trial=structuredClone(D);const gua=trial.public_rank_history.observations.find(x=>x.slug==="과테말라-안티구아");gua.ranks[2]=15;
assert.equal(L.plan(trial,q,[r]).pair[1].name,"과테말라 안티구아");
const api=structuredClone(D);api.api_previous={status:"verified",slug:q,current_week:api.week,previous_week:"2026-12-20",methodology:api.methodology,denominator:6,counts:[{id:t.pair[1].id,previous:1,current:3}]};assert.equal(L.trend(api,q,t.pair[1].id).kind,"api");
console.log('PASS actual public rank signal 7→2, missing unknown, stale/fixture blocked, candidate preference proven by isolated synthetic perturbation, verified API priority');
}else console.log('DEMO mode not eligible for public historical assertions');
