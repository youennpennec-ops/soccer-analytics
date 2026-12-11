/* Elo V1.0 — domestic league baseline, no home bonus. */
(function(root){
"use strict";
const aliases={"fr1":"l_3FJFUl","fr2":"l_0275VP","en1":"l_4WFCIZ","en2":"l_4DWyTT","de1":"l_1Isor4","de2":"l_3hvsne","it1":"l_0ALvwF","it2":"l_0jy5yE","es1":"l_0ErfuF","es2":"l_3kyHLd","nl1":"l_4H43wr","pt1":"l_4QexZg","be1":"l_2L6d1F","at1":"l_3zsMpo","tr1":"l_0S1uaf","ch1":"l_4d6Bwl","gr1":"l_3xwVF2","sc1":"l_1LMdEO","dk1":"l_49Zmno","cz1":"l_0F4I4F","hr1":"l_2tFk9k","rs1":"l_2xBPKk"};
const leagues=new Set(Object.values(aliases));
const canonical=c=>aliases[c]||c;
const expected=(a,b)=>1/(1+10**((b-a)/400));
function analyze(history,fixtures=[],now=Date.now()){
 const ratings=new Map(), predictions=new Map(), seen=new Map();
 for(const g of [...(history||[]),...fixtures]){
 if(!g?.id||!g.home?.id||!g.away?.id||!leagues.has(canonical(g.competition))||!Number.isFinite(Date.parse(g.kickoff)))continue;
 if(g.season&&g.season!=="2026/2027")continue;
 const old=seen.get(g.id);if(!old||g.status==="finished"||old.status!=="finished")seen.set(g.id,g);
 }
 const rows=[...seen.values()].sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff));
 const get=(c,t)=>ratings.get(c+"|"+t)||{elo:1500,n:0};
 for(let i=0;i<rows.length;){
 const time=Date.parse(rows[i].kickoff);let j=i;const updates=new Map();
 while(j<rows.length&&Date.parse(rows[j].kickoff)===time){
 const g=rows[j++],c=canonical(g.competition),h=get(c,g.home.id),a=get(c,g.away.id),e=expected(h.elo,a.elo);
 const score=/^(\d+)\s*-\s*(\d+)$/.exec(g.score||"");
 const finished=g.status==="finished"&&score&&time<now;
 const outcome=finished?(+score[1]>+score[2]?1:+score[1]<+score[2]?0:0.5):null;
 predictions.set(g.id,{id:g.id,homeElo:h.elo,awayElo:a.elo,homeN:h.n,awayN:a.n,gap:Math.abs(h.elo-a.elo),favorite:h.elo>a.elo?"home":h.elo<a.elo?"away":null,eligible:h.n>=10&&a.n>=10,expectedHome:e,outcome});
 if(finished){const delta=20*(outcome-e);for(const [t,d] of [[g.home.id,delta],[g.away.id,-delta]]){const key=c+"|"+t,u=updates.get(key)||{delta:0,n:0};u.delta+=d;u.n++;updates.set(key,u)}}
 }
 for(const [key,u] of updates){const old=ratings.get(key)||{elo:1500,n:0};ratings.set(key,{elo:old.elo+u.delta,n:old.n+u.n})}i=j;
 }
 return {ratings,predictions};
}
function summarize(predictions,minGap=0){const out={n:0,wins:0,draws:0,losses:0};for(const p of predictions.values()){if(!p.eligible||!p.favorite||p.outcome===null||p.gap<minGap)continue;out.n++;if(p.outcome===0.5)out.draws++;else if((p.outcome===1)===(p.favorite==="home"))out.wins++;else out.losses++}return {...out,winRate:out.n?out.wins/out.n:null,doubleChanceRate:out.n?(out.wins+out.draws)/out.n:null}}
const api={analyze,summarize,expected,canonical};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.EloEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this);
