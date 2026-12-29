"use strict";
const GroupCup=(()=>{
 const TOKEN=/^[0-9a-f]{32}$/;
 const keys=(a,b)=>Object.keys(a).sort().join("|")===b.slice().sort().join("|");
 // Strict transport schema; these are correlation tokens, not signatures or identity proof.
 function challenge(c){
  if(!c||!keys(c,["v","session","token","seat","example"])||c.v!==1||!TOKEN.test(c.session)||!TOKEN.test(c.token)||!Number.isInteger(c.seat)||c.seat<1||c.seat>6||typeof c.example!=="boolean")throw Error("참가 링크 형식이 올바르지 않습니다.");
  return c;
 }
 function encode(x){return btoa(JSON.stringify(x)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"")}
 function decode(s){if(typeof s!=="string"||s.length<40||s.length>1024||!/^[A-Za-z0-9_-]+$/.test(s))throw Error("코드 형식이 올바르지 않습니다.");try{return JSON.parse(atob(s.replaceAll("-","+").replaceAll("_","/")))}catch{throw Error("코드를 다시 확인해 주세요.")}}
 function create(session,tokens,example){if(!TOKEN.test(session)||tokens.length<2||tokens.length>6||new Set(tokens).size!==tokens.length||typeof example!=="boolean")throw Error("모임 설정 오류");
  return {session,example,seats:tokens.map((token,i)=>challenge({v:1,session,token,seat:i+1,example})),votes:[],closed:false};
 }
 function ballot(c,choice,confidence){challenge(c);if(!["A","B","tie"].includes(choice)||![1,2,3].includes(confidence))throw Error("선택과 확신을 입력하세요.");return {...c,choice,confidence}}
 function accept(g,code){
  if(g.closed)throw Error("이미 투표가 마감되었습니다.");
  const v=decode(code.trim());
  if(!v||!keys(v,["v","session","token","seat","example","choice","confidence"]))throw Error("투표 코드 항목이 올바르지 않습니다.");
  const c=challenge({v:v.v,session:v.session,token:v.token,seat:v.seat,example:v.example});
  if(c.session!==g.session||c.example!==g.example)throw Error("다른 모임 또는 다른 모드의 코드입니다.");
  if(!g.seats.some(s=>s.token===c.token&&s.seat===c.seat))throw Error("등록되지 않은 참가 링크입니다.");
  if(g.votes.some(s=>s.token===c.token||s.seat===c.seat))throw Error("이미 수합한 참가 코드입니다.");
  const verified=ballot(c,v.choice,v.confidence);g.votes.push(verified);return verified.seat;
 }
 function close(g){if(g.closed||g.votes.length<2)throw Error("2표 이상 수합해야 마감할 수 있습니다.");g.closed=true;}
 function result(g){if(!g.closed)throw Error("먼저 투표를 마감하세요.");
  const count={A:0,B:0,tie:0};g.votes.forEach(x=>count[x.choice]++);
  const winner=count.A>count.B&&count.A>count.tie?"A":count.B>count.A&&count.B>count.tie?"B":null;
  return {count,winner,received:g.votes.length,expected:g.seats.length,confidence:g.votes.reduce((s,x)=>s+x.confidence,0)/g.votes.length};
 }
 return {challenge,encode,decode,create,ballot,accept,close,result};
})();
if(typeof module!=="undefined")module.exports=GroupCup;
