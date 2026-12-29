"use strict";
const d=document, D=JSON.parse(d.querySelector("#dataset").textContent), $=s=>d.querySelector(s);
const make=(tag,txt="",attrs={})=>{const z=d.createElement(tag);if(txt)z.textContent=txt;Object.entries(attrs).forEach(([k,v])=>z.setAttribute(k,v));return z};
const qs=$("#questions"),candidates=$("#candidates"),out=$("#outcome"),kit=$("#kit"),test=$("#test");
let pool=null,trial=null,selected=null,session=null;
const defaults=["food-coffee-best-bean-coffee","coffees-home-brewing-ko"];
D.questions.forEach(q=>{let l=make("label"),input=make("input","",{type:"checkbox",value:q.slug});input.checked=defaults.includes(q.slug);l.append(input,make("span",q.text));qs.append(l)});
const msg=(s,el=out)=>{el.replaceChildren(make("p",s,{class:"error",role:"alert"}));};
const button=(label,fn,alt=false)=>{const b=make("button",label,{type:"button",class:alt?"alt":""});b.onclick=fn;return b};
const title=(n,h,p)=>{const a=make("div","",{class:"step-title"}),z=make("div");z.append(make("h2",h),make("p",p));a.append(make("span",n),z);return a};
function download(name,text,mime){const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=make("a","",{href:url,download:name});d.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function link(url,text){return make("a",text,{href:url,target:"_blank",rel:"noopener noreferrer"})}
function entityURL(e){return "brands/"+encodeURIComponent(e.slug)+"/index.html"}
function pct(n,total){return total?Math.round(n*100/total):0}
function money(n){return n.toLocaleString("ko-KR")+"원"}
function plainLabel(q){return q.text.replace(/^가상 질문: /,"")}
function updateCandidates(){
 const slugs=[...qs.querySelectorAll("input:checked")].map(x=>x.value);
 out.replaceChildren();kit.hidden=true;test.hidden=true;trial=null;session=null;selected=null;
 if(!slugs.length){candidates.hidden=true;msg("최소 한 가지 질문을 선택해 주세요.");return;}
 pool=Brew.candidates(D,slugs);
 if(!pool.list.length){candidates.hidden=true;msg("선택한 질문에 유효한 응답 후보가 없습니다.");return;}
 const priority=window.brewPriority||[]; pool.list.sort((a,b)=>{const ai=priority.indexOf(a.id),bi=priority.indexOf(b.id);return (ai<0?Infinity:ai)-(bi<0?Infinity:bi)||b.cells.length-a.cells.length||a.name.localeCompare(b.name,"ko")});
 const top=pool.list.slice(0,20);
 candidates.replaceChildren(title("02","실제로 준비할 수 있는 후보만","같은 형식의 실물을 준비할 수 있으면 체크하고, 샘플 전체 준비 비용을 적으세요."));
 const note=make("p",D.mode==="demo"?"가상 예시: 아래 6개 후보와 비용은 실제 제품이 아닙니다. 선택과 비용을 바꿔 실험해 보세요.":"AI 언급 수가 많은 최대 20개 후보입니다. 후보의 실물 형식·재고·가격을 확인한 후 체크하세요. 가격은 사용자 입력만 사용합니다.",{class:"notice"});
 const list=make("div","",{class:"candidate-list"});
 top.forEach((e,i)=>{const row=make("div","",{class:"candidate-row"});let ck=make("input","",{type:"checkbox","aria-label":e.name+" 실물 준비 가능","data-id":e.id});ck.checked=D.mode==="demo";let name=make("div");name.append(link(entityURL(e),e.name),make("small",e.cells.length+"개의 질문·응답 칸에서 언급"));if(priority.includes(e.id))name.append(make("small","발견 근거 후보",{class:"evidence-tag"}));if(D.mode==="live")name.append(link("https://www.genrank.com/ko-kr/e/"+encodeURIComponent(e.slug),"출처: GenRank.com"));const cost=make("input","",{class:"cost",type:"number",min:"0",max:"10000000",placeholder:"비용(원)","aria-label":e.name+" 비용"});if(D.mode==="demo")cost.value=5000+i*1000;row.append(ck,name,cost);list.append(row)});
 const ex=make("label","",{class:"example-toggle"});const box=make("input","",{id:"example-mode",type:"checkbox"});ex.append(box,make("span","예시 비용으로 기능만 확인 (실제 가격·준비 가능성 아님)"));box.onchange=()=>{if(!box.checked&&box.dataset.generated==="true"){list.querySelectorAll(".candidate-row").forEach(r=>{r.querySelector("[data-id]").checked=false;r.querySelector(".cost").value=""});box.dataset.generated="false";}out.replaceChildren();kit.hidden=true;test.hidden=true;selected=null;};const fill=button("근거 후보에 예시 10,000원",()=>{if(!box.checked){msg("예시 입력임을 먼저 선택하세요.");return}box.dataset.generated="true";const rows=[...list.querySelectorAll(".candidate-row")];const ids=priority.slice(0,4);rows.forEach(r=>{const ck=r.querySelector("[data-id]");ck.checked=ids.includes(ck.dataset.id);r.querySelector(".cost").value=ck.checked?"10000":""});},true);candidates.append(note,ex,fill,list,button("예산 내 실험 묶음 찾기",plan));candidates.hidden=false;
}
$("#find").onclick=updateCandidates;
function plan(){
 const rows=[...candidates.querySelectorAll(".candidate-row")];
 const input=rows.map((row,i)=>({...pool.list[i],valid:row.querySelector("input[type=checkbox]").checked,cost:row.querySelector(".cost").value===""?null:Number(row.querySelector(".cost").value)}));
 try{selected=Brew.select(input,Number($("#count").value),Number($("#budget").value))}catch(e){msg(e.message);return}
 if(!selected){msg("선택한 샘플 수에 맞는 예산 조합이 없습니다. 후보와 준비비를 확인하세요.");return;}
 kit.hidden=true;test.hidden=true;trial=null;session=null;
 const a=make("section","",{class:"outcome"});
 a.append(title("03","한정된 예산의 비교 묶음","다른 질문과 모델의 정상 응답을 더 넓게 담도록 선정했습니다."));
 const grid=make("div","",{class:"compare"}),left=make("div"),right=make("div");
 const p=pool.universe.length;
 left.append(make("div",selected.coverage+"/"+p,{class:"coverage"}),make("p","서로 다른 질문·응답 칸을 포함"));
 const bar=make("div","",{class:"bar"}),inner=make("span");inner.style.width=pct(selected.coverage,p)+"%";bar.append(inner);left.append(bar);
 left.append(make("p","단순 언급 빈도 중심: "+selected.baseline.coverage+"/"+p+"칸 · 차이 "+(selected.coverage-selected.baseline.coverage)+"칸",{class:"muted"}));
 right.append(make("strong","준비 비용 "+money(selected.cost)));
 if($("#example-mode")?.checked)right.append(make("p","예시 가격·준비 조건 / 실제 확인 아님",{class:"notice"}));selected.items.forEach(x=>{const u=make("div","",{class:"sample-row"});u.append(link(entityURL(x),x.name),make("span",money(x.cost)));right.append(u)});
 grid.append(left,right);a.append(grid);
 const coverage=Brew.cover(selected.items);
 const active=D.questions.filter(q=>pool.universe.some(c=>c.startsWith(q.slug+":")));
 const details=make("details");details.append(make("summary","질문별 근거와 아직 빠진 응답 보기"));
 for(const q of active){const line=make("div","",{class:"sample-row"});line.append(link("questions/"+q.slug+"/index.html",plainLabel(q)),make("span",q.models.filter(m=>coverage.has(q.slug+":"+m.id)).length+"/"+q.models.length));details.append(line)}
 const changed=selected.items.filter(x=>!selected.baseline.items.some(b=>b.id===x.id));const dropped=selected.baseline.items.filter(x=>!selected.items.some(b=>b.id===x.id));const baseCover=Brew.cover(selected.baseline.items);const gained=[...coverage].filter(c=>!baseCover.has(c));const lost=[...baseCover].filter(c=>!coverage.has(c));const describe=c=>{const q=D.questions.find(q=>c.startsWith(q.slug+":"));const m=q?.models.find(m=>c===q.slug+":"+m.id);return m?m.name+" / "+q.text:c};const why=make("div","",{class:"counterfactual"});why.append(make("h3","같은 예산에서 무엇이 달라졌나요?"),make("p","교체 제외: "+(dropped.map(x=>x.name).join(" · ")||"없음")+" / 추가: "+(changed.map(x=>x.name).join(" · ")||"없음")),make("p","새로 포함: "+(gained.map(describe).join(" · ")||"없음")),make("p","빠진 응답: "+(lost.map(describe).join(" · ")||"없음")),make("p","두 계산 모두 같은 준비 가능 후보·샘플 수·예산. "+(selected.coverage===selected.baseline.coverage?"이 조건에서는 포함 범위 차이가 없습니다.":"한정된 비교에 더 다양한 모델의 후보를 포함합니다.")));a.append(why);
 a.append(details,make("p","측정 주 "+D.week+" · "+(D.mode==="demo"?"가상 실험 데이터":"출처: GenRank.com")+" · 이 점수는 제품을 추천하거나 맛을 예측하지 않습니다.",{class:"muted"}),button("이 묶음으로 블라인드 라벨 만들기",createKit),button("이 기기에 비교 계획 저장",()=>{const ok=window.BrewV2?.saveRecord("plan");a.append(make("p",ok?"계획을 저장했습니다.":"저장할 수 없습니다. 브라우저 설정을 확인해 주세요.",{role:"status"}));},true));
 out.replaceChildren(a);
 out.scrollIntoView({behavior:"smooth"});
}
function random(max){const limit=Math.floor(4294967296/max)*max,a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%max;}
function createKit(){
 trial=Brew.lab(selected.items,Number($("#judges").value),random);
 session={format:$("#format").value,stamp:D.week,mode:D.mode,example:$("#example-mode")?.checked===true,created:new Date().toISOString(),trial};
 kit.replaceChildren(title("04","이름을 숨긴 실험 준비","진행자만 실제 이름을 확인하고, 평가자는 문자 라벨만 봅니다."));
 const list=make("p","준비: "+session.format+" 종류 통일. 동일한 추출 방식·양·온도·컵을 사용하세요. 성분·알레르기·카페인 등은 개별 확인하세요.",{class:"notice"});kit.append(list);if(session.example)kit.append(make("p","예시 준비 조건: 실제 커피 구매·시음 확인 없음.",{class:"notice"}));
 const key=make("details","",{class:"seal"});key.append(make("summary","진행자용 이름-라벨 매핑 (평가자에게 숨기세요)"));trial.map.forEach(x=>{const line=make("div","",{class:"sample-row"});line.append(make("b",x.label),make("span",x.name+" / "+money(x.cost)));key.append(line)});
 kit.append(key);
 const ballots=make("div");trial.orders.forEach((order,i)=>{const z=make("div","",{class:"printballot"});z.append(make("strong","평가자 "+(i+1)+" · 순서"),make("p",order.join(" → "),{class:"order"}));order.forEach(label=>z.append(make("p",label+"　향 ___ / 맛 ___ / 다시 마실 의향 ___　(각 1~5점)")));ballots.append(z)});kit.append(ballots);
 const a=make("div","",{class:"buttons"});a.append(button("평가표 인쇄",()=>window.print()),button("진행자 매핑 내려받기",()=>download("한잔판정_진행자_비공개.json",JSON.stringify(session,null,2),"application/json"),true),button("평가자 모드 시작",startTest));kit.append(a);kit.hidden=false;test.hidden=true;kit.scrollIntoView({behavior:"smooth"});
}
function startTest(){
 d.body.classList.add("judgeonly");test.hidden=false;test.replaceChildren(title("05","블라인드 평가","향·맛·다시 마실 의향을 각각 1~5점으로 평가합니다. 이름은 평가가 끝나야 나타납니다."));
 const fields=make("div");trial.orders.forEach((order,i)=>{const z=make("section","",{class:"score-page","data-person":i});z.append(make("h3","평가자 "+(i+1)+" · "+order.join(" → ")));
 order.forEach(label=>{const row=make("div","",{class:"rating","data-label":label});row.append(make("strong",label));["향","맛","다시 마실 의향"].forEach(n=>{let l=make("label",n),sel=make("select","",{"aria-label":"평가자 "+(i+1)+" "+label+" "+n});sel.append(make("option","선택",{value:""}));for(let j=1;j<=5;j++)sel.append(make("option",String(j),{value:j}));l.append(sel);row.append(l)});z.append(row)});fields.append(z)});
 const report=make("div","",{id:"test-report","aria-live":"polite"});
 test.append(fields,button("점수 집계 및 이름 공개",()=>{
  const ratings=[...fields.children].map(z=>Object.fromEntries([...z.querySelectorAll(".rating")].map(row=>[row.dataset.label,[...row.querySelectorAll("select")].map(x=>Number(x.value))])));
  let ranked;try{ranked=Brew.results(trial.map,trial.orders,ratings)}catch(e){msg(e.message,report);return}
  report.replaceChildren(title("06","우리의 실제 한 잔","이 결과는 참가 평가자의 주관적 선호이며 일반 소비자 품질 순위가 아닙니다."));
  if(session.example)report.append(make("p","예시 준비 조건 / 입력 점수는 실제 시음 검증값으로 간주하지 않습니다.",{class:"notice"}));ranked.forEach(r=>{let z=make("div","",{class:"sample-row"});z.append(make("b",r.label+" · "+r.name),make("span",r.average.toFixed(2)+" / 5 · "+money(r.cost)));report.append(z)});
  report.append(button("이 기기에 결과 저장",()=>{const ok=window.BrewV2?.saveRecord("result",ranked.map(r=>({name:r.name,average:r.average})));report.append(make("p",ok?"결과를 저장했습니다.":"저장할 수 없습니다.",{role:"status"}));},true),button("익명 실험 결과 CSV",()=>download("한잔판정_평가결과.csv",Brew.csv([["평가자","라벨","향","맛","다시 마실 의향"],...ratings.flatMap((r,i)=>Object.entries(r).map(([l,v])=>[i+1,l,...v]))]),"text/csv;charset=utf-8")),make("p","자동 저장하지 않습니다. 원할 때 이 브라우저에 결과만 저장할 수 있습니다.",{class:"muted"}));report.scrollIntoView({behavior:"smooth"});
 }),report,button("실험 종료 / 처음부터",()=>{location.reload()},true));window.scrollTo(0,0);
}
