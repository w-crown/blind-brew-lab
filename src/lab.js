"use strict";
(()=>{
 const d=document,$=s=>d.querySelector(s),DATA=JSON.parse($("#dataset").textContent),home=$("#home"),work=$("#workbench");
 const REAL="blindcup-v3-real",DEMO="blindcup-v3-example";let mode="real",slug="",strategy="new",sealed=null,prepared=null,completed=null,busy=false,group=null,groupSummary=null;const transient={real:[],example:[]};
 const el=(tag,text="",attrs={})=>{const e=d.createElement(tag);if(text)e.textContent=text;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};
 const link=(url,text)=>el("a",text,{href:url,target:"_blank",rel:"noopener noreferrer"});
 const btn=(text,fn,cls="cta")=>{const b=el("button",text,{type:"button",class:cls});b.onclick=fn;return b};
 const digest=async payload=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(payload))))].map(x=>x.toString(16).padStart(2,"0")).join("");
 const para=(text,cls="")=>el("p",text,cls?{class:cls}:{});
 const fmt=slug=>({"food-coffee-best-drip-bag":"드립백","food-coffee-best-instant-coffee":"스틱","food-coffee-best-capsule-coffee":"캡슐"}[slug]||"원두");
 const qurl=x=>"https://www.genrank.com/ko-kr/q/"+encodeURIComponent(x);
 const eurl=x=>"https://www.genrank.com/ko-kr/e/"+encodeURIComponent(x);
 function store(m){return m==="example"?sessionStorage:localStorage}
 function key(m){return m==="example"?DEMO:REAL}
 function records(m=mode){try{const r=JSON.parse(store(m).getItem(key(m))||"[]");return Array.isArray(r)?r.filter(x=>x.example===(m==="example")):[]}catch{return []}}
 function save(m,items){try{store(m).setItem(key(m),JSON.stringify(items.slice(0,50)));return true}catch{return false}}
 function clear(m){try{store(m).removeItem(key(m));return true}catch{return false}}
 function validRecords(m){return records(m).filter(x=>Array.isArray(x.pair)&&x.pair.length===2&&typeof x.id==="string")}
 function activeRecords(m){const saved=validRecords(m),mem=transient[m]||[];return [...mem,...saved.filter(x=>!mem.some(y=>x.id===y.id))]}
 function tag(){return el("span",mode==="example"?"예시 체험 · 실제 시음 아님":"내 실험",{class:mode==="example"?"mode example":"mode"})}
 function startStep(n,name,desc){
   work.replaceChildren();home.hidden=true;work.hidden=false;
   const top=el("div","",{class:"lab-top"});top.append(btn("← 처음으로",goHome,"quiet"),tag());work.append(top);
   const line=el("div","",{class:"progress-track"});for(let i=1;i<=4;i++)line.append(el("span",["준비","봉인","투표","개봉"][i-1],{class:i===n?"active":i<n?"done":""}));work.append(line);
   const h=el("div","",{class:"stage-heading"});h.append(para("ROUND "+String(activeRecords(mode).length+1).padStart(2,"0")+" / "+String(n).padStart(2,"0"),"kicker"),el("h1",name,{tabindex:"-1"}),para(desc,"stage-desc"));work.append(h);h.querySelector("h1").focus({preventScroll:true});window.scrollTo(0,0);
 }
 function goHome(){if(group&&!group.closed&&!confirm("아직 마감하지 않은 모임이 있습니다. 나가면 수합 기록이 사라집니다. 나갈까요?"))return;sealed=null;prepared=null;completed=null;group=null;groupSummary=null;work.hidden=true;work.replaceChildren();home.hidden=false;renderHistory();window.scrollTo(0,0)}
 function error(msg,target){target.replaceChildren(para(msg,"error"));target.setAttribute("role","alert")}
 function choiceLabel(a,b,context){
   const x=el("div","",{class:"candidate-card"});x.append(para(context,"kicker"),el("h3",a.name),para(a.count+"개 모델 언급 / "+b+"개 정상 응답","smallprint"));return x;
 }
 function sources(pair,q){
  const details=el("details","",{class:"source-fold"});details.append(el("summary","가설의 실제 GenRank 근거"));
  const p=para("같은 질문에서 각 모델이 후보를 한 번이라도 언급하면 1로 계산합니다. 언급은 맛, 품질, 시세 또는 구매 가능 여부가 아닙니다.");p.append(d.createTextNode(" "),link(qurl(q.slug),"출처: GenRank.com 질문 원문"));details.append(p);
  pair.forEach(x=>{const z=el("div","",{class:"source-row"});z.append(link(eurl(x.slug),x.name),para(x.count+"/"+q.models.length+" 모델 · "+x.models.map(m=>m.name).join(" · "),"smallprint"));details.append(z)});return details
 }
 function prep(m,question=null,nextStrategy="new",participation="personal"){
   mode=m;slug=question||DATA.questions[0].slug;strategy=nextStrategy;sealed=null;completed=null;prepared=null;group=null;groupSummary=null;
   if(DATA.mode!=="live"&&mode==="real"){mode="example";}
   startStep(1,"어떤 두 잔을 준비할까요?","두 실물을 고르세요. 언급 빈도가 높은 후보를 더 맛있다고 선택할지 검증하는 가설을 먼저 고정합니다.");
   const panel=el("section","",{class:"stage-card"});const qsel=el("select","",{id:"question", "aria-label":"비교할 질문"});DATA.questions.forEach(q=>qsel.append(el("option",q.text,{value:q.slug})));qsel.value=slug;panel.append(el("label","어떤 커피를 비교하나요?",{for:"question"}),qsel);
   const selector=el("div","",{class:"select-pair"}),explain=para("","reason"),evidence=el("div"),err=el("div","",{id:"form-error"});
   const current=activeRecords(mode).filter(x=>x.question===slug);
   if(current.length){const ctrl=el("div","",{class:"segmented"});ctrl.append(btn("새 후보와 비교",()=>prep(mode,slug,"new",participation),strategy==="new"?"chip active":"chip"),btn("지난 두 잔 재검증",()=>prep(mode,slug,"repeat",participation),strategy==="repeat"?"chip active":"chip"));panel.append(ctrl);}
   const type=el("select","",{id:"sample-format","aria-label":"두 샘플 공통 형식"});["원두","드립백","스틱","캡슐"].forEach(f=>type.append(el("option",f,{value:f})));type.value=fmt(slug);
   panel.append(explain,selector,el("label","두 실물의 공통 형식",{for:"sample-format"}),type);
   const check=el("input","",{id:"available",type:"checkbox"});const cl=el("label","",{class:"checkline",for:"available"});cl.append(check,el("span",mode==="example"?"예시 실험임을 확인합니다. 실제 구매·시음 결과가 아닙니다.":"두 후보의 정확한 실물이 서로 다르고 같은 형식이며 준비 가능함을 확인합니다."));panel.append(cl,err);
   const sessionType=el("select","",{id:"session-type","aria-label":"실험 참여 방식"});sessionType.append(el("option","개인 · 한 기기에서 투표",{value:"personal"}),el("option","모임 · 참가자 각자 모바일 투표",{value:"group"}));
   const seats=el("select","",{id:"seat-count","aria-label":"모임 참가자 수"});for(let n=2;n<=6;n++)seats.append(el("option",n+"명",{value:n}));const seatWrap=el("div","",{id:"seat-wrap",hidden:""});seatWrap.append(el("label","참가자 수 (개인 링크 발급)",{for:"seat-count"}),seats,para("각자의 링크를 공유하고 받은 익명 코드를 붙여넣습니다. 자동 전송·서버·계정은 없습니다.","smallprint"));sessionType.value=participation;seatWrap.hidden=participation!=="group";sessionType.onchange=()=>{participation=sessionType.value;seatWrap.hidden=sessionType.value!=="group";check.checked=false};
   panel.insertBefore(el("label","참여 방식",{for:"session-type"}),cl);panel.insertBefore(sessionType,cl);panel.insertBefore(seatWrap,cl);
   const state={};function renderPair(){
    const q=DATA.questions.find(q=>q.slug===slug),r=CupLab.rank(DATA,slug),p=CupLab.plan(DATA,slug,activeRecords(mode),strategy);state.q=q;state.rows=r;state.plan=p;selector.replaceChildren();explain.textContent=p.reason;
    const selects=[],picked=[];
    ["기준 후보","비교 후보"].forEach((title,i)=>{const group=el("div","",{class:"pick"}),id="pick-"+i,sel=el("select","",{id,"aria-label":title});r.forEach(x=>sel.append(el("option",x.name+" · "+x.count+"/"+q.models.length,{value:x.id})));sel.value=p.pair[i].id;const detail=para("","selected-name");group.append(el("label",title,{for:id}),sel,detail);selector.append(group);selects.push(sel);picked.push(detail)});
    state.selects=selects;function sync(){check.checked=false;err.replaceChildren();const pair=selects.map(s=>r.find(x=>x.id===s.value));picked.forEach((node,i)=>{node.textContent=pair[i].name+" · "+pair[i].count+"/"+q.models.length+" 모델 언급"});evidence.replaceChildren(sources(pair,q));if(p.selectedTrend&&pair[1].id===p.pair[1].id)evidence.prepend(rankEvidence(pair[1],q,true))};selects.forEach(s=>s.onchange=sync);sync()
   }
   qsel.onchange=()=>prep(mode,qsel.value,"new",participation);try{renderPair()}catch(e){error(e.message,err)}
   type.onchange=()=>check.checked=false;
   panel.append(btn("가설 봉인하고 라벨 만들기",async()=>{
    if(busy)return;try{
     const pair=state.selects.map(s=>state.rows.find(x=>x.id===s.value));const h=CupLab.hypothesis(pair);
     if(!check.checked)throw Error("실물 준비 또는 예시 여부를 먼저 확인해 주세요.");
     if(!crypto.subtle)throw Error("안전한 HTTPS 또는 로컬 실행 환경이 필요합니다.");
     busy=true;const random=new Uint8Array(16);crypto.getRandomValues(random);
     const map=CupLab.ballot(pair,random[0]&1),salt=[...random].map(x=>x.toString(16).padStart(2,"0")).join(""),time=new Date().toISOString();
     const randomToken=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");
     if(sessionType.value==="group")group=GroupCup.create(randomToken(),Array.from({length:Number(seats.value)},randomToken),mode==="example");
     const payload={group:group?{session:group.session,seats:group.seats.length}:null,question:slug,week:DATA.week,methodology:DATA.methodology,example:mode==="example",format:type.value,pair:pair.map(x=>({id:x.id,count:x.count})),predicted:h.id,mapping:map.map(x=>({id:x.id,label:x.label})),time,salt};
     const hash=await digest(payload);
     sealed={...payload,hash,mapping:map,pair,reason:h.reason,payload,time};prepared={q:state.q,format:type.value};kit();
    }catch(e){error(e.message,err)}finally{busy=false}
   }),evidence);work.append(panel,para("같은 추출량·물·온도·컵을 유지하세요. 카페인·알레르기·성분은 개별 확인합니다. 진행자와 평가자를 분리하면 이름에 따른 편향을 줄일 수 있습니다.","smallprint"));
 }
 function cup(label){const x=el("div","",{class:"ballot-cup"});x.append(el("span","CUP"),el("strong",label),el("i",""));return x}
 function dl(name,text,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=el("a","",{href:url,download:name});d.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function kit(){
   startStep(2,"가설이 봉인되었습니다.","예측은 평가 전에 확정했습니다. 진행자만 이름 매핑을 확인하고 평가자에게는 A/B 컵을 전달하세요.");
   const panel=el("section","",{class:"stage-card"}),ticket=el("div","",{class:"sealed-ticket"});
   ticket.append(para("SEALED HYPOTHESIS","kicker"),el("h2","🔒 개봉 전"),para("측정 주 "+DATA.week+" · SHA-256 "+sealed.hash.slice(0,16)+"…","smallprint"),para(sealed.predicted?"두 후보의 AI 언급 기준 가설을 봉인했습니다.":"동률이므로 우열 없는 가설을 봉인했습니다.","smallprint"));
   const cups=el("div","",{class:"ballot-cups"});cups.append(cup("A"),cup("B"));panel.append(ticket,cups);
   const host=el("details","",{class:"source-fold private-map"});host.append(el("summary","진행자만 열기 · 컵 A/B와 이름 매핑"));sealed.mapping.forEach(x=>{const z=el("div","",{class:"source-row"});z.append(el("b",x.label+" · "+x.name));host.append(z)});host.append(para("예측 가설 자체는 공개하지 않습니다. 평가자에게 이 화면을 보여주지 마세요.","smallprint"));
   panel.append(host,btn(group?"모임 참가 링크 만들기":"평가자에게 넘기기",group?collect:vote),btn("익명 평가 카드 인쇄",()=>window.print(),"ghost"),para("이 도구의 봉인은 가설을 바꾸지 않았음을 확인하기 위한 로컬 해시이며, 브라우저 개발 도구에 대한 암호화 보안 기능은 아닙니다.","smallprint"));work.append(panel);
 }
 async function shareText(text,note,title){
   if(navigator.share){try{await navigator.share({title,text});note.textContent="공유 화면을 열었습니다. 전달 여부는 직접 확인하세요.";return}catch(e){if(e.name==="AbortError"){note.textContent="공유를 취소했습니다.";return}}}
   try{await navigator.clipboard.writeText(text);note.textContent="복사했습니다. 원하는 참가자에게 전달하세요."}catch{note.textContent="복사 권한이 없습니다. 표시된 내용을 직접 선택해 복사하세요."}
 }
 function collect(){
   startStep(3,"참가자에게 각자의 링크를 주세요.","좌석별 링크를 한 사람에게 하나씩 보내세요. 참가자가 자기 휴대폰에서 A/B를 고르고 돌려준 익명 코드를 진행자가 직접 수합합니다.");
   const panel=el("section","",{class:"stage-card"}),progress=el("div","",{class:"group-progress","id":"group-progress"}),links=el("div","",{class:"seat-list"});
   const code=el("textarea","",{id:"import-code",rows:"4","aria-label":"참가자가 돌려준 익명 코드",placeholder:"코드 1개 또는 줄마다 한 개씩 붙여넣기"});
   const note=el("div","",{id:"import-status",role:"status"}),shareNote=el("p","",{class:"smallprint",role:"status"}),summary=para("","smallprint");
   const closeBtn=btn("투표 마감 · 결과 개봉",async()=>{
     try{if(group.votes.length<group.seats.length&&!confirm("예정 좌석 중 아직 도착하지 않은 표가 있습니다. 현재 "+group.votes.length+"표로 마감할까요?"))return;
      if(await digest(sealed.payload)!==sealed.hash)throw Error("봉인 확인 실패. 새 실험이 필요합니다.");
      GroupCup.close(group);groupSummary=GroupCup.result(group);completed=CupLab.reveal(sealed,groupSummary.winner||"tie",Math.round(groupSummary.confidence));result();
     }catch(e){error(e.message,note)}
   });
   const refresh=()=>{progress.replaceChildren(el("strong",group.votes.length+"/"+group.seats.length),para("좌석 응답 수합 완료 · 투표 내용은 개봉 전 숨김","smallprint"));summary.textContent=group.votes.length===group.seats.length?"전체 좌석 수합 완료. 이제 마감 후 개봉할 수 있습니다.":"최소 2표부터 명시적으로 마감할 수 있습니다.";closeBtn.disabled=group.votes.length<2;links.querySelectorAll(".seat-card").forEach(row=>{const done=group.votes.some(v=>v.seat===Number(row.dataset.seat));row.querySelector(".seat-status").textContent=done?"수합 완료":"대기 중";row.querySelector(".seat-status").classList.toggle("received",done)})};
   group.seats.forEach(c=>{const url=new URL("ballot.html",location.href);url.hash="vote="+GroupCup.encode(c);const row=el("div","",{class:"seat-card","data-seat":c.seat}),head=el("div","",{class:"seat-head"});head.append(el("b","좌석 "+String(c.seat).padStart(2,"0")),el("span","대기 중",{class:"seat-status"}));const field=el("input","",{type:"text",readonly:"","aria-label":"좌석 "+c.seat+" 참가 링크"});field.value=url.href;field.onclick=()=>field.select();row.append(head,field,btn("링크 공유 / 복사",()=>shareText(url.href,shareNote,"한잔판정 · 좌석 "+c.seat),"ghost"));links.append(row)});
   const importBtn=btn("익명 투표 코드 수합",()=>{const lines=code.value.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);note.replaceChildren();if(!lines.length){error("돌려받은 코드부터 붙여넣으세요.",note);return;}let n=0;lines.forEach((line,i)=>{try{const seat=GroupCup.accept(group,line);n++;note.append(para("좌석 "+seat+" 수합 완료","success"))}catch(e){note.append(para((i+1)+"번 코드: "+e.message,"error"))}});if(n===lines.length)code.value="";refresh()});
   panel.append(progress,links,shareNote,el("label","참가자가 돌려준 익명 코드",{for:"import-code"}),code,importBtn,note,summary,closeBtn,para("진행자 화면을 닫거나 새로고침하면 진행 중인 수합 기록이 사라집니다. 좌석 토큰 중복·다른 모임은 차단하지만 악의적 복제나 사람 인증을 보장하지 않습니다. 앱은 링크나 표를 자동 전송·동기화하지 않습니다.","smallprint"));work.append(panel);refresh();
 }
 function vote(){
   startStep(3,"어느 잔이 더 좋았나요?","같은 조건으로 마시고 평가하세요. 후보 이름과 AI 예측은 지금 공개되지 않습니다.");
   const panel=el("section","",{class:"stage-card"}),group=el("div","",{class:"vote-grid"});let choice=null,confidence=null;
   const choices=[];["A","B","tie"].forEach(label=>{const b=btn(label==="tie"?"차이 없음":label+" 선택",()=>{choice=label;err.replaceChildren();choices.forEach(x=>x.classList.toggle("selected",x.dataset.value===label));choices.forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.value===label)))},"vote-option");b.dataset.value=label;b.setAttribute("aria-pressed","false");if(label!=="tie")b.prepend(cup(label));choices.push(b);group.append(b)});
   const conf=el("div","",{class:"confidence"}),cbtn=[];[["낮음",1],["보통",2],["높음",3]].forEach(([text,n])=>{const b=btn(text,()=>{confidence=n;err.replaceChildren();cbtn.forEach(x=>x.classList.toggle("selected",Number(x.dataset.value)===n));cbtn.forEach(x=>x.setAttribute("aria-pressed",String(Number(x.dataset.value)===n)))},"chip");b.dataset.value=n;b.setAttribute("aria-pressed","false");conf.append(b);cbtn.push(b)});
   const err=el("div","",{id:"vote-error"});panel.append(group,el("h3","얼마나 확신하시나요?"),conf,err,btn("내 선택 확정 · 결과 개봉",async()=>{if(busy)return;try{busy=true;const actual=CupLab.reveal(sealed,choice,confidence);if(await digest(sealed.payload)!==sealed.hash)throw Error("봉인 확인에 실패했습니다. 새 실험을 시작해 주세요.");completed=actual;result()}catch(e){error(e.message,err)}finally{busy=false}}),para(mode==="example"?"예시 점수는 실제 시음 결과로 저장되지 않습니다.":"투표는 평가자 본인의 주관적 선호입니다.","smallprint"));work.append(panel);
 }
 function rankEvidence(candidate,q,chosen=false){
  const t=CupLab.trend(DATA,q.slug,candidate.id),p=DATA.public_rank_history;
  const box=el("div","",{class:"rank-evidence"});
  if(t?.kind==="api"){box.append(para("동일 방법론·정상 모델 패널의 이전 주 API 비교","kicker"),el("strong",t.previous+"/"+t.denominator+" → "+t.current+"/"+t.denominator+" 모델"),para(t.from+" → "+t.to+" · 현재 "+DATA.methodology+" · 출처 GenRank.com","smallprint"));return box}
  const row=p?.slug===q.slug?p.observations.find(x=>x.id===candidate.id):null;
  if(row){
    box.append(para(chosen?"선정 근거 · 공식 질문 에디션 순위":"공식 질문 에디션 순위","kicker"),el("strong",row.ranks[2]+"위 → "+row.ranks[3]+"위"),para(p.periods[2]+" → "+p.periods[3]+(p.current?"":" · 보관 관측 / 현재 선택에 미반영"),"smallprint"));
    const weeks=el("div","",{class:"rank-weeks"});row.ranks.forEach((r,i)=>{const cell=el("div");cell.append(para(p.periods[i].slice(5),"smallprint"),el("b",r+"위"));weeks.append(cell)});box.append(weeks);
    if(row.published_mentions)box.append(para("12-27 공개 4주 언급 "+row.published_mentions.n+"/"+row.published_mentions.N+"회 · 단일 주 모델수와 별개","smallprint"));
    const detail=el("details","",{class:"rank-method"});detail.append(el("summary","왜 다른 지표인가요?"),para(p.metric_note,"smallprint"),para(p.versions_note,"smallprint"),para("이전 주 API 원본의 동일 방법론·정상 패널 직접 검증 자료는 아직 없습니다.","smallprint"),link(p.source,"GenRank.com 공식 순위 추이 ↗"),d.createTextNode(" · "),link(p.methodology_source,"방법론 ↗"));box.append(detail);
    box.append(link(p.source,"출처: GenRank.com 공식 순위 추이 ↗"));return box;
  }
  if(p?.slug===q.slug){box.append(para("공식 공개 순위 추이에서 이 후보의 검증 관측값이 없습니다. 0위 또는 언급 없음으로 해석하지 않습니다.","smallprint"),link(p.source,"공식 출처 ↗"));return box}
  box.append(para("이 질문의 검증된 이전 주 자료가 없어 현재 한 주의 모델 언급만 사용합니다.","smallprint"));return box;
 }
 function observationCard(pair,q){
  const ob=el("section","",{class:"observation-card"}),title=el("div","",{class:"observation-head"});
  title.append(para(DATA.mode==="live"?"GENRANK · 실제 언급 근거":"가상 데이터 · 언급 근거","kicker"),link(qurl(q.slug),"출처 ↗"));ob.append(title,para(DATA.mode==="live"?"측정 주 "+DATA.week+" · 정상 응답 "+q.models.length+"개 모델":"가상 테스트 데이터 · 정상 응답 "+q.models.length+"개 모델","smallprint"));
  pair.forEach(x=>{const row=el("div","",{class:"observation-row"}),label=el("div");label.append(link(eurl(x.slug),x.name),para(x.models.map(m=>m.name).join(" · "),"smallprint"));row.append(label,el("strong",x.count+"/"+q.models.length));ob.append(row);if(DATA.mode==="live"&&q.slug===DATA.public_rank_history?.slug)ob.append(rankEvidence(x,q))});ob.append(para("언급 모델 수는 제품 맛·품질·구매 가능성이나 모델의 직접적인 맛 예측값이 아닙니다.","smallprint"));return ob
 }
 function nextCard(record,follow,history){
  const card=el("section","",{class:"next-card"});card.append(para(record.example?"NEXT TEST · 예시 이어가기":"NEXT TEST · 지금 이어가기","kicker"));
  try{const p=CupLab.plan(DATA,record.question,history,follow),q=DATA.questions.find(q=>q.slug===record.question),n=q.models.length;
  card.append(el("h3",p.pair.map(x=>x.name).join(" × ")),para((record.example?"예시: ":"")+p.reason),para(p.pair.map(x=>x.count+"/"+n+" 모델").join(" · ")+" / 측정 "+DATA.week,"smallprint"));
  if(follow==="new"&&p.selectedTrend)card.append(rankEvidence(p.pair[1],q,true));
  if(follow==="new"&&p.unseen)card.append(para("새 비교 후보: 이 질문의 기록에서 아직 비교하지 않음"+(p.newModels.length?" · 추가 언급 모델: "+p.newModels.join(", "):"")+".","smallprint"));
  if(record.group)card.append(para((record.example?"직전 예시 모임 가상 입력 ":"직전 모임 입력 ")+record.group.received+"/"+record.group.expected+"표 · "+record.week+" 측정 데이터 기준.","smallprint"));
  }catch(e){card.append(para("현재 질문의 후보가 부족해 다음 비교를 설계할 수 없습니다.","smallprint"))}
  return card;
 }
 function replay(){
  mode="example";sealed=null;completed=null;group=null;groupSummary=null;
  try{
   const q=DATA.questions.find(q=>q.slug==="food-coffee-best-bean-coffee")||DATA.questions[0],pair=CupLab.plan(DATA,q.slug,[]).pair,h=CupLab.hypothesis(pair),pick=h.id?pair.find(x=>x.id!==h.id):pair[1];
   // Explicit illustrative fixture, never saved or represented as real observations.
   const session="0".repeat(32),tokens=["1".repeat(32),"2".repeat(32)],fixture=GroupCup.create(session,tokens,true),mapping=CupLab.ballot(pair,0),label=mapping.find(x=>x.id===pick.id).label;
   fixture.seats.forEach(c=>GroupCup.accept(fixture,GroupCup.encode(GroupCup.ballot(c,label,3))));GroupCup.close(fixture);const tally=GroupCup.result(fixture),verdict=CupLab.reveal({mapping,predicted:h.id},tally.winner||"tie",3);
   const record={id:"illustrative-replay",mode:DATA.mode,example:true,question:q.slug,week:DATA.week,methodology:DATA.methodology,date:"",pair:pair.map(x=>({id:x.id,name:x.name,count:x.count})),predicted:h.id,winner:verdict.winner,status:verdict.status,confidence:3,group:tally};
   startStep(4,"추천과 다른 선택이 나왔다면?","입력 없이 보는 예시 재현입니다. GenRank 언급은 실제 데이터, 아래 2표는 설명을 위한 가상의 입력이며 실제 시음·이용자 기록이 아닙니다.");
   const panel=el("section","",{class:"stage-card replay-stage"}),banner=el("div","",{class:"fixture-banner"});banner.append(el("strong","예시 재현 · 실제 시음 0회"),para("설명용 2표는 모두 "+pick.name+" 후보를 선택했다고 가정했습니다.","smallprint"));panel.append(banner);
   const out=el("div","",{class:"reveal-result "+verdict.status});out.append(para("EXAMPLE / "+tally.received+"/"+tally.expected+" 가상 표","kicker"),el("h2",verdict.status==="miss"?"가설 불일치":verdict.status==="match"?"가설 일치":"우열 가설 없음"),para(verdict.status==="miss"?"더 자주 언급된 후보 대신 다른 잔을 선택한 상황을 재현했습니다.":"예시 입력에 대한 판정이며 AI 전체 성능의 평가가 아닙니다."));panel.append(out,observationCard(pair,q));
   const comparison=el("div","",{class:"reveal-grid"});for(const [title,name] of [["AI 언급 기준",pair.find(x=>x.id===h.id)?.name||"우열 없음"],["예시 모임 2/2 선택",pick.name]]){const z=el("div");z.append(para(title,"kicker"),el("strong",name));comparison.append(z)};panel.append(comparison);
   const next=nextCard(record,"new",[record]);panel.append(next,btn("이 예시에서 다음 실험 체험",()=>{transient.example=[record,...transient.example.filter(x=>x.id!==record.id)];prep("example",q.slug,"new","group")}),btn("실제 모임 시작",()=>prep("real",q.slug,"new","group"),"ghost"),para("재현 결과는 자동 저장되지 않습니다. 이 예시를 실제 사용자·시음 기록으로 집계하지 않습니다.","smallprint"));work.append(panel);
  }catch(e){startStep(1,"예시 후보가 부족합니다.","현재 공개 데이터에서 예시 비교를 재현할 수 없습니다.");work.append(para(e.message,"error"),btn("홈으로 돌아가기",goHome))}
 }
 function result(){
   const outcomes={match:["일치","언급 빈도가 높은 후보와 내 선택이 같았습니다."],miss:["불일치","AI 언급이 더 많았던 후보 대신 다른 잔을 골랐습니다."],tie:["차이 없음","이 평가의 두 후보에 우열을 부여하지 않았습니다."],no_prediction:["판정 보류","언급 수가 같았으므로 AI 기준 우열 가설이 없었습니다."]};
   startStep(4,groupSummary?"모임 결과를 개봉합니다.":"나만의 결과를 개봉합니다.",groupSummary?"이 모임에서 수합한 익명 선호표만 집계합니다. 일반 소비자 선호나 AI 전체 성능의 판정은 아닙니다.":"한 번의 개인 선호 실험이며, AI 전체 성능·커피 품질·일반 소비자 취향에 대한 판정은 아닙니다.");
   const panel=el("section","",{class:"stage-card"}),out=el("div","",{class:"reveal-result "+completed.status});out.append(para("VERDICTS / "+(mode==="example"?"예시 입력":"이번 입력"),"kicker"),el("h2",outcomes[completed.status][0]),para(outcomes[completed.status][1]));
   const lookup=id=>sealed.pair.find(x=>x.id===id)?.name||"우열 없음";
   if(groupSummary){out.querySelector("p:last-child").textContent=completed.status==="match"?"이번 모임의 단독 최다 선택과 AI 언급 기준 가설이 일치했습니다.":completed.status==="miss"?"이번 모임의 단독 최다 선택과 AI 언급 기준 가설이 달랐습니다.":completed.status==="no_prediction"?"두 후보의 언급 수가 같아 AI 기준 우열 가설이 없습니다.":"단독 최다 선택이 없으므로 모임 승자를 정하지 않았습니다.";}
   const comparison=el("div","",{class:"reveal-grid"});[["AI 기준 가설",lookup(sealed.predicted)],[groupSummary?"모임 선택":"내 선택",lookup(completed.winner)]].forEach(([a,b])=>{const z=el("div");z.append(para(a,"kicker"),el("strong",b));comparison.append(z)});
   panel.append(out,comparison,observationCard(sealed.pair,prepared.q));if(groupSummary){const tally=el("div","",{class:"group-tally"});tally.append(para("수합 "+groupSummary.received+"/"+groupSummary.expected+"표 · 마감 완료","kicker"));for(const [label,n] of [["A",groupSummary.count.A],["B",groupSummary.count.B],["차이 없음",groupSummary.count.tie]]){const row=el("div","",{class:"tally-row"});row.append(el("span",label),el("strong",n+"표"));tally.append(row)};tally.append(para("동률 또는 ‘차이 없음’이 단독 최다이면 승자를 정하지 않습니다. A/B만 단독 최다일 때 모임 선택입니다.","smallprint"));panel.append(tally)}else panel.append(para("확신 정도: "+["","낮음","보통","높음"][completed.confidence],"smallprint"));
   const proof=el("details","",{class:"source-fold"});proof.append(el("summary","봉인 확인 / SHA-256 및 시간"),para("개봉 시 동일한 봉인 내용의 SHA-256 일치를 확인했습니다."),para(sealed.hash,"hash"),para(sealed.time,"smallprint"),btn("봉인·개봉 근거 JSON",()=>dl("한잔판정_봉인검증.json",JSON.stringify({commitment:sealed.hash,precommit:sealed.payload,actualChoice:completed.label},null,2),"application/json"),"ghost"));const deep=sources(sealed.pair,prepared.q);
   const record={id:sealed.hash,mode:DATA.mode,example:mode==="example",question:sealed.question,week:DATA.week,methodology:DATA.methodology,format:sealed.format,date:sealed.time,pair:sealed.pair.map(x=>({id:x.id,name:x.name,count:x.count})),predicted:sealed.predicted,winner:completed.winner,status:completed.status,confidence:completed.confidence,group:groupSummary?{...groupSummary}:null};
   transient[mode]=[record,...transient[mode].filter(x=>x.id!==record.id)].slice(0,20);const note=el("p","","smallprint"),actions=el("div","",{class:"result-actions"});
   const follow=groupSummary&&!record.winner?"repeat":"new";const next=btn(follow==="repeat"?"두 잔 재검증 시작":"다음 실험 시작",()=>prep(mode,record.question,follow,record.group?"group":"personal"),"cta");
   const repeat=btn("두 잔 다시 확인",()=>prep(mode,record.question,"repeat",record.group?"group":"personal"),"ghost");
   const saveBtn=btn(mode==="example"?"예시 기록에 저장":"이 기기에 실험 저장",()=>{
    const old=validRecords(mode);if(!save(mode,[record,...old.filter(x=>x.id!==record.id)])){note.textContent="저장할 수 없습니다. 브라우저 저장 설정을 확인하세요.";return;}
    saveBtn.disabled=true;note.textContent=mode==="example"?"이 탭의 예시 기록에만 저장했습니다. 실제 기록에는 섞이지 않습니다.":"이 브라우저에 저장했습니다. 다음 방문에도 이어갈 수 있습니다.";
   },"cta");
   const nextcard=nextCard(record,follow,activeRecords(mode));
   actions.append(next,saveBtn,repeat,btn("익명 결과 CSV",()=>dl("한잔판정_익명결과.csv",CupLab.csv(groupSummary?[["측정주","입력 구분","가설판정","응답수","A","B","차이없음"],[DATA.week,mode==="example"?"예시모임":"모임입력",completed.status,groupSummary.received,groupSummary.count.A,groupSummary.count.B,groupSummary.count.tie]]:[["측정주","입력 구분","가설판정","선택 라벨","확신"],[DATA.week,mode==="example"?"예시":"개인입력",completed.status,completed.label,completed.confidence]]),"text/csv;charset=utf-8"),"ghost"));panel.append(nextcard,actions,note,para("저장 없이 다음 실험을 바로 시작해도 됩니다. 현재 탭을 닫으면 미저장 결과는 사라집니다.","smallprint"),proof,deep);work.append(panel);
 }
 function renderHistory(){
  const box=$("#return-panel"),r=validRecords("real");home.classList.toggle("has-history",!!r.length);if(r.length){home.prepend(box)}else{home.querySelector(".live-strip").after(box)};box.replaceChildren(para("NEXT TEST / 나의 입맛 실험","kicker"));
  if(!r.length){box.append(el("h2","아직 첫 잔을 기록하지 않았습니다."),para("실제 평가를 저장하면 다음번에 가장 최근의 내 선택을 새로운 후보와 비교할 수 있습니다. 기기에서만 저장하며 언제든 삭제할 수 있습니다."));}
  else{
   const x=r[0],chosen=x.pair.find(p=>p.id===x.winner)?.name||"차이 없음";box.append(el("h2",(x.group?"지난 모임 선택: ":"지난 내 선택: ")+chosen),para("개인 실험 "+r.length+"회 · "+x.week+" 측정 데이터 사용"));
   try{const nextStrategy=x.group&&!x.winner?"repeat":"new";const p=CupLab.plan(DATA,x.question,r,nextStrategy);box.append(para("다음 비교: "+p.pair.map(z=>z.name).join(" × ")),para(p.reason,"smallprint"),btn("다음 실험 시작",()=>prep("real",x.question,nextStrategy,x.group?"group":"personal")),btn("지난 두 잔 재검증",()=>prep("real",x.question,"repeat",x.group?"group":"personal"),"ghost"))}catch(e){box.append(para("현재 질문의 후보가 부족합니다. 새 실험을 시작하세요.","smallprint"))}
   const det=el("details","",{class:"source-fold"});det.append(el("summary","저장한 실험 기록 / 삭제"));r.forEach(x=>{const row=el("div","",{class:"source-row"});row.append(para(x.date.slice(0,10)+" · "+x.pair.map(p=>p.name).join(" × ")+" · "+({match:"일치",miss:"불일치",tie:"차이 없음",no_prediction:"판정 보류"}[x.status]||"개인 결과")),btn("삭제",()=>{save("real",r.filter(z=>z.id!==x.id));transient.real=transient.real.filter(z=>z.id!==x.id);renderHistory()},"quiet"));det.append(row)});det.append(btn("실제 기록 모두 삭제",()=>{if(confirm("이 기기의 실제 실험 기록만 삭제할까요?")){clear("real");transient.real=[];renderHistory()}},"ghost"));box.append(det);
  }
  const temp=transient.real.find(x=>!r.some(z=>z.id===x.id));if(temp){const again=temp.group&&!temp.winner?"repeat":"new";box.append(para("이번 탭의 미저장 결과가 있습니다. 화면을 닫으면 사라집니다.","smallprint"),btn("미저장 실험 이어가기",()=>prep("real",temp.question,again,temp.group?"group":"personal"),"ghost"));}
  const ex=validRecords("example");if(ex.length){const text=para("예시 체험 기록 "+ex.length+"회 · 이 탭만 유지 · 실제 기록과 분리","smallprint");box.append(text,btn("예시 계속",()=>prep("example",ex[0].question,ex[0].group&&!ex[0].winner?"repeat":"new",ex[0].group?"group":"personal"),"ghost"),btn("예시 기록 삭제",()=>{clear("example");transient.example=[];renderHistory()},"quiet"));}
 }
 $("#start-real").onclick=()=>prep("real",null,"new","group");$("#start-personal").onclick=()=>prep("real");$("#start-practice").onclick=()=>prep("example");$("#start-demo").onclick=replay;
 function freshness(){const age=(Date.now()-Date.parse(DATA.generated_at))/86400000,week=(Date.now()-Date.parse(DATA.week))/86400000;$("#freshness").textContent=!navigator.onLine?"오프라인 · 포함된 마지막 성공 데이터":(!Number.isFinite(age)||age>8||week>14)?"갱신 지연 가능 · 최신 성공 확인 불가":"공개 생성 "+DATA.generated_at.slice(0,10)+" UTC · 접속 시 API 재호출 없음"}
 addEventListener("online",freshness);addEventListener("offline",freshness);freshness();renderHistory();
})();
