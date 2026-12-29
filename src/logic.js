"use strict";
/** Independently testable selection and trial workflow. No network or personal data. */
const Brew=(()=>{
 const uniq=x=>[...new Set(x)];
 const cover=ids=>new Set(ids.flatMap(x=>x.cells));
 function candidates(data,slugs){
  const qs=data.questions.filter(q=>slugs.includes(q.slug));
  const map=new Map();
  const universe=[];
  qs.forEach(q=>q.models.forEach(m=>{
   const cell=q.slug+":"+m.id;universe.push(cell);
   uniq(m.entities).forEach(id=>{
    if(!map.has(id))map.set(id,new Set());
    map.get(id).add(cell);
   });
  }));
  return {list:data.entities.filter(e=>map.has(e.id)).map(e=>({...e,cells:[...map.get(e.id)].sort()})).sort((a,b)=>b.cells.length-a.cells.length||a.name.localeCompare(b.name,"ko")),universe:uniq(universe)};
 }
 function select(items,k,budget){
  if(!Number.isInteger(k)||k<2||k>4||!Number.isInteger(budget)||budget<0)throw Error("샘플 수와 예산을 확인하세요.");
  const chosen=items.filter(x=>x.valid===true&&Number.isInteger(x.cost)&&x.cost>=0&&x.cost<=budget).slice(0,20);
  let best=null,iterations=0;
  function walk(start,picked,cost){
   if(cost>budget)return;
   if(picked.length===k){
    iterations++;
    const distinct=cover(picked).size, sum=picked.reduce((s,x)=>s+x.cells.length,0);
    const metric=[distinct,-cost,sum], key=picked.map(x=>x.id).sort().join("|");
    if(!best||metric.some((v,i)=>v>best.metric[i]&&metric.slice(0,i).every((p,j)=>p===best.metric[j]))||(metric.every((v,i)=>v===best.metric[i])&&key<best.key)) best={items:[...picked],metric,key,cost,coverage:distinct};
    return;
   }
   for(let i=start;i<=chosen.length-(k-picked.length);i++)walk(i+1,[...picked,chosen[i]],cost+chosen[i].cost);
  }
  walk(0,[],0);
  // Same eligible set; frequency-only baseline. Exact best feasible combination by sum.
  let baseline=null;
  function baselineWalk(start,picked,cost){
   if(cost>budget)return;
   if(picked.length===k){
    const score=picked.reduce((s,x)=>s+x.cells.length,0);
    if(!baseline||score>baseline.score||(score===baseline.score&&cost<baseline.cost))baseline={items:[...picked],score,cost,coverage:cover(picked).size};
    return;
   }
   for(let i=start;i<=chosen.length-(k-picked.length);i++)baselineWalk(i+1,[...picked,chosen[i]],cost+chosen[i].cost);
  }
  baselineWalk(0,[],0);
  return best?{...best,baseline,iterations}:null;
 }
 function lab(items,people,randomInt){
  if(items.length<2||items.length>4||!Number.isInteger(people)||people<1||people>6)throw Error("실험 조건 오류");
  let shuffled=[...items];
  for(let i=shuffled.length-1;i>0;i--){const j=randomInt(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
  const map=shuffled.map((item,i)=>({label:String.fromCharCode(65+i),...item}));
  let orders=[];
  for(let p=0;p<people;p++){const labels=map.map(x=>x.label),offset=p%labels.length;orders.push(labels.slice(offset).concat(labels.slice(0,offset)));}
  return {map,orders};
 }
 function results(map,orders,ratings){
  if(ratings.length!==orders.length)throw Error("모든 평가를 채워 주세요.");
  const arr=map.map(x=>({...x,average:0,n:0}));
  ratings.forEach((r,i)=>{if(Object.keys(r).length!==orders[i].length)throw Error("모든 샘플을 평가해 주세요.");
   orders[i].forEach(label=>{const vals=r[label];if(!Array.isArray(vals)||vals.length!==3||!vals.every(v=>Number.isInteger(v)&&v>=1&&v<=5))throw Error("평가 점수는 1~5입니다.");const a=arr.find(x=>x.label===label);a.average+=vals.reduce((s,n)=>s+n,0)/3;a.n++;});
  });
  arr.forEach(x=>x.average/=x.n);
  return arr.sort((a,b)=>b.average-a.average||a.label.localeCompare(b.label));
 }
 function csv(rows){return "\ufeff"+rows.map(row=>row.map(v=>{let s=String(v??"");if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(",")).join("\r\n")+"\r\n";}
 return {cover,candidates,select,lab,results,csv};
})();
if(typeof module!=="undefined")module.exports=Brew;
