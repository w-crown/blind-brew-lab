"use strict";
(()=>{
 const KEY="blind-brew-local-v2", store=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x:[]}catch{return []}};
 const save=x=>{try{localStorage.setItem(KEY,JSON.stringify(x));return true}catch{return false}};
 const section=$("#insight-card"), iq=$("#insight-question"), content=$("#evidence-content"), history=$("#saved-sessions"), clear=$("#clear-history");
 const ent=Object.fromEntries(D.entities.map(e=>[e.id,e]));
 const cmp=(a,b)=>a<b?-1:a>b?1:0;
 let current=null;
 function evidence(q){
  const members=new Map(), names=new Map(q.models.map(m=>[m.id,m.name]));
  q.models.forEach(m=>[...new Set(m.entities)].forEach(e=>{if(ent[e]){if(!members.has(e))members.set(e,new Set());members.get(e).add(m.id)}}));
  const ranked=[...members.keys()].sort((a,b)=>members.get(b).size-members.get(a).size||cmp(ent[a].name,ent[b].name)||cmp(a,b));
  const top=ranked.slice(0,3), union=ids=>new Set(ids.flatMap(id=>[...members.get(id)]));
  const base=union(top), missed=q.models.filter(m=>!base.has(m.id));let swap=null;
  if(top.length===3) for(const drop of top)for(const add of ranked.slice(3)){
    const items=top.filter(x=>x!==drop).concat(add), count=union(items).size;
    if(count<=base.size)continue;
    const newCount=missed.filter(m=>members.get(add).has(m.id)).length;
    const key=[-count,-newCount,ent[add].name,ent[drop].name,add,drop];
    if(!swap||key.some((v,i)=>v<swap.key[i]&&key.slice(0,i).every((p,j)=>p===swap.key[j])))swap={drop,add,items,covered:count,key};
  }
  return {q,members,names,ranked,top,base:base.size,missed,swap,single:ranked.filter(x=>members.get(x).size===1).length,common:ranked.filter(x=>members.get(x).size===q.models.length).length};
 }
 const E=()=>evidence(D.questions.find(q=>q.slug===iq.value)||D.questions[0]);
 const provider=q=>link("https://www.genrank.com/ko-kr/q/"+encodeURIComponent(q.slug),"출처: GenRank.com");
 const el=(tag,text="",className)=>make(tag,text,className?{class:className}:{});
 function renderEvidence(){
   current=E();const {q,ranked,top,members,base,missed,swap,single,common}=current;
   const n=q.models.length;
   section.replaceChildren(el("p",D.mode==="live"?D.week+" 측정 · GenRank "+D.methodology:"가상 데이터 · 기능 예시","eyebrow"),el("h2","이번 주 발견 · "+q.text));
   const metric=el("div","","insight-metric"),num=el("strong",String(single)),note=el("div","후보가 한 모델에만 등장");num.append(el("small","/"+ranked.length));note.append(el("br"),el("b","전체 공통 후보 "+common+"개"));metric.append(num,note);section.append(metric);
   section.append(el("p","단순 언급 상위 "+top.length+"종은 "+base+"/"+n+"개 모델을 포함합니다. "+(missed.length?"놓친 모델: "+missed.map(m=>m.name).join(", "):"모든 모델을 포함합니다.")));
   const swapLine=el("p","","swap");if(swap){swapLine.append(link(entityURL(ent[swap.drop]),ent[swap.drop].name),d.createTextNode(" 대신 "),link(entityURL(ent[swap.add]),ent[swap.add].name),d.createTextNode("로 교체하면 "+base+"/"+n+" → "+swap.covered+"/"+n+"개 모델을 포함합니다."));}else swapLine.textContent="현재 상위 후보보다 모델 범위를 넓히는 단일 교체는 없습니다.";
   const sources=el("div","","card-links");sources.append(make("a","어떤 AI가 언급했는지 보기 ↓",{href:"#evidence"}),provider(q));section.append(swapLine,el("p","후보는 GenRank 엔티티 기준. 브랜드·제품·원산지가 섞일 수 있고 미언급은 반대 의견이 아닙니다. 맛·가격·구매 가능성과 무관합니다.","fine"),sources);
   content.replaceChildren(el("p","기준: 언급 수 내림차순, 동률은 후보명·ID 순. "+top.map(x=>ent[x].name).join(", ")));
   const wrap=el("div","","matrix-wrap"),table=el("table","","model-matrix");table.append(el("caption","실제 모델별 포함 여부 · "+q.text));
   const tr=el("tr");tr.append(make("th","후보",{scope:"col"}));q.models.forEach(m=>tr.append(make("th",m.name,{scope:"col"})));const head=el("thead");head.append(tr);table.append(head);
   const body=el("tbody");[...new Set([...top,...(swap?[swap.add]:[])])].forEach(id=>{const row=el("tr"),col=make("th","",{scope:"row"});col.append(link(entityURL(ent[id]),ent[id].name));row.append(col);q.models.forEach(m=>{const hit=members.get(id).has(m.id);const cell=el("td","",hit?"hit":"miss");cell.append(make("span",hit?"●":"·",{"aria-label":hit?"언급":"미언급"}));row.append(cell)});body.append(row)});table.append(body);wrap.append(table);
   const ids=[...new Set([...top,...(swap?[swap.add]:[])])],mobile=el("div","","mobile-evidence"),legend=el("ul","","matrix-legend");
   ids.forEach((id,i)=>{const li=el("li");li.append(el("b",String.fromCharCode(65+i)),d.createTextNode(" "),link(entityURL(ent[id]),ent[id].name));legend.append(li);});
   const mt=el("table","","mobile-evidence-table"),mh=el("thead"),mr=el("tr");mt.append(el("caption","실제 AI 모델별 포함 여부"));mr.append(make("th","모델",{scope:"col"}));ids.forEach((id,i)=>mr.append(make("th",String.fromCharCode(65+i),{scope:"col"})));mh.append(mr);mt.append(mh);const mb=el("tbody");
   q.models.forEach(m=>{const row=el("tr");row.append(make("th",m.name,{scope:"row"}));ids.forEach(id=>{const hit=members.get(id).has(m.id),cell=el("td","",hit?"hit":"miss");cell.append(make("span",hit?"●":"·",{"aria-label":hit?"언급":"미언급"}));row.append(cell)});mb.append(row)});mt.append(mb);mobile.append(legend,mt);
   content.append(wrap,mobile,el("p","정상 응답 모델 "+n+"개. 각 모델에서 같은 후보를 한 번만 셉니다. 교체는 이름 언급 범위를 비교할 뿐 가격·품질을 예측하지 않습니다.","fine"));
   if(missed.length){const dt=el("details");dt.append(el("summary","놓친 "+missed.length+"개 모델의 모든 실제 후보 보기"));missed.forEach(m=>{const p=el("p",m.name+": ");m.entities.filter(x=>ent[x]).forEach((id,i)=>{if(i)p.append(d.createTextNode(" · "));p.append(link(entityURL(ent[id]),ent[id].name))});dt.append(p)});content.append(dt)}
   renderWeek();
 }
 function renderWeek(){
   const old=store().filter(x=>x.mode==="live"&&x.week<D.week&&x.methodology===D.methodology&&x.observation?.slug===current.q.slug&&JSON.stringify(x.observation.models)===JSON.stringify(current.q.models.map(m=>m.id))).sort((a,b)=>b.week.localeCompare(a.week))[0];
   if(old&&D.mode==="live")content.append(el("p","저장했던 "+old.week+" 주차의 단일 모델 후보 "+old.observation.single+"/"+old.observation.total+"개 → 현재 "+current.single+"/"+current.ranked.length+"개. 동일 질문·모델 집합·방법론이고 실제 주차만 비교합니다.","week-diff"));
 }
 function preparation(q,restore){
   iq.value=q.slug;renderEvidence();
   [...qs.querySelectorAll("input")].forEach(x=>x.checked=restore?.week===D.week?restore.questions.includes(x.value):x.value===q.slug);
   const formats={"food-coffee-best-drip-bag":"드립백","food-coffee-best-instant-coffee":"스틱","food-coffee-best-capsule-coffee":"캡슐"};
   $("#format").value=restore?.format||formats[q.slug]||"원두";
   if(restore){$("#count").value=restore.count;$("#budget").value=restore.budget;$("#judges").value=restore.judges;}
   // Include all evidence candidates before the 20-result cap, without checking availability.
   window.brewPriority=[...current.top,...(current.swap?[current.swap.add]:[]),...current.missed.flatMap(m=>m.entities),...(restore?.input||[]).map(x=>x.id)];
   updateCandidates();
   const given=new Map((restore?.input||[]).map(x=>[x.id,x]));if(restore?.example&&restore.week===D.week){$("#example-mode").checked=true;$("#example-mode").dataset.generated="true";}
   candidates.querySelectorAll(".candidate-row").forEach(row=>{const ck=row.querySelector('input[type="checkbox"]'),id=ck.dataset.id;
   if(given.has(id)&&restore.week===D.week){const x=given.get(id);row.querySelector(".cost").value=x.cost??"";/* availability requires fresh confirmation */} });
   $("#resume-status").textContent=restore?"저장한 조건을 불러왔습니다. 준비 가능 여부는 다시 확인하고, 가격도 실제 금액인지 확인하세요.":"근거 후보를 먼저 표시했습니다. 실제로 준비할 수 있는 동일 형식의 후보만 체크하고 가격을 입력하세요. 비교용 가정도 별도 선택할 수 있습니다.";
   $("#setup").scrollIntoView({behavior:"smooth"}); 
 }
 function observation(){const a=E();return {slug:a.q.slug,models:a.q.models.map(m=>m.id),single:a.single,total:a.ranked.length}}
 function saveRecord(type,ratings=null){
   if(!selected||!pool)return;
   const input=[...candidates.querySelectorAll(".candidate-row")].map(row=>({id:row.querySelector('[data-id]').dataset.id,cost:row.querySelector(".cost").value})).filter(x=>x.cost!=="");
   const data={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),type,mode:D.mode,week:D.week,methodology:D.methodology,date:new Date().toISOString(),observation:observation(),questions:[...qs.querySelectorAll("input:checked")].map(x=>x.value),format:$("#format").value,count:$("#count").value,budget:$("#budget").value,judges:$("#judges").value,input,items:selected.items.map(x=>({id:x.id,name:x.name,cost:x.cost})),example:$("#example-mode")?.checked===true,scores:ratings};
   const list=store();list.unshift(data);
   const ok=save(list.slice(0,20));renderHistory();return ok;
 }
 function renderHistory(){
  const list=store();clear.hidden=!list.length;history.replaceChildren();
  if(!list.length){history.append(el("p","아직 저장한 기록이 없습니다. 비교 계획과 평가 결과는 원할 때만 이 기기에 저장하세요.","muted"));return}
  list.forEach(x=>{
   const card=el("article","","saved-card"),data=el("div");data.append(el("b",(x.type==="result"?"평가 결과":"비교 계획")+" · "+x.week+(x.example?" · 예시 입력":"")),el("p",x.items.map(z=>z.name).join(" · "),"fine"));
   if(x.scores) data.append(el("p",x.scores.map(z=>z.name+" "+z.average.toFixed(2)+"/5").join(" · "),"fine"));
   const btns=el("div","","buttons"),resume=button("조건 다시 사용",()=>{const q=D.questions.find(z=>z.slug===x.questions[0]);if(!q)return;preparation(q,x);});
   btns.append(resume,button("삭제",()=>{save(store().filter(y=>y.id!==x.id));renderHistory();renderEvidence()},true));card.append(data,btns);history.append(card);
  })
 }
 clear.onclick=()=>{if(confirm("이 브라우저의 한잔판정 기록만 모두 삭제할까요?")){save([]);renderHistory();renderEvidence()}};
 iq.onchange=renderEvidence;
 $("#use-insight").onclick=()=>preparation(E().q);
 $("#begin").onclick=e=>{e.preventDefault();preparation(E().q)};
 window.BrewV2={saveRecord,renderHistory};
 const status=$(".status");function statusUpdate(){
  const age=(Date.now()-Date.parse(D.generated_at))/86400000, weekAge=(Date.now()-Date.parse(D.week))/86400000;
  const mode=D.mode==="live"?"측정 주 "+D.week+" · GenRank "+D.methodology:"가상 데이터 · 실제 API 미연계";
  const condition=!navigator.onLine?"오프라인: 이 화면에 포함된 마지막 공개 스냅샷만 사용합니다.":D.mode!=="live"?"실데이터가 아닙니다.":(!Number.isFinite(age)||age>8||weekAge>14)?"갱신 지연 가능: 마지막 성공 공개 데이터입니다. 이번 주 갱신 성공은 확인되지 않았습니다.":"마지막 성공 공개 스냅샷입니다. 접속 시 API 재호출은 하지 않습니다.";
  status.textContent=mode+" · "+condition+" · 공개 생성 "+D.generated_at.slice(0,10)+" UTC. AI 언급은 품질·안전·판매 순위가 아닙니다.";
  status.classList.toggle("delayed",!navigator.onLine||age>8||weekAge>14);
 }
 window.addEventListener("online",statusUpdate);window.addEventListener("offline",statusUpdate);statusUpdate();renderHistory();renderEvidence();
})();
