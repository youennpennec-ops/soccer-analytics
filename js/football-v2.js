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

 function trends(h,a){
 const m=matchup(h,a),H=m.home,A=m.away;
 const valid=(f,k)=>f[k].n>=3?f[k].mean:null;
 const diff=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)?x-y:null;
 const team=t=>({points:diff(valid(t.form5,"points"),valid(t.form10,"points")),attack:diff(valid(t.form5,"xg"),valid(t.form10,"xg")),defence:diff(valid(t.form10,"xgAgainst"),valid(t.form5,"xgAgainst"))});
 const home=team(H),away=team(A),signals=[],warnings=[];
 const enough=H.ratedGames>=10&&A.ratedGames>=10;
 const xh=m.xgIndicators.home,xa=m.xgIndicators.away;
 const xgOK=[H.venue,A.venue].every(f=>f.xg.n>=5&&f.xgAgainst.n>=5);
 const goalsOK=H.venue.n>=5&&A.venue.n>=5;
 const xTotal=xgOK?xh+xa:null,gTotal=goalsOK?m.goalIndicators.total:null;
 if(enough&&Math.abs(m.eloGap)>=75){const side=m.eloGap>0?"home":"away",other=side==="home"?"away":"home";const t=side==="home"?home:away;const f=side==="home"?H:A,o=other==="home"?H:A;
 if(t.points!==null&&t.points<-.4)warnings.push("Favori ELO en baisse de résultats");
 if(xgOK&&(side==="home"?xh-xa:xa-xh)>.25&&f.form5.points.mean>=o.form5.points.mean)signals.push({type:"domination",side});else warnings.push("Avantage ELO non confirmé par la forme ou les xG");
 }else if(enough)signals.push({type:"rapport_de_force_proche"});
 if(xTotal!==null&&gTotal!==null){if(xTotal>=3&&gTotal>=2.8)signals.push({type:"match_ouvert"});else if(xTotal<=2.2&&gTotal<=2.3)signals.push({type:"match_ferme"});else if(Math.abs(xTotal-gTotal)>.7)warnings.push("Buts et xG divergent");}
 if(!enough)warnings.push("Historique ELO insuffisant");if(!xgOK)warnings.push("Couverture xG domicile/extérieur insuffisante");
 return {signals,warnings,home,away,coverage:{homeGames:H.ratedGames,awayGames:A.ratedGames,homeVenue:H.venue.n,awayVenue:A.venue.n,xgOK,goalsOK},indicators:{xTotal,gTotal,eloGap:m.eloGap},experimental:true};
 }

 function radar(fixture,quote,asOf){
 const now=Date.parse(asOf),kick=Date.parse(fixture?.kickoff),captured=Date.parse(quote?.capturedAt);
 if(!fixture?.home?.id||!fixture?.away?.id||!Number.isFinite(now)||now!==until||!(captured<=now&&now<kick))return [];
 const h=fixture.home.id,a=fixture.away.id,t=trends(h,a),out=[];
 const map={OVER_UNDER:["totalGoals","totalGoals"],HOME_OVER_UNDER:["gf","ga"],AWAY_OVER_UNDER:["ga","gf"],SHOTS_OVER_UNDER:["totalShots","totalShots"],HOME_SHOTS_OVER_UNDER:["shots","shotsAgainst"],AWAY_SHOTS_OVER_UNDER:["shotsAgainst","shots"],SHOTS_ON_TARGET_OVER_UNDER:["totalSot","totalSot"],HOME_SHOTS_ON_TARGET_OVER_UNDER:["sot","sotAgainst"],AWAY_SHOTS_ON_TARGET_OVER_UNDER:["sotAgainst","sot"]};
 for(const m of quote.markets||[]){const keys=map[m.canonicalMarket];if(!keys||m.period!=="FULL_TIME")continue;
 for(const s of m.selections||[]){if(!Number.isFinite(s.odds)||s.odds<1.5||!Number.isFinite(s.line)||s.line%1!==.5||!["OVER","UNDER"].includes(s.canonicalOutcome))continue;
 const dir=s.canonicalOutcome.toLowerCase(),pair=(n,venue)=>[market(h,n,venue?"home":null,keys[0],s.line,dir),market(a,n,venue?"away":null,keys[1],s.line,dir)];
 const l5=pair(5),l10=pair(10),l20=pair(20),venue=pair(10,true);
 if(l10.some(x=>x.available<5))continue;
 const rate=(p,n)=>p.reduce((sum,x)=>sum+(x.rate??0)*Math.min(1,x.available/n),0)/2;
 const scale=keys[0].toLowerCase().includes("shots")?3:keys[0].toLowerCase().includes("sot")?1.5:1;
 const margin=Math.min(...l10.map(x=>x.margin)),fragility=avg(l10.map(x=>x.wins?x.pile/x.wins:1));
 const context=t.signals.some(x=>x.type==="match_ouvert")&&keys[0]==="totalGoals"?(dir==="over"?10:0):t.signals.some(x=>x.type==="match_ferme")&&keys[0]==="totalGoals"?(dir==="under"?10:0):0;
 const parts={history:40*(.3*rate(l5,5)+.5*rate(l10,10)+.2*rate(l20,20)),venue:20*rate(venue,10),margin:20*Math.max(0,Math.min(1,margin/scale)),robustness:10*(1-fragility),context};
 const score=Math.round(clamp(Object.values(parts).reduce((x,y)=>x+y,0)-Math.min(10,t.warnings.length*3)));
 out.push({market:m.canonicalMarket,line:s.line,direction:dir,odds:s.odds,score,parts,l5,l10,l20,venue,margin,fragility,warnings:t.warnings,capturedAt:quote.capturedAt,experimental:true});
 }}
 return out.sort((a,b)=>b.score-a.score);
 }
 return {sample,form,market,matchup,trends,radar,uniqueGames:games.length};
}
const api={build};if(typeof module!=="undefined")module.exports=api;else root.FootballV2=api;
})(typeof globalThis!=="undefined"?globalThis:this);
