const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('../js/cross-engine.js');
const history=JSON.parse(fs.readFileSync('data/history.json')),stats=JSON.parse(fs.readFileSync('data/team_stats.json')),games=JSON.parse(fs.readFileSync('data/games.json')).games;
const src=fs.readFileSync('js/app.js','utf8'),ctx={history,competition:'all',venue:'all',period:'10',Date,Number,Set,Math};vm.createContext(ctx);vm.runInContext(src.match(/const nationalLeagueIds=new Set\(.*?\);/)[0]+src.slice(0,src.indexOf('function renderSharedFilters(')),ctx);
assert.equal(E.numeric(null),null);assert.equal(E.numeric(''),null);assert.equal(E.numeric('0'),0);assert.deepEqual(E.summarize([0,null,5,7],4),{n:3,k:2,p:2/3*100,mean:4});
for(const id of ['m_2Hvwlr','m_3tud4E','m_20P8vs']){
 const g=games.find(x=>x.id===id);assert(g);
 for(const scope of ['all','national','europe'])for(const venue of ['all','match']){
 const opts={period:'10',venue},rows=E.analyze(g,scope,opts,ctx.selectedHistory,stats);
 assert(rows.length>0);
 for(const x of rows){const sides=x.side==='away'?['away','home']:['home','away'];const expected=sides.map((side,i)=>{const ms=ctx.selectedHistory(g,side,{...opts,competition:scope});assert(ms.length<=10);assert.equal(new Set(ms.map(m=>m.id)).size,ms.length);assert(ms.every(m=>Date.parse(m.kickoff)<Date.parse(g.kickoff)));if(venue==='match')assert(ms.every(m=>m[side].id===g[side].id));const vals=ms.map(m=>{const p=E.pair(m,x.key,stats);if(x.side==='total')return p.every(Number.isFinite)?p[0]+p[1]:null;const own=m.home.id===g[side].id?0:1;return p[i?1-own:own]}).filter(Number.isFinite);return {n:vals.length,k:vals.filter(v=>v>x.threshold).length,mean:vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null}});for(const [i,v] of [x.a,x.b].entries()){assert.equal(v.n,expected[i].n);assert.equal(v.k,expected[i].k);assert.equal(v.mean,expected[i].mean)}assert.equal(x.cross,x.a.mean===null||x.b.mean===null?null:(x.a.mean+x.b.mean)/2)}
 if(venue==='all'){const x=rows.find(x=>x.key==='ShotsOnTarget'&&x.side==='total'&&x.threshold===8.5);console.log(g.home.name,g.away.name,scope,JSON.stringify(x))}
 }
}
console.log('PASS cross engine real fixtures');
