"use strict";
const FitLogic=(()=>{
const fields=["type","fit","pattern","neck","fabric"],slots=["top","bottom","outer"];
function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function distance(a,b){if(!a||!b)return .5;const x=rgb(a),y=rgb(b);return Math.sqrt(x.reduce((n,v,i)=>n+(v-y[i])**2,0))/441.6729559}
function compare(a,b){if(a.slot!==b.slot)return null;const known=fields.filter(k=>a[k]&&b[k]),match=known.filter(k=>a[k]===b[k]);const c=1-distance(a.hex,b.hex);return {score:(known.length?match.length/known.length:.25)*.75+c*.25,known,match,color:c}}
function similar(anchor,items,budget,cheap=false){return items.filter(x=>x.id!==anchor.id&&x.slot===anchor.slot&&x.price<=budget&&(!cheap||!Number.isFinite(anchor.price)||x.price<anchor.price)).map(x=>({...x,match:compare(anchor,x)})).filter(x=>!anchor.type||x.type===anchor.type).sort((a,b)=>b.match.score-a.match.score||a.price-b.price||a.id.localeCompare(b.id))}
function colorFit(a,b){const d=distance(a,b);return 1-Math.abs(d-.30)}
function score(items,mood,hex,brandCounts,fitPref){let points=0;for(const x of items){points+=(x.mood||[]).includes(mood)?4:1;if(fitPref&&x.fit===fitPref)points+=3;points+=x.hex&&hex?colorFit(x.hex,hex)*2:0;points+=(brandCounts[x.brand]||0)*.10}for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)points+=colorFit(items[i].hex,items[j].hex);return points}
function outfits(catalog,opt){const {budget,mood,hex,anchor,owned={},outer=false,brandCounts={},fitPref=""}=opt;
 if(!Number.isFinite(budget)||budget<0)return [];
 const opts=slots.map(s=>{if(anchor?.slot===s)return [anchor];if(owned[s])return [{id:"owned-"+s,slot:s,name:"보유 "+({top:"상의",bottom:"하의",outer:"아우터"}[s]),price:0,hex:owned[s],owned:true,mood:[mood]}];return s==="outer"&&!outer?[null]:catalog.filter(x=>x.slot===s&&Number.isFinite(x.price))});
 if(opts.some(x=>!x.length))return [];
 let rows=[];for(const a of opts[0])for(const b of opts[1])for(const c of opts[2]){const v=[a,b,c].filter(Boolean);if(v.some(x=>!Number.isFinite(x.price)))continue;const total=v.reduce((n,x)=>n+x.price,0);if(total<=budget)rows.push({items:v,total,score:score(v,mood,hex,brandCounts,fitPref)})}
 return rows.sort((a,b)=>b.score-a.score||a.total-b.total||a.items.map(x=>x.id).join().localeCompare(b.items.map(x=>x.id).join()))
}
function alternate(rows,first){const ids=new Set(first.items.filter(x=>!x.anchor&&!x.owned).map(x=>x.id));return rows.find(r=>r.items.some(x=>!ids.has(x.id)&&!x.anchor&&!x.owned)&&r.items.filter(x=>!x.anchor&&!x.owned).every(x=>!ids.has(x.id)))||rows.find(r=>r.items.map(x=>x.id).join()!==first.items.map(x=>x.id).join())||null}
function safeURL(s){try{const u=new URL(s);return (u.protocol==="https:"&&u.username===""&&u.password==="")?u:null}catch{return null}}
function lookup(s,items){const u=safeURL(s);if(!u)return null;return items.find(x=>{const a=new URL(x.url);if(u.hostname.endsWith(".uniqlo.com")&&a.hostname.endsWith(".uniqlo.com"))return u.pathname===a.pathname&&u.searchParams.get("colorDisplayCode")===a.searchParams.get("colorDisplayCode");if(u.hostname==="www.spao.com"&&a.hostname==="www.spao.com")return u.pathname===a.pathname&&u.searchParams.get("itemNo")===a.searchParams.get("itemNo");return u.href===a.href})||null}
function palette(img){const m=new Map();for(let i=0;i<img.length;i+=4){if(img[i+3]<80)continue;const a=[img[i],img[i+1],img[i+2]];if(a.every(v=>v>245))continue;const key=a.map(v=>Math.min(255,Math.round(v/32)*32)).join(",");m.set(key,(m.get(key)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,n])=>({hex:"#"+k.split(",").map(v=>Number(v).toString(16).padStart(2,"0")).join(""),n}))}
function recolor(data,hex){const target=rgb(hex),lum=(x)=>.2126*x[0]+.7152*x[1]+.0722*x[2];let base=lum(target),sum=0,n=0;for(let i=0;i<data.length;i+=4)if(data[i+3]>30){sum+=lum([data[i],data[i+1],data[i+2]]);n++}const old=n?sum/n:128;const out=new Uint8ClampedArray(data);for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const delta=(lum([data[i],data[i+1],data[i+2]])-old)*.88;for(let j=0;j<3;j++)out[i+j]=target[j]+delta}return out}
function brandContext(data,mood,items){
 const q=data.questions[mood==="work"||mood==="date"?0:1],api=data.api?.status==="verified"?data.api.questions.find(x=>x.slug===q.slug):null;
 const counts=api?Object.fromEntries(api.rows.map(x=>[x.name,24*x.count/api.N])):Object.fromEntries(Object.entries(q.rows).map(([name,x])=>[name,x.count]));
 const ordered=api?[...api.rows].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"ko")):Object.entries(q.rows).map(([name,x])=>({name,...x})).sort((a,b)=>a.rank-b.rank);
 const available=ordered.filter(x=>items.some(i=>i.brand===x.name));const selected=available[0]||null;
 const tied=api&&selected?available.filter(x=>x.count===selected.count).map(x=>x.name):[];
 return {q,api,counts,selected,unavailable:ordered.filter(x=>!available.includes(x)).filter(x=>api?selected&&x.count>selected.count:selected&&x.rank<selected.rank).map(x=>x.name),tied}
}
return {distance,compare,similar,outfits,alternate,safeURL,lookup,palette,recolor,brandContext}
})();if(typeof module!=="undefined")module.exports=FitLogic;
