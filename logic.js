"use strict";
const FitLogic=(()=>{
const fields=["type","fit","pattern","neck","fabric"],slots=["top","bottom","outer"];
function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function distance(a,b){if(!a||!b)return .5;const x=rgb(a),y=rgb(b);return Math.sqrt(x.reduce((n,v,i)=>n+(v-y[i])**2,0))/441.6729559}
function compare(a,b){if(a.slot!==b.slot)return null;const known=fields.filter(k=>a[k]&&b[k]),match=known.filter(k=>a[k]===b[k]);const c=1-distance(a.hex,b.hex);return {score:(known.length?match.length/known.length:.25)*.75+c*.25,known,match,color:c}}
function similar(anchor,items,budget,cheap=false){return items.filter(x=>!["discontinued","option-unverified"].includes(x.sale_status)&&x.id!==anchor.id&&x.slot===anchor.slot&&x.price<=budget&&(!cheap||!Number.isFinite(anchor.price)||x.price<anchor.price)).map(x=>({...x,match:compare(anchor,x)})).filter(x=>!anchor.type||x.type===anchor.type).sort((a,b)=>b.match.score-a.match.score||a.price-b.price||a.id.localeCompare(b.id))}
function colorFit(a,b){const d=distance(a,b);return 1-Math.abs(d-.30)}
function score(items,mood,hex,brandCounts,fitPref){let points=0;for(const x of items){points+=(x.mood||[]).includes(mood)?4:1;if(fitPref&&x.fit===fitPref)points+=3;points+=x.hex&&hex?colorFit(x.hex,hex)*2:0;points+=(brandCounts[x.brand]||0)*.10}for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)points+=colorFit(items[i].hex,items[j].hex);return points}
const sizeRanks=["XS","S","M","L","XL","2XL","3XL","4XL","5XL","6XL"];
const normalizeSize=x=>String(x||"").trim().toUpperCase().replace(/^XXXXXXL$/,"6XL").replace(/^XXXXXL$/,"5XL").replace(/^XXXXL$/,"4XL").replace(/^XXXL$/,"3XL").replace(/^XXL$/,"2XL");
function sizeStatus(item,wanted){if(!wanted||wanted==="판매처 확인"||item.owned||item.anchor)return "not-requested";if(!item.sizes)return "unknown";const norm=normalizeSize;const range=item.sizes.split(/[–—~-]/).map(norm),w=sizeRanks.indexOf(norm(wanted));if(range.length!==2||range.some(x=>!sizeRanks.includes(x))||w<0)return "unknown";return w>=sizeRanks.indexOf(range[0])&&w<=sizeRanks.indexOf(range[1])?"listed":"outside"}
function measurementResult(item,body){
 if(item.owned||item.anchor)return {status:"not-applicable",matches:[]};
 const chart=item.size_chart;
 if(!chart||chart.kind!=="body-cm")return {status:"no-chart",matches:[]};
 const fields=chart.fields||[],used=fields.filter(k=>Number.isFinite(body?.[k]));
 if(!used.length)return {status:"need-measurement",matches:[],fields};
 const missing=fields.filter(k=>!used.includes(k));
 const matches=chart.rows.filter(row=>used.every(k=>Array.isArray(row[k])&&body[k]>=row[k][0]&&body[k]<=row[k][1])).map(row=>row.size);
 const unavailable=matches.filter(sz=>(chart.out_of_stock||[]).some(z=>normalizeSize(z)===normalizeSize(sz)));const available=matches.filter(sz=>!unavailable.includes(sz));return {status:matches.length?(available.length?(missing.length?"partial":"match"):"out-of-stock"):"outside-chart",matches,available,unavailable,used,missing,fields};
}
function isSizeEligible(item,wanted,body,onlyMeasured=false){
 const state=sizeStatus(item,wanted);
 if(state==="outside"||(sizeRanks.indexOf(normalizeSize(wanted))>=6&&state!=="listed")||(item.size_chart?.out_of_stock||[]).some(z=>normalizeSize(z)===normalizeSize(wanted)))return false;
 const r=measurementResult(item,body);
 if(r.status==="outside-chart"||r.status==="out-of-stock")return false;
 return !onlyMeasured || !Object.values(body||{}).some(Number.isFinite)||r.status==="match";
}
function garmentTradeoff(before,after){const known=["type","fit","neck","fabric","pattern"], labels={type:"의류 종류",fit:"핏",neck:"목 디자인",fabric:"재질",pattern:"패턴"};const differences=known.filter(k=>before[k]&&after[k]&&before[k]!==after[k]).map(k=>labels[k]+": "+before[k]+" → "+after[k]);const unknown=known.filter(k=>!before[k]||!after[k]).map(k=>labels[k]);return {sameType:!!before.type&&before.type===after.type, sameKnownFit:!!before.fit&&before.fit===after.fit, differences,unknown}}
function outfits(catalog,opt){const {budget,mood,hex,anchor,owned={},outer=false,brandCounts={},fitPref=""}=opt;
 if(!Number.isFinite(budget)||budget<0)return [];
 const opts=slots.map(s=>{if(anchor?.slot===s)return [anchor];if(owned[s])return [{id:"owned-"+s,slot:s,name:"보유 "+({top:"상의",bottom:"하의",outer:"아우터"}[s]),price:0,hex:owned[s],owned:true,mood:[mood]}];return s==="outer"&&!outer?[null]:catalog.filter(x=>!["discontinued","option-unverified"].includes(x.sale_status)&&x.slot===s&&Number.isFinite(x.price)&&isSizeEligible(x,opt.sizes?.[s],opt.body,opt.onlyMeasured))});
 if(opts.some(x=>!x.length))return [];
 let rows=[];for(const a of opts[0])for(const b of opts[1])for(const c of opts[2]){const v=[a,b,c].filter(Boolean);if(v.some(x=>!Number.isFinite(x.price)))continue;if(v.some(x=>x.audience==="man")&&v.some(x=>x.audience==="woman"))continue;const total=v.reduce((n,x)=>n+x.price,0);if(total<=budget)rows.push({items:v,total,score:score(v,mood,hex,brandCounts,fitPref)+v.reduce((n,x)=>n+(measurementResult(x,opt.body).status==="match"?2:0),0)})}
 return rows.sort((a,b)=>b.score-a.score||a.total-b.total||a.items.map(x=>x.id).join().localeCompare(b.items.map(x=>x.id).join()))
}
function alternate(rows,first){const ids=new Set(first.items.filter(x=>!x.anchor&&!x.owned).map(x=>x.id));return rows.find(r=>r.items.some(x=>!ids.has(x.id)&&!x.anchor&&!x.owned)&&r.items.filter(x=>!x.anchor&&!x.owned).every(x=>!ids.has(x.id)))||rows.find(r=>r.items.map(x=>x.id).join()!==first.items.map(x=>x.id).join())||null}
function safeURL(s){try{const u=new URL(s);return (u.protocol==="https:"&&u.username===""&&u.password==="")?u:null}catch{return null}}
function lookup(s,items){const u=safeURL(s);if(!u)return null;return items.find(x=>{const a=new URL(x.url);if(u.hostname.endsWith(".uniqlo.com")&&a.hostname.endsWith(".uniqlo.com"))return u.pathname===a.pathname&&u.searchParams.get("colorDisplayCode")===a.searchParams.get("colorDisplayCode");if(u.hostname==="www.spao.com"&&a.hostname==="www.spao.com")return u.pathname===a.pathname&&u.searchParams.get("itemNo")===a.searchParams.get("itemNo");return u.href===a.href})||null}
function palette(img){const m=new Map();for(let i=0;i<img.length;i+=4){if(img[i+3]<80)continue;const a=[img[i],img[i+1],img[i+2]];if(a.every(v=>v>245))continue;const key=a.map(v=>Math.min(255,Math.round(v/32)*32)).join(",");m.set(key,(m.get(key)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,n])=>({hex:"#"+k.split(",").map(v=>Number(v).toString(16).padStart(2,"0")).join(""),n}))}
function recolor(data,hex){const target=rgb(hex),lum=(x)=>.2126*x[0]+.7152*x[1]+.0722*x[2];let base=lum(target),sum=0,n=0;for(let i=0;i<data.length;i+=4)if(data[i+3]>30){sum+=lum([data[i],data[i+1],data[i+2]]);n++}const old=n?sum/n:128;const out=new Uint8ClampedArray(data);for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const delta=(lum([data[i],data[i+1],data[i+2]])-old)*.88;for(let j=0;j<3;j++)out[i+j]=target[j]+delta}return out}
function brandContext(data,mood,items,questionKey=null){
 const q=data.questions[questionKey==="everyday"?0:questionKey==="value"?1:mood==="work"||mood==="date"?0:1],api=data.api?.status==="verified"?data.api.questions.find(x=>x.slug===q.slug):null;
 const counts=api?Object.fromEntries(api.rows.map(x=>[x.name,24*x.count/api.N])):Object.fromEntries(Object.entries(q.rows).map(([name,x])=>[name,x.count]));
 const ordered=api?[...api.rows].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"ko")):Object.entries(q.rows).map(([name,x])=>({name,...x})).sort((a,b)=>a.rank-b.rank);
 const available=ordered.filter(x=>items.some(i=>i.brand===x.name));const selected=available[0]||null;
 const tied=api&&selected?available.filter(x=>x.count===selected.count).map(x=>x.name):[];
 return {q,api,counts,selected,unavailable:ordered.filter(x=>!available.includes(x)).filter(x=>api?selected&&x.count>selected.count:selected&&x.rank<selected.rank).map(x=>x.name),tied}
}
function shoppingDecision(data,catalog,opt,questionKey){
 const bc=brandContext(data,opt.mood,catalog,questionKey),base={...opt,brandCounts:bc.counts};
 const universe=outfits(catalog,{...base,budget:1e8}),within=universe.filter(x=>x.total<=opt.budget);
 const occasion=x=>x.items.every(v=>v.owned||v.anchor||(v.mood||[]).includes(opt.mood));
 const withinOccasion=within.filter(occasion),allOccasion=universe.filter(occasion);
 const chosen=withinOccasion[0]||within[0]||null;
 const cheapest=rows=>rows.reduce((a,b)=>!a||b.total<a.total?b:a,null);
 const minimum=cheapest(allOccasion),fallbackMinimum=cheapest(universe);
 const lower=chosen?withinOccasion.filter(x=>x.total<chosen.total).sort((a,b)=>a.total-b.total)[0]||null:null;
 const brandRows=bc.api?bc.api.rows:[],brands=brandRows.map(x=>{
  const products=catalog.filter(y=>y.brand===x.name),same=outfits(products,{...base,budget:1e8}).filter(occasion),min=cheapest(same);
  return {name:x.name,count:x.count,N:bc.api.N,products:products.length,minimum:min?.total??null,within:min?min.total<=opt.budget:false,ids:min?.items.map(v=>v.id)||[]}
 });
 const exactCount=withinOccasion.length;
 return {questionKey,context:bc,chosen,minimum,fallbackMinimum,lower,brands,exactCount,withinCount:within.length,strict:!!withinOccasion.length};
}
function sameItems(a,b){return !!a&&!!b&&a.items.map(x=>x.id).join("|")===b.items.map(x=>x.id).join("|")}
function planDiff(a,b){if(!a||!b)return [];return b.items.map(x=>({before:a.items.find(y=>y.slot===x.slot)||null,after:x})).filter(x=>x.before?.id!==x.after.id)}
function comparePlans(data,catalog,opt,key,selected=null){
 const base=shoppingDecision(data,catalog,opt,key),otherKey=key==="everyday"?"value":"everyday",other=shoppingDecision(data,catalog,opt,otherKey);
 const cur=selected||base.chosen;
 const strict=r=>r?.items.every(x=>x.owned||x.anchor||(x.mood||[]).includes(opt.mood));
 const candidates=outfits(catalog,{...opt,brandCounts:base.context.counts});
 // Same slots, same other products, current situation tags, cheaper; no cross-classification changes.
 const fixedClass=r=>!cur||!cur.items.some(x=>x.audience==="man"||x.audience==="woman")||!r.items.some(x=>x.audience==="man"||x.audience==="woman")||cur.items.some(x=>(x.audience==="man"||x.audience==="woman")&&r.items.some(y=>y.audience===x.audience));
 const cheaper=cur?candidates.filter(r=>r.total<cur.total&&strict(r)&&fixedClass(r)&&r.items.length===cur.items.length&&planDiff(cur,r).length===1).map(r=>{const x=planDiff(cur,r)[0];return {r,t:garmentTradeoff(x.before,x.after)}}).sort((a,b)=>a.r.total-b.r.total||b.r.score-a.r.score):[];
 const same=cheaper.filter(x=>x.t.sameType).sort((a,b)=>Number(b.t.sameKnownFit)-Number(a.t.sameKnownFit)||a.r.total-b.r.total)[0];
 const different=cheaper.find(x=>!x.t.sameType);
 const one=same?.r||null, tradeoff=different?.r||null;
 const owned=[];
 for(const slot of ["top","bottom","outer"]){if(opt.owned?.[slot]||!cur?.items.some(x=>x.slot===slot&&x.price>0))continue;
  const x=cur.items.find(x=>x.slot===slot);
  // Counterfactual keeps all other selected products fixed. It does not assume existing garment purchase or aesthetic match.
  const r={items:cur.items.map(y=>y.slot===slot?{...y,id:"owned-"+slot,name:"보유 "+({top:"상의",bottom:"하의",outer:"아우터"}[slot]),price:0,hex:y.hex,owned:true,brand:null,url:null}:y),total:cur.total-x.price,score:cur.score};
  owned.push({slot,amount:x.price,plan:r,source:x});
 }
 return {base,otherKey,other,cur,one,tradeoff,owned,changed:cur&&other.chosen?!sameItems(cur,other.chosen):false,baseContextChanged:base.chosen&&other.chosen?!sameItems(base.chosen,other.chosen):false};
}
return {sizeStatus,normalizeSize,measurementResult,isSizeEligible,garmentTradeoff,distance,compare,similar,outfits,alternate,safeURL,lookup,palette,recolor,brandContext,shoppingDecision,sameItems,planDiff,comparePlans}
})();if(typeof module!=="undefined")module.exports=FitLogic;
