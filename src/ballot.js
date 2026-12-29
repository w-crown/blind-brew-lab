"use strict";
(()=>{
 const d=document,$=s=>d.querySelector(s),main=$("#participant");let challenge;
 const el=(t,txt="",attrs={})=>{const x=d.createElement(t);if(txt)x.textContent=txt;Object.entries(attrs).forEach(([k,v])=>x.setAttribute(k,v));return x};
 const btn=(txt,fn,cls="cta")=>{const b=el("button",txt,{type:"button",class:cls});b.onclick=fn;return b};
 try{const prefix="#vote=";if(!location.hash.startsWith(prefix))throw Error("진행자가 준 참가 링크를 다시 열어 주세요.");challenge=GroupCup.challenge(GroupCup.decode(location.hash.slice(prefix.length)));}
 catch(e){main.replaceChildren(el("h1","참가 링크 확인"),el("p",e.message,{class:"error"}));return}
 main.replaceChildren();
 const mode=el("span",challenge.example?"예시 모임 · 실제 시음 아님":"블라인드 모임",{class:"mode"+(challenge.example?" example":"")});
 main.append(mode,el("p","BLIND CUP CLUB / 참가자 "+challenge.seat,{class:"kicker"}),el("h1","어느 잔이 더 좋았나요?"),el("p","컵 이름은 공개하지 않습니다. 같은 조건에서 마신 뒤 한 표를 선택하세요.",{class:"stage-desc"}));
 const panel=el("section","",{class:"stage-card"}),grid=el("div","",{class:"vote-grid"}),choices=[],conf=el("div","",{class:"confidence"}),confidenceButtons=[];
 const error=el("div","",{id:"participant-error"});let choice=null,confidence=null;
 for(const value of ["A","B","tie"]){const b=btn(value==="tie"?"차이 없음":value+" 선택",()=>{choice=value;error.replaceChildren();choices.forEach(z=>{const yes=z.dataset.value===value;z.classList.toggle("selected",yes);z.setAttribute("aria-pressed",String(yes))})},"vote-option");b.dataset.value=value;b.setAttribute("aria-pressed","false");
  if(value!=="tie"){const cup=el("div","",{class:"ballot-cup"});cup.append(el("span","CUP"),el("strong",value),el("i"));b.prepend(cup)};choices.push(b);grid.append(b)}
 for(const [text,n] of [["낮음",1],["보통",2],["높음",3]]){const b=btn(text,()=>{confidence=n;error.replaceChildren();confidenceButtons.forEach(z=>{const yes=Number(z.dataset.value)===n;z.classList.toggle("selected",yes);z.setAttribute("aria-pressed",String(yes))})},"chip");b.dataset.value=n;b.setAttribute("aria-pressed","false");confidenceButtons.push(b);conf.append(b)}
 panel.append(grid,el("h3","얼마나 확신하시나요?"),conf,error,btn("익명 투표 코드 만들기",()=>{try{const value=GroupCup.encode(GroupCup.ballot(challenge,choice,confidence));panel.replaceChildren(el("h2","투표 코드 준비 완료"),el("p","아래 코드를 복사해 진행자에게 전달하세요. 앱은 코드를 자동 전송하거나 서버에 저장하지 않습니다."));const tx=el("textarea","",{id:"vote-code",readonly:"",rows:"4","aria-label":"익명 투표 코드"});tx.value=value;const note=el("p","",{class:"smallprint"});panel.append(tx,btn("코드 공유 / 복사",async()=>{if(navigator.share){try{await navigator.share({title:"한잔판정 익명 투표 코드",text:value});note.textContent="공유 화면을 열었습니다. 진행자에게 전달 여부를 확인하세요.";return}catch(e){if(e.name==="AbortError"){note.textContent="공유를 취소했습니다.";return}}}try{await navigator.clipboard.writeText(value);note.textContent="복사했습니다. 진행자에게 전달하세요."}catch{tx.focus();tx.select();note.textContent="코드가 선택되었습니다. 기기에서 복사하세요."}}),note,el("p","참가 번호와 세션 토큰만 포함합니다. 이름, 후보, AI 언급 수는 포함하지 않습니다. 한 참가 링크당 한 표를 수합합니다.",{class:"smallprint"}));}
 catch(e){error.replaceChildren(el("p",e.message,{class:"error"}))}}),el("p",challenge.example?"예시 투표입니다. 실제 시음 결과가 아닙니다.":"개인정보 입력 없이 투표합니다. 결과는 진행자가 모임에서 개봉합니다.",{class:"smallprint"}));
 main.append(panel,el("p","링크를 받은 참가자끼리 수합하는 자율 투표이며, 계정 인증 또는 악의적 위조 방지는 제공하지 않습니다.",{class:"smallprint"}));
})();
