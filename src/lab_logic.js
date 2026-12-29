"use strict";
const CupLab=(()=>{
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function rank(data,slug){
 const q=data.questions.find(x=>x.slug===slug);if(!q)throw Error("질문을 찾을 수 없습니다.");
 const ids=new Map(data.entities.map(e=>[e.id,e])),m=new Map();
 for(const model of q.models)for(const id of new Set(model.entities))if(ids.has(id)){if(!m.has(id))m.set(id,[]);m.get(id).push({id:model.id,name:model.name});}
 return [...m].map(([id,models])=>({...ids.get(id),models,count:models.length})).sort((a,b)=>b.count-a.count||cmp(a.name,b.name)||cmp(a.id,b.id));
}
function trend(data,slug,id){
 if(data.mode!=="live")return null;
 const a=data.api_previous;
 if(a?.status==="verified"&&a.slug===slug&&a.current_week===data.week&&a.methodology===data.methodology){
  const row=a.counts.find(x=>x.id===id);if(row)return {kind:"api",gain:row.current-row.previous,previous:row.previous,current:row.current,denominator:a.denominator,from:a.previous_week,to:a.current_week};
 }
 const p=data.public_rank_history;
 if(p?.current===true&&p.slug===slug&&p.latest_week===data.week){
  const row=p.observations.find(x=>x.id===id);
  if(row&&row.ranks.length===4)return {kind:"public",gain:row.ranks[2]-row.ranks[3],previous:row.ranks[2],current:row.ranks[3],from:p.periods[2],to:p.periods[3]};
 }return null;
}
function plan(data,slug,history=[],strategy="new"){
 const rows=rank(data,slug);if(rows.length<2)throw Error("정상 응답 후보가 두 개 미만입니다.");
 const comparable=history.filter(x=>x.question===slug&&x.mode===data.mode&&x.methodology===data.methodology);
 const prev=comparable[0], byId=new Map(rows.map(x=>[x.id,x])),tested=new Set(comparable.flatMap(x=>x.pair.map(p=>p.id)));
 let anchor=rows[0],challenger,selectedTrend=null,reason="AI 언급이 많은 후보와 언급 수가 다른 후보를 비교합니다. 다른 모델의 언급을 더 포함하는 후보를 우선합니다.";
 const lastWinner=prev?.winner&&byId.get(prev.winner);
 if(strategy==="repeat"&&prev&&prev.pair.every(p=>byId.has(p.id))){
  anchor=byId.get(prev.pair[0].id);challenger=byId.get(prev.pair[1].id);reason="이전 두 후보를 다시 준비하여 같은 형식에서 선택이 반복되는지 확인합니다. 먼저 받은 결과는 이번 투표에 섞지 않습니다.";
 }else{
  if(lastWinner){anchor=lastWinner;reason=prev.group?"직전 모임 단독 최다 선택을 기준으로, 아직 비교하지 않은 새 후보를 시험합니다.":"직전 블라인드 선택을 기준으로, 아직 비교하지 않은 새 후보를 시험합니다.";}else if(prev?.winner){reason="이전 선택이 현재 데이터 후보에 없어 이번 주 후보에서 다시 시작합니다.";}
  const alternatives=rows.filter(x=>x.id!==anchor.id), unseen=alternatives.filter(x=>!tested.has(x.id));
  const a=new Set(anchor.models.map(x=>x.id));
  const score=x=>x.models.filter(m=>!a.has(m.id)).length;
  const raw=unseen.length?unseen:alternatives;
  const contrasted=raw.filter(x=>x.count!==anchor.count);const pool=contrasted.length?contrasted:raw;
  const observed=prev&&unseen.length?pool.map(x=>({x,t:trend(data,slug,x.id)})).filter(z=>z.t&&z.t.gain>0&&score(z.x)>0):[];
  // Real observed movement is a next-test priority, not a quality claim. Do not mix metrics.
  const primary=observed.some(z=>z.t.kind==="api")?"api":"public";
  const moving=observed.filter(z=>z.t.kind===primary).sort((a,b)=>b.t.gain-a.t.gain||score(b.x)-score(a.x)||b.x.count-a.x.count||cmp(a.x.name,b.x.name));
  if(moving.length){challenger=moving[0].x;selectedTrend=moving[0].t;reason+=" 다른 모델에서 언급되고 최근 관측 상승이 있는 미비교 후보를 우선했습니다.";}
  else challenger=[...pool].sort((a,b)=>score(b)-score(a)||b.count-a.count||cmp(a.name,b.name)||cmp(a.id,b.id))[0];
  if(lastWinner&&!unseen.length)reason="이 질문에서 저장된 후보가 모두 비교되었습니다. 개인 선택과 다른 모델의 후보를 재시험합니다.";
 }
 const overlap=challenger.models.filter(m=>!anchor.models.some(x=>x.id===m.id));return {pair:[anchor,challenger],reason,prior:prev||null,newModels:overlap.map(x=>x.name),unseen:!tested.has(challenger.id),selectedTrend};
}
function hypothesis(pair){
 if(pair.length!==2||pair[0].id===pair[1].id)throw Error("서로 다른 후보 두 개가 필요합니다.");
 if(pair[0].count===pair[1].count)return {id:null,reason:"두 후보의 언급 모델 수가 같아 AI 기준 우열 가설을 만들지 않습니다."};
 const h=[...pair].sort((a,b)=>b.count-a.count)[0];return {id:h.id,reason:"두 후보 중 GenRank 정상 응답 모델에서 더 자주 언급된 후보를 AI 기준 가설로 고정합니다. 맛 예측이 아닙니다."};
}
function ballot(pair,bit){if(![0,1].includes(bit))throw Error("라벨 오류");return bit?[{label:"A",...pair[1]},{label:"B",...pair[0]}]:[{label:"A",...pair[0]},{label:"B",...pair[1]}]}
function reveal(sealed,label,confidence){
 if(!["A","B","tie"].includes(label)||![1,2,3].includes(confidence))throw Error("선택과 확신 정도를 모두 입력하세요.");
 const winner=label==="tie"?null:sealed.mapping.find(x=>x.label===label)?.id;
 if(label!=="tie"&&!winner)throw Error("알 수 없는 라벨입니다.");
 const status=!sealed.predicted?"no_prediction":!winner?"tie":winner===sealed.predicted?"match":"miss";
 return {winner,status,confidence,label};
}
const csv=rows=>"\ufeff"+rows.map(r=>r.map(v=>{let x=String(v??"");if(/^\s*[=+@-]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'}).join(",")).join("\r\n")+"\r\n";
return {rank,plan,trend,hypothesis,ballot,reveal,csv};
})();
if(typeof module!=="undefined")module.exports=CupLab;
