/* Football V2 - isolated, deterministic, pre-match only. */
(function(root){
"use strict";
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const num=x=>x==null||String(x).trim()===""?null:/^\d+(\.\d+)?$/.test(String(x).trim())?Number(x):null;
const clamp=x=>Math.max(0,Math.min(100,x));
function build(history,calendar,stats,cutoff){
 const until=Date.parse(cutoff); if(!Number.isFinite(until))throw Error("cutoff required");
 const all=new Map(),ratings=new Map(),rows=new Map();
 for(const g of [...(history.games||[]),...(calendar.games||[])])if(g.id&&g.status==="finished"&&Date.parse(g.kickoff)<until&&/^\d+\s*-\s*\d+$/.test(g.score||""))all.set(g.id,g);
 const games=[...all.values()].sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff));
 const rating=id=>ratings.get(id)??1500;
 for(const g of games){
 const h=g.home.id,a=g.away.id,[hg,ag]=g.score.split("-").map(Number),rh=rating(h),ra=rating(a);
 const items=new Map();for(const group of (stats.matches?.[g.id]?.periods||[]).filter(p=>p.period==="All").flatMap(p=>p.groups||[]))for(const item of group.items||[])items.set(item.key,item);
 const get=(k,s)=>num(items.get(k)?.[s]);
 for(const [id,opp,side,gf,ga,or] of [[h,a,"home",hg,ag,ra],[a,h,"away",ag,hg,rh]]){
 const other=side==="home"?"away":"home";
 const row={id:g.id,date:g.kickoff,competition:g.competition,opponent:opp,opponentElo:or,side,gf,ga,points:gf>ga?3:gf===ga?1:0};
 for(const [k,key] of [["xg","expected_goals"],["shots","total_shots"],["sot","ShotsOnTarget"]]){row[k]=get(key,side);row[k+"Against"]=get(key,other);}
 if(!rows.has(id))rows.set(id,[]);rows.get(id).push(row);
 }
 const delta=20*((hg>ag?1:hg===ag?.5:0)-1/(1+10**((ra-rh-60)/400)));ratings.set(h,rh+delta);ratings.set(a,ra-delta);
 }
 function sample(id,n,side){return (rows.get(id)||[]).filter(r=>!side||r.side===side).slice(-n).reverse();}
 function form(id,n,side){const r=sample(id,n,side),out={n:r.length};for(const k of ["points","gf","ga","xg","xgAgainst","shots","shotsAgainst","sot","sotAgainst","opponentElo"]){const v=r.map(x=>x[k]).filter(Number.isFinite);out[k]={mean:avg(v),n:v.length};}return out;}
 function market(id,n,side,key,line,direction="over"){if(!Number.isFinite(line)||!["over","under"].includes(direction))throw Error("invalid market");const r=sample(id,n,side),values=r.map(x=>key==="totalGoals"?x.gf+x.ga:key==="totalShots"||key==="totalSot"?(()=>{const k=key==="totalShots"?"shots":"sot";return Number.isFinite(x[k])&&Number.isFinite(x[k+"Against"])?x[k]+x[k+"Against"]:null})():x[key]).filter(Number.isFinite);const wins=values.filter(v=>direction==="over"?v>line:v<line),push=values.filter(v=>v===line).length;return {requested:n,matches:r.length,available:values.length,wins:wins.length,push,rate:values.length>push?wins.length/(values.length-push):null,mean:avg(values),margin:values.length?(direction==="over"?avg(values)-line:line-avg(values)):null,pile:wins.filter(v=>direction==="over"?v===Math.floor(line)+1:v===Math.ceil(line)-1).length,values};}
 function matchup(h,a){const hf=form(h,10,"home"),af=form(a,10,"away"),h5=form(h,5),a5=form(a,5),h10=form(h,10),a10=form(a,10);const blend=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)?(x+y)/2:null;const hg=blend(hf.gf.mean,af.ga.mean),ag=blend(af.gf.mean,hf.ga.mean);return {home:{elo:rating(h),ratedGames:(rows.get(h)||[]).length,form5:h5,form10:h10,form20:form(h,20),venue:hf},away:{elo:rating(a),ratedGames:(rows.get(a)||[]).length,form5:a5,form10:a10,form20:form(a,20),venue:af},eloGap:rating(h)-rating(a)+60,goalIndicators:{home:hg,away:ag,total:hg!==null&&ag!==null?hg+ag:null},shotIndicators:{home:blend(hf.shots.mean,af.shotsAgainst.mean),away:blend(af.shots.mean,hf.shotsAgainst.mean)},xgIndicators:{home:blend(hf.xg.mean,af.xgAgainst.mean),away:blend(af.xg.mean,hf.xgAgainst.mean)},h2h:sample(h,Infinity).filter(r=>r.opponent===a).slice(0,5),experimental:true};}
 return {sample,form,market,matchup,uniqueGames:games.length};
}
const api={build};if(typeof module!=="undefined")module.exports=api;else root.FootballV2=api;
})(typeof globalThis!=="undefined"?globalThis:this);
