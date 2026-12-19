const leagueAliases={"ucl":"l_0bfbkO","uel":"l_38d9HA","uecl":"l_2WZ2tt","fr1":"l_3FJFUl","fr2":"l_0275VP","en1":"l_4WFCIZ","en2":"l_4DWyTT","de1":"l_1Isor4","de2":"l_3hvsne","it1":"l_0ALvwF","it2":"l_0jy5yE","es1":"l_0ErfuF","es2":"l_3kyHLd","nl1":"l_4H43wr","pt1":"l_4QexZg","be1":"l_2L6d1F","at1":"l_3zsMpo","tr1":"l_0S1uaf","ch1":"l_4d6Bwl","gr1":"l_3xwVF2","sc1":"l_1LMdEO","dk1":"l_49Zmno","cz1":"l_0F4I4F","hr1":"l_2tFk9k","rs1":"l_2xBPKk"},leagueNames={"ucl":"Champions League","uel":"Europa League","uecl":"Conference League","fr1":"France · Ligue 1","fr2":"France · Ligue 2","en1":"Angleterre · Premier League","en2":"Angleterre · Championship","de1":"Allemagne · Bundesliga","de2":"Allemagne · 2. Bundesliga","it1":"Italie · Serie A","it2":"Italie · Serie B","es1":"Espagne · LaLiga","es2":"Espagne · LaLiga2","nl1":"Pays-Bas · Eredivisie","pt1":"Portugal · Liga Portugal","be1":"Belgique · Pro League","at1":"Autriche · Bundesliga","tr1":"Turquie · Süper Lig","ch1":"Suisse · Super League","gr1":"Grèce · Super League","sc1":"Écosse · Premiership","dk1":"Danemark · Superliga","cz1":"Tchéquie · 1. Liga","hr1":"Croatie · HNL","rs1":"Serbie · Super Liga"};
const domesticCodes=Object.keys(leagueAliases).filter(k=>!['ucl','uel','uecl'].includes(k));
// Filtres de référence partagés : compétition -> terrain -> période.
const EUROPE_IDS=new Set(['ucl','l_0bfbkO']); // Identifiants effectivement importés.
const CUP_IDS=new Set(); // Compléter au fur et à mesure des imports documentés.
const EUROPA_IDS=new Set(['uel','l_38d9HA']);
const CONFERENCE_IDS=new Set(['uecl','l_2WZ2tt']);
function competitionType(m){
 const id=typeof m==='string'?m:m.competition;
 if(domesticCodes.includes(id)||domesticCodes.some(k=>leagueAliases[k]===id)||nationalLeagueIds.has(id))return 'national';
 if(EUROPE_IDS.has(id))return 'ucl';
 if(EUROPA_IDS.has(id))return 'uel';
 if(CONFERENCE_IDS.has(id))return 'uecl';
 if(CUP_IDS.has(id))return 'cup';
 const name=(history?.competitions?.[id]?.name||'').toLowerCase();
 if(/champions league/.test(name))return 'ucl';
 if(/europa league/.test(name))return 'uel';
 if(/conference league/.test(name))return 'uecl';
 if(/(?:cup|coupe|pokal|copa del rey|coppa italia|fa cup)/.test(name))return 'cup';
 return 'unknown';
}
function matchesCompetition(m,scope){
 if(scope==='all')return true;
 if(leagueAliases[scope])return m.competition===scope||m.competition===leagueAliases[scope];
 const t=competitionType(m);
 if(scope==='europe')return ['ucl','uel','uecl'].includes(t);
 if(scope==='national')return t==='national';
 if(scope==='cup')return t==='cup';
 return t===scope;
}
function selectedHistory(g,side,opts={}){
 if(!history?.games)return [];
 const id=g[side].id,scope=opts.competition??competition,place=opts.venue??venue,window=opts.period??period;
 const cutoff=Math.min(Date.parse(g.kickoff),Date.now()),seen=new Set();
 return history.games.filter(m=>{
   if(!m?.id||seen.has(m.id)||m.id===g.id||m.status!=='finished'||!(Date.parse(m.kickoff)<cutoff))return false;
   if(m.home?.id!==id&&m.away?.id!==id)return false;
   if(!matchesCompetition(m,scope))return false;
   if(place==='match'&&m[side]?.id!==id)return false;
   if(!/^\d+\s*-\s*\d+$/.test(m.score||''))return false;
   seen.add(m.id);return true;
 }).sort((a,b)=>Date.parse(b.kickoff)-Date.parse(a.kickoff)).slice(0,window==='season'?undefined:Number(window));
}
function renderSharedFilters(root,g){
 if(!history||!['preview','form','stats','players','impact','matchanalysis'].includes(panel))return;
 const bar=el('div','','history-controls shared-filters');
 for(const p of ['5','10','20','season']){const b=el('button',p==='season'?'Saison':'L'+p);b.setAttribute('aria-selected',String(period===p));b.onclick=()=>{period=p;render()};bar.append(b)}
 bar.append(select([['all','Global'],['match','Domicile / Extérieur']],venue,v=>venue=v,'Lieu des rencontres'));
 bar.append(select([['all','Toutes compétitions'],['national','Championnat national'],['cup','Coupe nationale'],['europe','Europe (toutes)'],['ucl','Champions League'],['uel','Europa League'],['uecl','Conference League'],...domesticCodes.map(k=>[k,leagueNames[k]])],competition,v=>competition=v,'Compétition'));
 root.append(bar);
 if(panel==='players'&&playerView==='load')root.append(el('small','Charge de jeu : période glissante 30 jours, indépendante du filtre L5/L10/L20.','notice'));
 if(panel==='impact'&&['radar','events','peers'].includes(impactView))root.append(el('small','Impact : analyse jusqu’à L20 pour certains indicateurs.','notice'));
}

const $=id=>document.getElementById(id);let panel='preview';let history=null,historyError=false,period='10',venue='all',competition='all';let games=[],active=null,selected=new Set();try{selected=new Set(JSON.parse(localStorage.getItem('soccer-selected')||'[]'))}catch{}
const day=t=>new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
$('date').value=day(Date.now());$('date').onchange=render;$('league').onchange=render;$('all').onclick=()=>{$('date').value='';render()};
function el(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
function logo(t){const img=document.createElement('img');img.alt='';if(t.logo&&/^https:\/\//.test(t.logo))img.src=t.logo;else img.hidden=true;img.onerror=()=>{img.hidden=true};return img}
let calendarProfiles=new Map(),calendarProfileHistory=null,calendarProfileStats=null;
function cachedCalendarProfile(g){if(calendarProfileHistory!==history||calendarProfileStats!==teamStats){calendarProfiles.clear();calendarProfileHistory=history;calendarProfileStats=teamStats}if(!calendarProfiles.has(g.id))calendarProfiles.set(g.id,calendarProfile(g));return calendarProfiles.get(g.id)}
function visible(){const filter=$('profile-filter')?.value||'all';return games.filter(g=>($('league').value==='all'||($('league').value==='europe'?['ucl','uel','uecl'].includes(g.competition):$('league').value==='main'?domesticCodes.slice(0,10).includes(g.competition):$('league').value==='secondary'?domesticCodes.slice(10).includes(g.competition):g.competition===$('league').value))&&(!$('date').value||day(g.kickoff)===$('date').value)&&(filter==='all'||cachedCalendarProfile(g).labels.includes(filter))&&(!betclicOnly||hasBetclicOdds(g)))}
$('profile-filter').onchange=render;
function save(){try{localStorage.setItem('soccer-selected',JSON.stringify([...selected]))}catch{}}
$('toggle').onclick=()=>{const list=visible();const all=list.every(g=>selected.has(g.id));for(const g of list){if(all)selected.delete(g.id);else selected.add(g.id)}save();render()};
$('cross-open').onclick=()=>{crossMode=!crossMode;render()};
function route(){active=new URLSearchParams(location.hash.slice(1)).get('match');panel=new URLSearchParams(location.hash.slice(1)).get('tab')==='odds'?'odds':'preview';const match=games.find(x=>x.id===active);if(match)competition=match.competition;render()}
function openMatch(id){if(active===id){render();return}location.hash='match='+encodeURIComponent(id)}
function back(){location.hash=''}
window.addEventListener('hashchange',route);
active=new URLSearchParams(location.hash.slice(1)).get('match');if(new URLSearchParams(location.hash.slice(1)).get('tab')==='odds')panel='odds';
function render(){const list=visible(),chosen=list.filter(g=>selected.has(g.id));const g=games.find(x=>x.id===active);$('calendar').hidden=!!g;$('detail').hidden=!g;$('detail').replaceChildren();
if(!g){const oddsFilter=$('betclic-only');if(oddsFilter){oddsFilter.setAttribute('aria-pressed',String(betclicOnly));oddsFilter.textContent=(betclicOnly?'✓ ':'')+'Cotes Betclic disponibles'+(betclicSiteState==='ready'?' ('+list.filter(hasBetclicOdds).length+')':'');oddsFilter.disabled=betclicSiteState!=='ready';} $('cross-open').setAttribute('aria-selected',String(crossMode));$('tabs').hidden=crossMode;$('toggle').hidden=crossMode;if(crossMode){renderCrossDay();return}$('tabs').replaceChildren();$('analysis').replaceChildren();$('analysis').append(chatExportButton(chosen,'Exporter la sélection pour ChatGPT'));$('status').textContent=list.length+' rencontre(s) · '+chosen.length+' favorite(s)';$('toggle').disabled=!list.length;$('toggle').textContent=list.length&&chosen.length===list.length?'Tout décocher':'Tout cocher';
for(const m of list){const card=el('div','','match');card.style.background='#172338';card.style.border='1px solid #35445c';card.style.borderRadius='8px';const head=el('div','','match-head');const check=document.createElement('input');check.type='checkbox';check.checked=selected.has(m.id);check.setAttribute('aria-label','Favori '+m.home.name+' – '+m.away.name);check.onchange=()=>{if(check.checked)selected.add(m.id);else selected.delete(m.id);save();render()};head.append(el('span',new Date(m.kickoff).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'})),check);const b=el('button','','mini-teams');b.style.border='0';b.style.padding='0';b.style.width='100%';b.setAttribute('aria-label','Ouvrir '+m.home.name+' – '+m.away.name);for(const side of ['home','away']){const t=el('div','','mini-team');t.append(logo(m[side]),el('span',m[side].name));if(side==='away')b.append(el('span',m.score??'VS','mini-score'));b.append(t)}b.onclick=()=>openMatch(m.id);const leagueLabel=el('small',leagueNames[m.competition]||m.competition);leagueLabel.style.cssText='display:block;text-align:center;font-size:10px;color:#94a3b8;margin-bottom:4px';card.append(head,leagueLabel,b);const profile=cachedCalendarProfile(m);const summary=el('small',profile.labels.filter(k=>!(k==='favorite'&&profile.labels.includes('strongfavorite'))).map(k=>calendarProfileNames[k]+(['favorite','strongfavorite'].includes(k)&&profile.favorite?' : '+profile.favorite:'')).join(' · '));summary.style.cssText='display:block;font-size:10px;text-align:center;margin-top:5px;color:'+(profile.labels.includes('insufficient')?'#facc15':'#94a3b8');card.append(summary);if(hasBetclicOdds(m)){const quote=el('button','Cotes Betclic','betclic-card-link');quote.style.cssText='display:block;width:100%;margin-top:5px;border-color:#22d3ee;color:#67e8f9;font-size:12px;padding:5px';quote.onclick=()=>{location.hash='match='+encodeURIComponent(m.id)+'&tab=odds'};card.append(quote)}$('tabs').append(card)}return}
const root=$('detail'),nav=el('div','','match-nav'),ret=el('button','← Retour aux rencontres');ret.onclick=back;nav.append(ret);const switcher=document.createElement('select');switcher.setAttribute('aria-label','Changer de rencontre');const options=games.filter(m=>m.id===g.id||day(m.kickoff)===day(g.kickoff)||selected.has(m.id));for(const m of options){const o=el('option',m.home.name+' – '+m.away.name);o.value=m.id;switcher.append(o)}switcher.value=g.id;switcher.onchange=()=>openMatch(switcher.value);nav.append(switcher);nav.append(chatExportButton([g],'Exporter pour ChatGPT'));root.append(nav);
const row=el('div','','teams');for(const side of ['home','away']){const t=el('div','','team');t.append(logo(g[side]),el('div',g[side].name));if(panel==='preview'){renderTeamAlerts(g[side],t);const ref=associationFor(g,side);if(ref)t.append(el('small',ref.name+' · UEFA #'+ref.rank));const ranks=standings(g),idx=ranks.findIndex(x=>x.id===g[side].id);if(idx>=0&&ranks[idx].p)t.append(el('small','Compétition : '+(idx+1)+'e · '+ranks[idx].pts+' pts (historique)'));}if(side==='away'){const center=el('div','','team');center.append(el('small',leagueNames[g.competition]||g.competition),el('div',g.score??new Date(g.kickoff).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}),'score'),el('small',day(g.kickoff)+' · '+({not_started:'À venir',finished:'Terminé'}[g.status]||g.status)));row.append(center)}row.append(t)}root.append(row);
const groups=[['Dashboard',[['preview','Vue générale']]],['Analyse match',[['matchanalysis','Résultats et buts'],['stats','Statistiques']]],['Équipes',[['form','Forme'],['standings','Classement'],['h2h','Confrontations']]],['Joueurs',[['players','Performances'],['lineups','Compositions'],['impact','Impact']]],['Cotes',[['odds','Cotes']]],['Suivi',[['backtest','Backtesting']]]];const current=groups.find(x=>x[1].some(y=>y[0]===panel))||groups[0];const tabs=el('div','','context-tabs refonte-main');for(const group of groups){const b=el('button',group[0]);b.setAttribute('aria-selected',String(group===current));b.onclick=()=>{panel=group[1][0][0];render()};tabs.append(b)}root.append(tabs);if(current[1].length>1){const sub=el('div','','context-tabs refonte-sub');for(const [id,label] of current[1]){const b=el('button',label);b.setAttribute('aria-selected',String(panel===id));b.onclick=()=>{panel=id;render()};sub.append(b)}root.append(sub)}renderSharedFilters(root,g);if(panel==='matchanalysis')renderMatchAnalysis(g);else if(panel==='form')renderHistory(g);else if(panel==='preview')renderPreview(g);else if(panel==='standings')renderStandings(g);else if(panel==='players')renderPlayers(g);else if(panel==='lineups')renderLineups(g);else if(panel==='impact')renderImpact(g);else if(panel==='h2h')renderH2H(g);else if(panel==='odds')renderBetclicSnapshot(g,root);else if(panel==='backtest')renderBacktest(g);else if(panel==='stats'){try{renderTeamStats(g)}catch(e){console.error(e);root.append(el('p','Erreur de rendu des statistiques : '+e.message,'notice'))}}else root.append(el('p','Module à venir — données non intégrées.','notice'))}
// Export compact, reproductible, sans données postérieures au coup d'envoi.
function buildChatExport(g){
 const records={}, samples={};
 const scopes=[...new Set(['all',g.competition,competition])];
 for(const scope of scopes)for(const place of ['all','match'])for(const side of ['home','away']){
  const rows=selectedHistory(g,side,{competition:scope,venue:place,period:'season'});
  samples[[scope,place,side].join('|')]=rows.map(m=>{
   if(!records[m.id]){
    const d=teamStats?.matches?.[m.id];
    const items=d?.periods?.find(p=>p.period==='All')?.groups?.flatMap(group=>group.items)||[];
    records[m.id]={date:m.kickoff,competition:m.competition,home:m.home.name,away:m.away.name,homeId:m.home.id,awayId:m.away.id,score:m.score,statsHomeAway:Object.fromEntries(items.filter(i=>i.key).map(i=>[i.key,[i.home??null,i.away??null]]))};
   }
   return m.id;
  });
 }
 const cutoff=Math.min(Date.parse(g.kickoff),Date.now());
 const h2h=(history?.games||[]).filter(m=>m.status==='finished'&&Date.parse(m.kickoff)<cutoff&&((m.home?.id===g.home.id&&m.away?.id===g.away.id)||(m.home?.id===g.away.id&&m.away?.id===g.home.id))).map(m=>({date:m.kickoff,home:m.home.name,away:m.away.name,score:m.score}));
 return {match:{id:g.id,date:g.kickoff,competition:g.competition,home:g.home,away:g.away},filters:{period,venue,competition},coverage:{history:!!history,teamStats:!!teamStats},note:'Listes chronologiques décroissantes : prendre les 5, 10 ou 20 premiers IDs pour L5/L10/L20. Statistiques dans ordre domicile/extérieur du match historique. Valeurs absentes non imputées.',samples,records,h2h};
}
function chatExportButton(matches,label){
 const b=el('button',label);b.style.cssText='border:1px solid #22d3ee;color:#22d3ee;margin:6px 0';
 b.disabled=!matches.length||!history||!teamStats;
 b.title=b.disabled?'Sélectionner des rencontres et attendre le chargement des données':'Copier les historiques et statistiques au format JSON';
 b.onclick=async()=>{try{
 const payload=JSON.stringify({format:'Soccer Analytics export v1',generatedAt:new Date().toISOString(),matches:matches.map(buildChatExport)});
 if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(payload);
 else{const a=document.createElement('textarea');a.value=payload;document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();if(!ok)throw Error('Copie indisponible');}
 b.textContent='Copié ! '+matches.length+' rencontre(s)';
 }catch(e){b.textContent='Échec de copie : '+e.message;}};
 return b;
}
function sample(id,g,side){return selectedHistory(g,side).map(m=>{const s=/^(\d+)\s*-\s*(\d+)$/.exec(m.score);return m.home.id===id?[+s[1],+s[2],m.away.name,m.kickoff]:[+s[2],+s[1],m.home.name,m.kickoff]})}
function select(options,value,change,label){const s=document.createElement('select');s.setAttribute('aria-label',label);for(const [v,n] of options){const o=el('option',n);o.value=v;s.append(o)}s.value=value;s.onchange=()=>{change(s.value);render()};return s}

let matchAnalysisView='summary';
const nationalLeagueIds=new Set(["l_0F4I4F","l_4MU9Yh","l_3zsMpo","l_1Isor4","l_0uqFK8","l_4H43wr","l_2L6d1F","l_0ErfuF","l_4QexZg","l_3FJFUl","l_4WFCIZ","l_0ALvwF","l_3xwVF2","l_0S1uaf"]);
function renderMatchAnalysis(g){
 const root=$('detail');root.append(el('h2','Analyse match','history-title'));if(!history){root.append(el('p','Historique non disponible.','notice'));return}
 
 const tabs=el('div','','history-controls player-compact-controls');for(const [id,label] of [['summary','Synthèse'],['result','Résultats'],['goals','Buts'],['btts','BTTS / Défense']]){const b=el('button',label);b.setAttribute('aria-selected',String(matchAnalysisView===id));b.onclick=()=>{matchAnalysisView=id;render()};tabs.append(b)}root.append(tabs);
 const cut=Math.min(Date.parse(g.kickoff),Date.now());
 const matchLeague=leagueAliases[g.competition]||g.competition;
 function samples(side,scope){return selectedHistory(g,side,{competition:scope}).map(m=>{const s=/^(\d+)\s*-\s*(\d+)$/.exec(m.score);return m.home.id===g[side].id?[+s[1],+s[2]]:[+s[2],+s[1]]})}
 const scopes=[competition],data=Object.fromEntries(scopes.map(k=>[k,[samples('home',k),samples('away',k)]]));
 const compName=history.competitions[matchLeague]?.name||'Compétition du match';
 
 const metrics=[];const add=(cat,label,h,a)=>metrics.push({cat,label,h,a});
 add('result','1 · '+g.home.name+' gagne / '+g.away.name+' perd',(x,y)=>x>y,(x,y)=>x<y);add('result','X · Match nul',(x,y)=>x===y,(x,y)=>x===y);add('result','2 · '+g.home.name+' perd / '+g.away.name+' gagne',(x,y)=>x<y,(x,y)=>x>y);
 add('result','1X · Domicile ou nul',(x,y)=>x>=y,(x,y)=>x<=y);add('result','X2 · Extérieur ou nul',(x,y)=>x<=y,(x,y)=>x>=y);add('result','12 · Pas de nul',(x,y)=>x!==y,(x,y)=>x!==y);
 for(let n=0;n<=4;n++){add('goals','Total +'+n+',5',(x,y)=>x+y>n,(x,y)=>x+y>n);add('goals','Total −'+n+',5',(x,y)=>x+y<=n,(x,y)=>x+y<=n)}
 for(let n=0;n<=2;n++){for(const [side,name] of [['home',g.home.name],['away',g.away.name]]){add('goals',name+' +'+n+',5 but(s)',(x,y)=>(side==='home'?x:y)>n,(x,y)=>(side==='away'?x:y)>n);add('goals',name+' −'+n+',5 but(s)',(x,y)=>(side==='home'?x:y)<=n,(x,y)=>(side==='away'?x:y)<=n)}}
 add('btts','BTTS · Oui',(x,y)=>x>0&&y>0,(x,y)=>x>0&&y>0);add('btts','BTTS · Non',(x,y)=>x===0||y===0,(x,y)=>x===0||y===0);add('btts',g.home.name+' clean sheet',(x,y)=>y===0,(x,y)=>x===0);add('btts',g.away.name+' clean sheet',(x,y)=>x===0,(x,y)=>y===0);
 function freq(rows,fn){const n=rows.length,k=rows.filter(s=>fn(...s)).length;return {n,k,p:n?k/n*100:null}}
 function pair(m,k){return [freq(data[k][0],m.h),freq(data[k][1],m.a)]}
 function label(v){return v.n?Math.round(v.p)+' % ('+v.k+'/'+v.n+')':'— (0/0)'}
 function color(v){return v.n<5?'#94a3b8':v.p>=75?'#22d3ee':v.p>=60?'#facc15':'#fb923c'}
 const scopeLabels={europe:'Europe',national:'Championnat',all:'Toutes compétitions',cup:'Coupe nationale',ucl:'Champions League',uel:'Europa League',uecl:'Conference League'},shown=[competition];
 const coverage=el('div','','ma-coverage');for(const k of shown){const a=el('article','');a.append(el('strong',scopeLabels[k]),el('small',g.home.name+' '+data[k][0].length+' · '+g.away.name+' '+data[k][1].length+' matchs'));coverage.append(a)}root.append(coverage);
 function table(title,list){if(!list.length)return;const section=el('section','','ma-section');section.append(el('h3',title));const wrap=el('div','','ma-scroll'),t=el('table','','history-table ma-table'),h=el('tr',''),first=el('th','Indicateur');first.rowSpan=2;h.append(first);for(const k of shown){const th=el('th',scopeLabels[k]);th.colSpan=2;h.append(th)}const h2=el('tr','');for(const k of shown){h2.append(el('th',g.home.name),el('th',g.away.name))}const thead=el('thead','');thead.append(h,h2);t.append(thead);const body=el('tbody','');for(const m of list){const tr=el('tr','');tr.append(el('th',m.label));for(const k of shown)for(const v of pair(m,k)){const td=el('td',v.n?Math.round(v.p)+' %':'—');td.style.color=color(v);td.append(el('small',v.n?v.k+'/'+v.n:'Non couvert'));tr.append(td)}body.append(tr)}t.append(body);wrap.append(t);section.append(wrap);root.append(section)}
 if(matchAnalysisView==='summary'){const chosen=[competition];const values=m=>chosen.flatMap(k=>pair(m,k));const list=metrics.filter(m=>values(m).every(x=>x.n>=5&&x.p>=75)).sort((a,b)=>Math.min(...values(b).map(x=>x.p))-Math.min(...values(a).map(x=>x.p))).slice(0,6);if(list.length)table('Convergences ≥ 75 % · '+(scopeLabels[competition]),list);else root.append(el('p','Aucune convergence ≥75 % avec 5 observations minimum par équipe dans la compétition prioritaire.','notice'))}
 else if(matchAnalysisView==='goals'){const goals=metrics.filter(m=>m.cat==='goals');table('Total de buts du match',goals.slice(0,10));table('Buts · '+g.home.name,goals.slice(10).filter((m,i)=>i%4<2));table('Buts · '+g.away.name,goals.slice(10).filter((m,i)=>i%4>=2))}
 else if(matchAnalysisView==='result'){const list=metrics.filter(m=>m.cat==='result');table('Résultat 1X2',list.slice(0,3));table('Double chance',list.slice(3))}
 else table('BTTS et clean sheets',metrics.filter(m=>m.cat==='btts'));
 root.append(el('small','Fréquences historiques, non prédictives. Pour les buts par équipe et résultats, la colonne adverse représente le résultat inverse correspondant (ex. buts encaissés). Gris : moins de 5 matchs. Toutes compétitions recoupe les autres groupes.'));
}

function renderHistory(g){const root=$('detail');root.append(el('h2','Forme & récupération','history-title'));if(!history){root.append(el('p','Historique indisponible.','notice'));return}const grid=el('div','','dash-grid');for(const side of ['home','away']){const s=sample(g[side].id,g,side),card=el('article','','dash-card');card.append(el('strong',g[side].name),el('small',s.length+' matchs analysés'));const chips=el('div','','dash-chips');for(const m of s.slice(0,5)){const v=el('span',m[0]>m[1]?'V':m[0]===m[1]?'N':'D');v.className=m[0]>m[1]?'dash-win':m[0]===m[1]?'dash-draw':'dash-loss';chips.append(v)}card.append(chips);const avg=i=>s.length?(s.reduce((n,m)=>n+m[i],0)/s.length).toFixed(2):'—';card.append(el('small','Buts marqués / m. : '+avg(0)+' · Encaissés / m. : '+avg(1)));const fold=el('details','');fold.append(el('summary','Historique ('+s.length+')'));for(const m of s)fold.append(el('p',m[0]+'–'+m[1]+' · '+m[2]));card.append(fold);grid.append(card)}root.append(grid);renderRecovery(g,root);const btn=el('button','Résultats et fréquences ›');btn.onclick=()=>{panel='matchanalysis';render()};root.append(btn)}

function recovery(t,g){
 const target=Date.parse(g.kickoff),cut=Math.min(target,Date.now()),day=86400000;
 if(!history||!Array.isArray(history.games)||!Number.isFinite(target))return null;
 const seen=new Set(),matches=history.games.filter(m=>{const time=Date.parse(m.kickoff);if(m.id===g.id||seen.has(m.id)||!Number.isFinite(time)||time>=cut||!(m.home?.id===t.id||m.away?.id===t.id)||!/^\d+\s*-\s*\d+$/.test(m.score||''))return false;seen.add(m.id);return true}).sort((a,b)=>Date.parse(b.kickoff)-Date.parse(a.kickoff));
 const last=matches[0];return {last,rest:last?(target-Date.parse(last.kickoff))/day:null,counts:[7,14,30].map(n=>matches.filter(m=>Date.parse(m.kickoff)>=target-n*day).length),total:matches.length};
}
function renderRecovery(g,root){
 root.append(el('h2','Récupération & charge de matchs','history-title'));
 const a=recovery(g.home,g),b=recovery(g.away,g);
 if(!a||!b){root.append(el('p','Historique indisponible.','notice'));return}
 const table=el('table','','history-table'),head=el('tr','');for(const v of [g.home.name,'Indicateur',g.away.name])head.append(el('th',v));table.append(head);
 const fmt=x=>x===null?'—':x.toLocaleString('fr-FR',{maximumFractionDigits:1})+' j';
 const rows=[[fmt(a.rest),'Intervalle depuis le dernier match',fmt(b.rest)],...[7,14,30].map((n,i)=>[String(a.counts[i]),'Matchs sur '+n+' jours',String(b.counts[i])])];
 for(const [x,label,y] of rows){const tr=el('tr','');tr.append(el('td',x,'high'),el('td',label),el('td',y,'mid'));table.append(tr)}
 root.append(table);const grid=el('div','','recent');for(const [t,d] of [[g.home,a],[g.away,b]]){const card=el('article','');card.append(el('strong',t.name));const m=d.last;if(m){const opponent=m.home.id===t.id?m.away.name:m.home.name;card.append(el('p','Dernier match : '+opponent+' · '+m.score),el('p',new Date(m.kickoff).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})))}else card.append(el('p','Aucun résultat disponible'));card.append(el('small',d.total+' résultats historiques disponibles'));grid.append(card)}root.append(grid,el('small','Toutes compétitions couvertes, résultats connus uniquement. Intervalle entre coups d’envoi, pas un temps de repos physiologique. Comptages observés, potentiellement incomplets ; les rencontres futures intermédiaires ne sont pas incluses.'));
}
function renderH2H(g){
 const root=$('detail');root.append(el('h2','Confrontations directes','history-title'));
 if(!history||!Array.isArray(history.games)){root.append(el('p','Historique indisponible.','notice'));return}
 const cutoff=Math.min(Date.parse(g.kickoff),Date.now()),seen=new Set(),a=g.home.id,b=g.away.id;
 const matches=history.games.filter(m=>{if(m.id===g.id||seen.has(m.id)||!(Date.parse(m.kickoff)<cutoff)||!((m.home?.id===a&&m.away?.id===b)||(m.home?.id===b&&m.away?.id===a))||!/^\d+\s*-\s*\d+$/.test(m.score||''))return false;seen.add(m.id);return true}).sort((x,y)=>Date.parse(y.kickoff)-Date.parse(x.kickoff));
 root.append(el('small','Saison en cours · Toutes compétitions couvertes · '+matches.length+' confrontation(s) disponible(s) avant le match.'));
 if(!matches.length){root.append(el('p','Aucune confrontation directe dans l’historique disponible.','notice'));return}
 let w=0,d=0,l=0,ga=0,gb=0,over=0,btts=0;
 for(const m of matches){const [x,y]=m.score.split('-').map(Number),[u,v]=m.home.id===a?[x,y]:[y,x];ga+=u;gb+=v;if(u>v)w++;else if(u===v)d++;else l++;if(u+v>=3)over++;if(u>0&&v>0)btts++}
 const grid=el('div','','preview-grid');for(const [label,value] of [[g.home.name+' · Victoires',w],['Nuls',d],[g.away.name+' · Victoires',l],['Buts '+g.home.name,ga],['Buts '+g.away.name,gb],['Plus de 2,5 buts',over+'/'+matches.length],['Les deux marquent',btts+'/'+matches.length]]){const card=el('article','');card.append(el('small',label),el('h2',String(value),'high'));grid.append(card)}root.append(grid);
 const table=el('table','','history-table'),head=el('tr','');for(const label of ['Date','Domicile','Score','Extérieur','Compétition'])head.append(el('th',label));table.append(head);
 for(const m of matches){const tr=el('tr','');for(const value of [new Date(m.kickoff).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}),m.home.name,m.score,m.away.name,m.competition||'—'])tr.append(el('td',value));table.append(tr)}const scroll=el('div','','standings-scroll');scroll.append(table);root.append(scroll,el('small','Fréquences historiques, non probabilités. Couverture potentiellement incomplète.'));
}
let teamStats=null,statHalf='All',statView='summary';
function renderTeamStats(g){
 const root=$('detail');root.append(el('h2','Statistiques collectives','history-title'));
 if(!history||!teamStats){root.append(el('p','Statistiques ou historique non disponible.','notice'));return}
 const controls=el('div','','history-controls');controls.append(select([['All','Match entier'],['FirstHalf','1re mi-temps'],['SecondHalf','2e mi-temps']],statHalf,v=>statHalf=v,'Mi-temps'));root.append(controls);
 function rows(side){return selectedHistory(g,side).map(m=>{const d=teamStats.matches[m.id],id=g[side].id,s=d?.home_team?.id===id?'home':d?.away_team?.id===id?'away':null,items=d?.periods?.find(p=>p.period===statHalf)?.groups?.flatMap(group=>group.items)||[];return {m,s,items,id}})}
 const a=rows('home'),b=rows('away');
 function val(r,key,opp=false,pct=false){if(key==='goals'){if(statHalf!=='All')return null;const x=r.m.score.split('-').map(Number);return x[(r.m.home.id===r.id)!==opp?0:1]}if(!r.s)return null;const raw=r.items.find(i=>i.key===key)?.[opp?(r.s==='home'?'away':'home'):r.s];if(raw==null)return null;const m=String(raw).match(pct?/\((\d+(?:\.\d+)?)%\)/:/^\s*(\d+(?:\.\d+)?)(?:\s*%|\s*\([^)]*\))?\s*$/);return m?Number(m[1]):null}
 const groups=[['Attaque',[['Buts','goals'],['xG','expected_goals'],['Tirs','total_shots'],['Tirs cadrés','ShotsOnTarget'],['Grosses occasions','big_chance']]],['Défense',[['Buts concédés','goals',true],['xG concédés','expected_goals',true],['Tirs concédés','total_shots',true],['Tirs cadrés concédés','ShotsOnTarget',true],['Arrêts','keeper_saves']]],['Possession & passes',[['Possession (%)','BallPossesion'],['Passes','passes'],['Précision passes (%)','accurate_passes',false,true]]],['Corners & discipline',[['Corners','corners'],['Corners concédés','corners',true],['Fautes','fouls'],['Jaunes','yellow_cards'],['Rouges','red_cards']]]];
 root.append(el('small',g.home.name+' : '+a.length+' matchs · '+g.away.name+' : '+b.length+' matchs'));
 const nav=el('div','','history-controls');for(const [id,label] of [['summary','Synthèse'],['means','Moyennes'],['frequency','Régularité'],['totals','Totaux du match'],['cross','Attaque / Défense']]){const btn=el('button',label);btn.setAttribute('aria-selected',String(statView===id));btn.onclick=()=>{statView=id;render()};nav.append(btn)}root.append(nav);
 if(statView==='totals'){renderTotalStats(g,a,b,val,root);return}
 if(statView==='cross'){renderCrossStats(g,a,b,val,root);return}
 const wrap=el('div','','stat-compact');root.append(wrap);
 const head=el('div','','compare-head');head.append(el('strong',g.home.name,'high'),el('strong',g.away.name,'mid'));wrap.append(head);
 const thresholds=[['Buts marqués','goals',false,[0.5,1.5,2.5]],['Tirs','total_shots',false,[7.5,9.5,11.5,14.5]],['Tirs cadrés','ShotsOnTarget',false,[2.5,3.5,4.5,5.5]],['Corners','corners',false,[2.5,3.5,4.5,5.5,6.5]],['Corners concédés','corners',true,[2.5,4.5]],['Tirs concédés','total_shots',true,[9.5,12.5]],['Cartons jaunes','yellow_cards',false,[0.5,1.5,2.5]],['Fautes','fouls',false,[7.5,9.5,11.5]]];
 const values=(rs,key,opp,pct)=>rs.map(r=>val(r,key,opp,pct)).filter(v=>v!==null&&Number.isFinite(v));
 function meter(v,n,total,left,color,display){const box=el('div','','meter '+(left?'left ':''));box.style.color=color;box.append(el('span',display),el('small',n+'/'+total));const track=el('div','','track'),fill=el('div','','fill');fill.style.width=Math.max(0,Math.min(100,v))+'%';fill.style.background=color;track.append(fill);box.append(track);return box}
 function meanRow(label,key,opp,pct){if(key==='goals'&&statHalf!=='All')return;const x=values(a,key,opp,pct),y=values(b,key,opp,pct),avg=v=>v.length?v.reduce((s,n)=>s+n,0)/v.length:null,u=avg(x),v=avg(y),max=Math.max(u??0,v??0,0.001),fmt=n=>n===null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:2});const row=el('div','','compare-row');row.append(meter((u??0)/max*100,x.length,a.length,true,'#22d3ee',fmt(u)),el('div',label,'compare-label'),meter((v??0)/max*100,y.length,b.length,false,'#facc15',fmt(v)));wrap.append(row)}
 if(statView!=='frequency'){for(const [name,metrics] of groups){const chosen=statView==='summary'?metrics.filter(m=>['goals','expected_goals','total_shots','ShotsOnTarget','corners','yellow_cards','BallPossesion'].includes(m[1])):metrics;if(!chosen.length)continue;wrap.append(el('h3',name));for(const m of chosen)meanRow(...m)}}
 if(statView!=='means'){wrap.append(el('h3',statView==='summary'?'Tendances ≥ 75 %':'Fréquences de dépassement'));let count=0;for(const [label,key,opp,steps] of thresholds){if(key==='goals'&&statHalf!=='All')continue;for(const k of steps){const x=values(a,key,opp),y=values(b,key,opp),hits=v=>v.filter(n=>n>k).length,px=x.length?100*hits(x)/x.length:null,py=y.length?100*hits(y)/y.length:null;if(statView==='summary'&&!((x.length>=5&&px>=75)||(y.length>=5&&py>=75)))continue;const color=(p,n)=>p===null?'#64748b':n<5?'#94a3b8':p>=75?'#22d3ee':p>=60?'#facc15':'#fb923c';const row=el('div','','compare-row');row.append(meter(px??0,hits(x),x.length,true,color(px,x.length),px===null?'—':Math.round(px)+' %'),el('div',label+' > '+String(k).replace('.',','),'compare-label'),meter(py??0,hits(y),y.length,false,color(py,y.length),py===null?'—':Math.round(py)+' %'));wrap.append(row);count++}}if(!count)wrap.append(el('p','Aucune tendance répondant aux critères sur cet échantillon.'));wrap.append(el('small','Fréquences observées, non probabilités. Cyan ≥ 75 %, jaune ≥ 60 %, orange < 60 %. Gris : moins de 5 valeurs.'))}
 root.append(el('small','Source PitchAPI · n/N : valeurs disponibles / matchs sélectionnés. Données manquantes exclues, jamais remplacées par zéro. Précision des passes : moyenne des pourcentages par match.'));
}
fetch('data/team_stats.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{teamStats=d;render()}).catch(()=>{});

let playerView='summary',playerSide='home',playerChosen='',playerCache=new Map(),playerRequest=0;
function playerFile(id){if(!playerCache.has(id)){const promise=fetch('data/player_stats/'+encodeURIComponent(id)+'.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).catch(()=>{playerCache.delete(id);return null});playerCache.set(id,promise)}return playerCache.get(id)}
async function renderPlayers(g){
 const root=$('detail'),token=++playerRequest;root.append(el('h2','Statistiques individuelles','history-title'));if(!history){root.append(el('p','Historique indisponible.'));return}
 
 const nav=el('div','','history-controls player-compact-controls');nav.append(select([['summary','Synthèse'],['roster','Effectif'],['performance','Performances'],['regularity','Régularité'],['load','Charge de jeu']],playerView,v=>playerView=v,'Vue joueurs'));root.append(nav);
 const sides=el('div','','history-controls player-compact-controls');for(const side of ['home','away']){const b=el('button',g[side].name);b.setAttribute('aria-selected',String(playerSide===side));b.onclick=()=>{playerSide=side;playerChosen='';render()};sides.append(b)}root.append(sides);
 const body=el('div','','player-body');root.append(body);body.append(el('p','Chargement des joueurs…'));
 try{
 const id=g[playerSide].id,target=Date.parse(g.kickoff),cut=Math.min(target,Date.now()),seen=new Set();
 const all=selectedHistory(g,playerSide,{competition:'all',venue:'all',period:'season'});
 const selected=selectedHistory(g,playerSide);
 const matches=playerView==='load'?all.filter(m=>Date.parse(m.kickoff)>=target-30*86400000):selected;
 const files=[];for(let i=0;i<matches.length;i+=6){files.push(...await Promise.all(matches.slice(i,i+6).map(m=>playerFile(m.id))));if(token!==playerRequest||!body.isConnected)return}
 const map=new Map();let coverage=0;
 for(let i=0;i<files.length;i++){if(!Array.isArray(files[i]))continue;coverage++;const seenPlayers=new Set();for(const p of files[i]){if(p.team_id!==id||!p.player?.id||seenPlayers.has(p.player.id))continue;seenPlayers.add(p.player.id);const stats={};for(const group of p.stats||[])for(const item of Object.values(group.stats||{})){const s=item.stat;if(item.key&&s&&['integer','double','fractionWithPercentage','distance','speed','distanceWithPercentage'].includes(s.type)&&Number.isFinite(s.value))stats[item.key]=s.value}if(!(stats.minutes_played>0))continue;const entry=map.get(p.player.id)||{id:p.player.id,name:p.player.name,image:p.player.image_url,rows:[]};entry.rows.push({stats,match:matches[i]});map.set(entry.id,entry)}}
 if(token!==playerRequest||!body.isConnected)return;body.replaceChildren();body.append(el('small',coverage+'/'+matches.length+' matchs avec fichier joueurs · '+map.size+' joueurs ayant joué'));
 const roleNames={keeper:'Gardien',def:'Défenseur',mid:'Milieu',forward:'Attaquant',wing:'Ailier',unknown:'Non renseigné'};
 const currentLineup=lineupData?.matches?.[g.id]?.[playerSide];const roleFor=p=>{const override=window.playerRoleOverrides?.[p.id];if(override&&override!=='auto')return {role:override,source:'Profil manuel'};if(p.rows.some(r=>Number.isFinite(r.stats.saves)||Number.isFinite(r.stats.goals_prevented)))return {role:'keeper',source:'Statistiques gardien'};const sub=currentLineup?.subs?.find(x=>x.player_id===p.id);if(sub&&[0,1,2,3].includes(sub.position_id))return {role:['keeper','def','mid','forward'][sub.position_id],source:currentLineup.confirmed?'Banc officiel':'Banc prévisionnel'};const starter=currentLineup?.starters?.find(x=>x.player_id===p.id);if(starter){const lines=String(currentLineup.formation||'').split('-').map(Number),xs=[...new Set(currentLineup.starters.map(x=>x.pitch_x).filter(x=>Number.isFinite(x)&&x>0))].sort((a,b)=>a-b);const rank=xs.indexOf(starter.pitch_x);if(lines.length>=2&&lines.every(n=>Number.isInteger(n)&&n>0)&&lines.reduce((a,b)=>a+b,0)===10&&xs.length===lines.length+1&&rank>=0){return {role:rank===0?'keeper':rank===1?'def':rank===xs.length-1?'forward':'mid',source:currentLineup.confirmed?'Placement officiel':'Placement prévisionnel'}}}return {role:'unknown',source:'Poste non renseigné'}};
 const roleFilter=window.playerRoleFilter||'all';if(playerView==='roster'){body.append(select([['all','Tous les postes'],...Object.entries(roleNames)],roleFilter,v=>window.playerRoleFilter=v,'Filtre poste'))}
 const players=[...map.values()].filter(p=>playerView!=='roster'||roleFilter==='all'||roleFor(p).role===roleFilter).sort((a,b)=>b.rows.reduce((s,r)=>s+r.stats.minutes_played,0)-a.rows.reduce((s,r)=>s+r.stats.minutes_played,0));
 const fmt=v=>v==null?'—':v.toLocaleString('fr-FR',{maximumFractionDigits:2});const vals=(p,k)=>p.rows.map(r=>r.stats[k]).filter(Number.isFinite);const avg=(p,k)=>{const v=vals(p,k);return v.length?v.reduce((s,n)=>s+n,0)/v.length:null};
 const contribution=p=>{const rows=p.rows.filter(r=>Number.isFinite(r.stats.goals)&&Number.isFinite(r.stats.assists)),sum=(rs,k)=>rs.reduce((s,r)=>s+r.stats[k],0),minutes=sum(rows,'minutes_played'),goals=sum(rows,'goals'),assists=sum(rows,'assists'),total=goals+assists,hits=rows.filter(r=>r.stats.goals+r.stats.assists>0).length;return {n:rows.length,minutes,goals:rows.length?goals:null,assists:rows.length?assists:null,total:rows.length?total:null,ratio:minutes?90*total/minutes:null,perMatch:rows.length?total/rows.length:null,decisive:rows.length?100*hits/rows.length:null,hits,perGoal:total?minutes/total:null,goalRatio:minutes?90*goals/minutes:null,assistRatio:minutes?90*assists/minutes:null}};
 const sortState=window.playerSortState||(window.playerSortState={roster:{key:'minutes',dir:-1},load:{key:'30',dir:-1}});
 const sorting=sortState[playerView];
 const totalMinutes=p=>p.rows.reduce((s,r)=>s+r.stats.minutes_played,0);
 const loadMinutes=(p,n)=>p.rows.filter(r=>Date.parse(r.match.kickoff)>=target-n*86400000).reduce((s,r)=>s+r.stats.minutes_played,0);
 const sortValue=(p,k)=>k==='name'?p.name:k==='app'?p.rows.length:k==='minutes'?totalMinutes(p):k==='rating'?avg(p,'rating_title'):['7','14','30'].includes(k)?loadMinutes(p,Number(k)):(Object.hasOwn(contribution(p),k)?contribution(p)[k]:avg(p,k));
 if(sorting)players.sort((a,b)=>{const x=sortValue(a,sorting.key),y=sortValue(b,sorting.key);if(x==null)return y==null?0:1;if(y==null)return -1;return sorting.dir*(typeof x==='string'?x.localeCompare(y,'fr'):x-y)||a.name.localeCompare(b.name,'fr')});
 const metrics=[['Minutes','minutes_played'],['Note','rating_title'],['Buts','goals'],['Passes décisives','assists'],['xG + xA','xg_and_xa'],['xA','expected_assists'],['Passes réussies','accurate_passes'],['Occasions créées','chances_created'],['Dribbles réussis','dribbles_succeeded'],['Tacles','matchstats.headers.tackles'],['Interceptions','interceptions'],['Récupérations','recoveries'],['Dégagements','clearances'],['Duels gagnés','duel_won'],['Fautes','fouls'],['Arrêts','saves']];
 function showContribution(p){const previous=document.getElementById('player-contribution-dialog');if(previous)previous.remove();const dialog=el('dialog','','player-contribution-dialog');dialog.id='player-contribution-dialog';const close=el('button','Fermer ×');close.onclick=()=>dialog.close();dialog.append(close,el('h2',p.name));const d=contribution(p);dialog.append(el('p',d.hits+'/'+d.n+' matchs décisifs · '+fmt(d.perMatch)+' contribution / match'));const scroll=el('div','','player-scroll'),t=el('table','','history-table player-table'),h=el('tr','');for(const label of ['Date','Adversaire','Score','Min.','Buts','PD','Décisif'])h.append(el('th',label));t.append(h);for(const row of p.rows){const m=row.match,s=row.stats,known=Number.isFinite(s.goals)&&Number.isFinite(s.assists),hit=known&&s.goals+s.assists>0,tr=el('tr','');for(const value of [new Date(m.kickoff).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}),m.home.id===id?m.away.name:m.home.name,m.score,fmt(s.minutes_played),fmt(s.goals),fmt(s.assists)])tr.append(el('td',value));const status=el('td',known?(hit?'Oui':'Non'):'Non renseigné');status.style.color=!known?'#94a3b8':hit?'#22d3ee':'#fb923c';tr.append(status);t.append(tr)}scroll.append(t);dialog.append(scroll,el('small','Seules les apparitions avec buts et passes décisives renseignés entrent dans le calcul.'));dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal()}
 if(playerView==='summary'){
 const section=el('section','','player-summary');const heading=el('div','','player-summary-head');heading.append(el('h3',g[playerSide].name+' · Joueurs clés'),el('small',(period==='season'?'Saison':'L'+period)+' · '+coverage+'/'+matches.length+' matchs'));section.append(heading);
 const eligible=players.filter(p=>p.rows.length>=3&&totalMinutes(p)>=180),off=eligible.filter(p=>contribution(p).n>=3&&contribution(p).minutes>=180&&roleFor(p).role!=='keeper');
 const best=(list,fn)=>list.filter(p=>Number.isFinite(fn(p))).sort((a,b)=>fn(b)-fn(a))[0];
 const groups=new Map();function award(label,p,value){if(!p)return;const x=groups.get(p.id)||{p,items:[]};x.items.push([label,value]);groups.set(p.id,x)}
 award('Buteur',best(off,p=>contribution(p).goals),p=>fmt(contribution(p).goals)+' buts');award('B+PD /90',best(off,p=>contribution(p).ratio),p=>fmt(contribution(p).ratio));award('Décisif',best(off.filter(p=>contribution(p).n>=5),p=>contribution(p).decisive),p=>fmt(contribution(p).decisive)+' % ('+contribution(p).hits+'/'+contribution(p).n+')');award('Note moyenne',best(eligible.filter(p=>vals(p,'rating_title').length>=3),p=>avg(p,'rating_title')),p=>fmt(avg(p,'rating_title')));award('Temps de jeu',best(players,totalMinutes),p=>totalMinutes(p)+' min');
 const grid=el('div','','impact-grid');for(const {p,items} of groups.values()){const tile=el('article','','impact-compact'),h=el('div','','player-summary-head'),name=el('button',p.name);name.onclick=()=>{playerChosen=p.id;playerView='performance';render()};h.append(name,el('small',roleNames[roleFor(p).role]));tile.append(h,el('small',p.rows.length+' apparitions · '+totalMinutes(p)+' min'));const stats=el('div','','impact-mini-stats');for(const [label,fn] of items){const k=el('div',''),v=el('strong',fn(p));v.style.color=label==='Décisif'?(contribution(p).decisive>=75?'#22d3ee':contribution(p).decisive>=60?'#facc15':'#fb923c'):'#22d3ee';k.append(v,el('small',label));stats.append(k)}tile.append(stats);grid.append(tile)}section.append(grid);
 const nav=el('div','','impact-windows');for(const [view,label] of [['roster','Effectif complet ›'],['regularity','Régularité ›'],['load','Charge de jeu ›']]){const btn=el('button',label);btn.onclick=()=>{playerView=view;render()};nav.append(btn)}section.append(nav,el('small','Classements : 3 apparitions et 180 min minimum, sauf temps de jeu ; décisif : 5 apparitions renseignées. Ratios sur données disponibles.'));body.append(section);return;
 }
 const table=el('table','','history-table player-table');const head=el('tr','');const roleCols={keeper:[['Arrêts/m.','saves'],['Encaissés/m.','goals_conceded'],['Évités/m.','goals_prevented']],def:[['Tacles/m.','matchstats.headers.tackles'],['Interceptions/m.','interceptions'],['Dégagements/m.','clearances']],mid:[['Passes/m.','accurate_passes'],['Occasions/m.','chances_created'],['Récupérations/m.','recoveries']],forward:[['Buts','goals'],['B+PD/90','ratio'],['Décisif','decisive']],wing:[['B+PD','total'],['Dribbles/m.','dribbles_succeeded'],['Occasions/m.','chances_created']]};const custom=playerView==='roster'&&roleCols[roleFilter];const cols=playerView==='load'?[['Joueur','name'],['7 j','7'],['14 j','14'],['30 j','30']]:[['Joueur','name'],['App.','app'],['Min.','minutes'],['Note','rating'],...(custom||[['Buts','goals'],['PD','assists'],['B+PD','total'],['/match','perMatch'],['/90','ratio'],['Décisif','decisive']])];const headers=cols.map(x=>x[0]),keys=cols.map(x=>x[1]);for(const [i,h] of headers.entries()){const th=el('th','');if(sorting){const key=keys[i],active=sorting.key===key,btn=el('button',h+(active?(sorting.dir===1?' ↑':' ↓'):' ↕'),'player-sort');th.setAttribute('aria-sort',active?(sorting.dir===1?'ascending':'descending'):'none');btn.onclick=()=>{sorting.dir=active?-sorting.dir:key==='name'?1:-1;sorting.key=key;render()};th.append(btn)}else th.textContent=h;head.append(th)}table.append(head);
 for(const p of players){const tr=el('tr','');const td=el('td','');const b=el('button',p.name);b.onclick=()=>{playerChosen=p.id;playerView='performance';render()};td.append(b);if(playerView==='roster'){const rp=roleFor(p);const label=el('small',roleNames[rp.role],'player-position');label.title=rp.source;td.append(label)}tr.append(td);for(const key of keys.slice(1)){const d=contribution(p),v=sortValue(p,key),cell=el('td',fmt(v));if(key==='decisive'){cell.style.color=d.n<5?'#94a3b8':v>=75?'#22d3ee':v>=60?'#facc15':'#fb923c';const btn=el('button',fmt(v)+(v===null?'':' %')+' ('+d.hits+'/'+d.n+')','player-decisive');btn.style.color='inherit';btn.onclick=()=>showContribution(p);cell.replaceChildren(btn)}tr.append(cell)}table.append(tr)}
 if(playerView==='roster'||playerView==='load'){const scroll=el('div','','player-scroll');scroll.append(table);body.append(scroll)}
 else{if(playerChosen&&!players.some(p=>p.id===playerChosen)){const requested=[...(currentLineup?.starters||[]),...(currentLineup?.subs||[])].find(x=>x.player_id===playerChosen);if(requested){body.append(el('h3',requested.name),el('p','Aucune apparition avec minutes renseignées dans cette fenêtre. Modifie les filtres pour élargir la recherche.','notice'));const back=el('button','Retour aux compositions');back.onclick=()=>{panel='lineups';render()};body.append(back);return}}if(!players.some(p=>p.id===playerChosen))playerChosen=players[0]?.id||'';body.append(select(players.map(p=>[p.id,p.name]),playerChosen,v=>playerChosen=v,'Joueur'));const p=map.get(playerChosen);if(p){const d=contribution(p),profile=el('section','','player-profile'),identity=el('div','','pp-identity');if(p.image&&/^https:\/\/cdn\.pitchapi\.dev\//.test(p.image)){const img=el('img','');img.src=p.image;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();identity.append(img)}const info=el('div','');info.append(el('h2',p.name),el('small',g[playerSide].name+' · '+p.rows.length+'/'+matches.length+' apparitions · '+totalMinutes(p)+' min'),el('strong','★ '+fmt(avg(p,'rating_title'))+' · Note moyenne','high'));identity.append(info);const back=el('button','← Compositions','pp-back');back.onclick=()=>{panel='lineups';render()};identity.append(back);profile.append(identity);
 const tile=(label,value,color)=>{const x=el('div','','pp-tile');const v=el('strong',typeof value==='string'?value:fmt(value));if(color)v.style.color=color;x.append(v,el('small',label));return x};
 const color=d.n<5?'#94a3b8':d.decisive>=75?'#22d3ee':d.decisive>=60?'#facc15':'#fb923c';
 const roleOptions=[['auto','Automatique'],['forward','Attaquant'],['wing','Ailier'],['mid','Milieu'],['def','Défenseur'],['keeper','Gardien']];const roles=window.playerRoleOverrides||(window.playerRoleOverrides={});const detected=roleFor(p),role=roles[p.id]||'auto',effective=detected.role;const roleBar=el('div','','pp-role');roleBar.append(select(roleOptions,role,v=>roles[p.id]=v,'Poste'),el('small',roleNames[effective]+' · '+detected.source));profile.append(roleBar);
 const top=el('div','','pp-kpis');const decisive=tile('Matchs décisifs',d.decisive===null?'—':Math.round(d.decisive)+' %',color);const detail=el('button',d.hits+'/'+d.n+' · Détail');detail.onclick=()=>showContribution(p);decisive.append(detail);
 const metricTile=(label,k)=>tile(label,avg(p,k));const profiles={forward:[tile('Buts',d.goals),tile('Buts /90',d.goalRatio),metricTile('xG / match','expected_goals'),decisive],wing:[tile('Buts + PD',d.total),metricTile('Dribbles / match','dribbles_succeeded'),metricTile('Occasions / match','chances_created'),decisive],mid:[metricTile('Passes réussies / match','accurate_passes'),metricTile('xA / match','expected_assists'),metricTile('Occasions / match','chances_created'),metricTile('Récupérations / match','recoveries')],def:[metricTile('Tacles / match','matchstats.headers.tackles'),metricTile('Interceptions / match','interceptions'),metricTile('Dégagements / match','clearances'),metricTile('Récupérations / match','recoveries')],keeper:[metricTile('Arrêts / match','saves'),metricTile('Buts encaissés / match','goals_conceded'),metricTile('Buts évités / match','goals_prevented'),metricTile('Arrêts dans la surface / match','saves_inside_box')]};top.append(...(profiles[effective]||[tile('Buts',d.goals),tile('Passes déc.',d.assists),tile('Buts + PD',d.total),decisive]));profile.append(top);
 const efficiency=el('section','','pp-panel');efficiency.append(el('h3','Efficacité offensive'));const ratios=el('div','','pp-ratios');ratios.append(tile('B+PD / match',d.perMatch),tile('B+PD /90 min',d.ratio),tile('Min. / contribution',d.perGoal===null?null:Math.round(d.perGoal)));efficiency.append(ratios);const track=el('div','','pp-track'),fill=el('div','');fill.style.width=(d.decisive??0)+'%';fill.style.background=color;track.append(fill);efficiency.append(el('small',d.hits+'/'+d.n+' matchs décisifs · '+d.minutes+' min renseignées'),track);profile.append(efficiency);
 if(playerView==='performance'){const groups=el('div','','pp-groups');for(const [title,items] of [['Attaque',[['Buts /90',d.goalRatio],['xG + xA / match',avg(p,'xg_and_xa')],['Dribbles réussis',avg(p,'dribbles_succeeded')]]],['Création',[['PD /90',d.assistRatio],['xA / match',avg(p,'expected_assists')],['Occasions créées',avg(p,'chances_created')],['Passes réussies',avg(p,'accurate_passes')]]],['Défense',[['Tacles',avg(p,'matchstats.headers.tackles')],['Interceptions',avg(p,'interceptions')],['Récupérations',avg(p,'recoveries')],['Dégagements',avg(p,'clearances')],['Duels gagnés',avg(p,'duel_won')],['Fautes',avg(p,'fouls')]]],['Temps de jeu',[['Minutes / match',avg(p,'minutes_played')],['Apparitions',p.rows.length+'/'+matches.length]]],['Gardien',[['Arrêts',avg(p,'saves')]]]]){if(title==='Gardien'&&items.every(x=>x[1]===null))continue;const panel=el('section','','pp-panel');panel.append(el('h3',title));for(const [label,value] of items){const line=el('div','','pp-line');line.append(el('span',label),el('strong',typeof value==='string'?value:fmt(value)));panel.append(line)}groups.append(panel)}profile.append(groups)}body.append(profile);
 const t=el('table','','history-table player-table');const h=el('tr','');for(const label of playerView==='performance'?['Indicateur','Moyenne','Couverture']:['Indicateur','Fréquence','Réussites'])h.append(el('th',label));t.append(h);const thresholds=[['But','goals',0],['Passe décisive','assists',0],['Occasions créées','chances_created',0],['Tacles','matchstats.headers.tackles',0],['Interceptions','interceptions',0],['Récupérations','recoveries',2],['Fautes','fouls',0],['Arrêts','saves',2],['Minutes','minutes_played',59]];for(const [label,k,threshold] of playerView==='performance'?metrics:thresholds){const v=vals(p,k);const tr=el('tr','');if(playerView==='performance')tr.append(el('td',label),el('td',fmt(avg(p,k))),el('td',v.length+'/'+p.rows.length));else{const hits=v.filter(x=>x>threshold).length,pct=v.length?100*hits/v.length:null;const cell=el('td',pct===null?'—':Math.round(pct)+' %');cell.style.color=v.length<5?'#94a3b8':pct>=75?'#22d3ee':pct>=60?'#facc15':'#fb923c';tr.append(el('td',label+' > '+threshold),cell,el('td',hits+'/'+v.length))}t.append(tr)}if(playerView==='performance'){const details=el('details','','pp-coverage');details.append(el('summary','Détail des moyennes et couverture statistique'),t);body.append(details)}else body.append(t)}}
 if(!players.length)body.append(el('p','Aucun joueur avec minutes renseignées.'));
 if(playerView!=='load')body.append(el('small','Ratios et contributions calculés uniquement sur les apparitions avec buts et passes décisives renseignés.'));body.append(el('small',playerView==='load'?'Charge observée toutes compétitions couvertes, indépendante des filtres L5/L10/L20 et terrain.':'Fenêtre des matchs de l’équipe, apparitions avec minutes > 0 uniquement. Moyennes sur valeurs renseignées. Fréquences observées, non probabilités.'));
 }catch(e){if(body.isConnected){body.replaceChildren(el('p','Erreur joueurs : '+e.message,'notice'));console.error(e)}}
}


let impactSide='home',impactPlayer='',impactPeer='',impactRequest=0,impactView='radar',impactCompetition='all',impactSort='points',impactDir=-1;
async function renderImpact(g){
 const root=$('detail'),token=++impactRequest;root.append(el('h2','Impact des joueurs','history-title'));if(!history){root.append(el('p','Historique indisponible.'));return}
 
 const sides=el('div','','history-controls');for(const side of ['home','away']){const b=el('button',g[side].name);b.setAttribute('aria-selected',String(impactSide===side));b.onclick=()=>{impactSide=side;impactPlayer='';impactPeer='';render()};sides.append(b)}root.append(sides);const nav=el('div','','history-controls');nav.append(select([['radar','Synthèse impact'],['events','Absences et retours'],['peers','Impact coéquipiers'],['summary','Analyse détaillée'],['collective','Impact collectif'],['individual','Impact individuel'],['timeline','Chronologie joueur']],impactView,v=>impactView=v,'Analyse impact'));root.append(nav);
 const body=el('div','','player-body');root.append(body);body.append(el('p','Chargement des historiques individuels…'));
 try{const id=g[impactSide].id,seen=new Set(),cut=Math.min(Date.parse(g.kickoff),Date.now());
 const matches=selectedHistory(g,impactSide,{period:['radar','events','peers'].includes(impactView)?'20':period});
 const files=[];for(let i=0;i<matches.length;i+=6){files.push(...await Promise.all(matches.slice(i,i+6).map(m=>playerFile(m.id))));if(token!==impactRequest||!body.isConnected)return}
 const names=new Map(),rows=matches.map((m,i)=>{const entries=Array.isArray(files[i])?files[i].filter(p=>p.team_id===id&&p.player?.id):[];const map=new Map();for(const p of entries){names.set(p.player.id,p.player.name);const stats={};for(const group of p.stats||[])for(const item of Object.values(group.stats||{})){if(item.key&&Number.isFinite(item.stat?.value)&&item.stat.type!=='boolean')stats[item.key]=item.stat.value}map.set(p.player.id,stats)}const valid=[...map.values()].filter(s=>s.minutes_played>0).length>=11;return {m,map,valid}});
 const lineup=lineupData?.matches?.[g.id]?.[impactSide];for(const p of [...(lineup?.starters||[]),...(lineup?.subs||[])])if(p.player_id)names.set(p.player_id,p.name);
 const state=(r,p)=>{if(!r.valid)return 'unknown';const s=r.map.get(p);if(!s)return 'without';if(s.minutes_played>0)return 'with';if(s.minutes_played===0||Object.keys(s).length===0)return 'without';return 'unknown'};
 const options=[...names].sort((a,b)=>a[1].localeCompare(b[1],'fr'));body.replaceChildren();if(!options.length){body.append(el('p','Aucun joueur disponible.'));return}if(!names.has(impactPlayer))impactPlayer=options[0][0];if(!names.has(impactPeer)||impactPeer===impactPlayer)impactPeer='';
 if(!['summary','radar','events','peers'].includes(impactView))body.append(select(options,impactPlayer,v=>{impactPlayer=v;if(impactPeer===v)impactPeer=''},'Joueur étudié'),el('small',' Joueur étudié · '+matches.length+' matchs dans la fenêtre'));
 const withRows=rows.filter(r=>state(r,impactPlayer)==='with'),withoutRows=rows.filter(r=>state(r,impactPlayer)==='without'),unknown=rows.length-withRows.length-withoutRows.length;
 const counts=el('div','','pp-ratios');for(const [label,n] of [['Avec apparition',withRows.length],['Sans apparition',withoutRows.length],['Indéterminé',unknown]]){const t=el('div','','pp-tile');t.append(el('strong',String(n)),el('small',label));counts.append(t)}if(!['summary','radar','events','peers'].includes(impactView))body.append(counts);
 const score=r=>{const s=r.m.score.split('-').map(Number);return r.m.home.id===id?s:[s[1],s[0]]};
 const stat=(r,k)=>{const d=teamStats?.matches?.[r.m.id],side=d?.home_team?.id===id?'home':d?.away_team?.id===id?'away':null;if(!side)return null;const raw=d.periods?.find(p=>p.period==='All')?.groups?.flatMap(g=>g.items).find(x=>x.key===k)?.[side];if(raw==null||!/^\s*\d+(?:\.\d+)?\s*$/.test(String(raw)))return null;return Number(raw)};
 const fmt=v=>v===null?'—':v.toLocaleString('fr-FR',{maximumFractionDigits:2});const aggregate=(rs,fn)=>{const v=rs.map(fn).filter(Number.isFinite);return {n:v.length,value:v.length?v.reduce((a,b)=>a+b,0)/v.length:null}};
 if(['radar','events','peers'].includes(impactView)){
 const section=el('section','','pp-panel');body.append(section);section.append(el('h3',g[impactSide].name+' · Informations clés'),el('small','Analyse automatique sur '+rows.length+' matchs maximum (L20) · filtres terrain et compétition appliqués'));
 const pts=r=>score(r)[0]>score(r)[1]?3:score(r)[0]===score(r)[1]?1:0,metrics=[['Points / match',pts,.5],['Buts / match',r=>score(r)[0],.5],['xG / match',r=>stat(r,'expected_goals'),.3],['Tirs cadrés / match',r=>stat(r,'ShotsOnTarget'),1]];
 const delta=(a,b,fn)=>{const x=aggregate(a,fn),y=aggregate(b,fn);return {x,y,d:x.value===null||y.value===null?null:x.value-y.value,ok:x.n>=5&&y.n>=5}};
 const signed=v=>v===null?'—':(v>0?'+':'')+fmt(v),date=r=>new Date(r.m.kickoff).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});
 const split=(pid,n)=>{const rr=rows.slice(0,n);return [rr.filter(r=>state(r,pid)==='with'),rr.filter(r=>state(r,pid)==='without')]};
 const card=(title,subtitle,color,pid,view)=>{const x=el('div','','impact-alert');x.style.borderLeftColor=color;const h=el('strong',title);h.style.color=color;x.append(h,el('small',subtitle));const btn=el('button','Voir le détail');btn.onclick=()=>{impactPlayer=pid;impactView=view;period='20';render()};x.append(btn);section.append(x);return x};
 const events=[];for(const [pid,name] of options){let played=0,missed=0;while(played<rows.length&&state(rows[played],pid)==='with')played++;if(played<=3){while(played+missed<rows.length&&state(rows[played+missed],pid)==='without')missed++;if(missed>=2&&(played>0||rows.some(r=>state(r,pid)==='with')))events.push({pid,name,played,missed})}}
 if(impactView==='radar'){
 const signals=[];for(const [pid,name] of options){const [a,b]=split(pid,20);for(const [label,fn,threshold] of metrics){const v=delta(a,b,fn);if(v.ok&&Math.abs(v.d)>=threshold)signals.push({pid,name,label,fn,v,rank:Math.abs(v.d)/threshold})}}
 signals.sort((a,b)=>b.rank-a.rank);const ids=[...new Set(signals.map(s=>s.pid))].slice(0,4),recent=events.filter(e=>e.played),missing=events.filter(e=>!e.played);
 const counters=el('div','','impact-kpis');for(const [n,label,color] of [[ids.length,'Tendances affichées','#22d3ee'],[recent.length,'Retours récents','#facc15'],[missing.length,'Sans jouer','#fb923c']]){const k=el('div','','impact-kpi'),v=el('strong',String(n));v.style.color=color;k.append(v,el('small',label));counters.append(k)}section.append(counters);
 const grid=el('div','','impact-grid');section.append(grid);const shown=new Set();
 function tile(pid,name,color){const x=el('article','','impact-compact'),h=el('div','','impact-heading');x.style.borderLeftColor=color;h.append(el('strong',name));const btn=el('button','Détail ›');btn.onclick=()=>{impactPlayer=pid;impactView='collective';period='20';render()};h.append(btn);x.append(h);grid.append(x);shown.add(pid);return x}
 function eventLine(x,e){const line=el('div','','impact-event-line');line.append(el('strong',e.played?'Retour le '+date(rows[e.played-1]):e.missed+' matchs sans jouer'),el('small',e.played?e.missed+' sans apparition · '+e.played+' depuis':'Série observée'));line.style.color=e.played?'#facc15':'#fb923c';if(e.played){const v=delta(rows.slice(0,e.played),rows.slice(e.played,e.played+e.missed),r=>score(r)[0]);line.append(el('small','Buts/m. : '+fmt(v.y.value)+' → '+fmt(v.x.value)+' · recul faible'))}const btn=el('button','Chronologie ›');btn.onclick=()=>{impactPlayer=e.pid;impactView='timeline';period='20';render()};line.append(btn);x.append(line)}
 for(const pid of ids){const ss=signals.filter(s=>s.pid===pid).slice(0,3),s=ss[0],x=tile(pid,s.name,s.v.d>0?'#22d3ee':'#fb923c'),stats=el('div','','impact-mini-stats');for(const q of ss){const k=el('div',''),v=el('strong',signed(q.v.d));v.style.color=q.v.d>0?'#22d3ee':'#fb923c';k.append(v,el('small',q.label),el('small',q.v.x.n+' avec / '+q.v.y.n+' sans'));stats.append(k)}x.append(stats);const fold=el('details','','impact-fold');fold.append(el('summary','Comparaison L5 / L10 / L20'));for(const q of ss){const line=el('div','','impact-windows');line.append(el('small',q.label));for(const n of [5,10,20]){const v=delta(...split(pid,n),q.fn),t=el('span','L'+n+' : '+signed(v.d)+' ('+v.x.n+'/'+v.y.n+')');t.style.color=v.ok?(v.d>0?'#22d3ee':'#fb923c'):'#94a3b8';line.append(t)}fold.append(line)}x.append(fold);const e=events.find(e=>e.pid===pid);if(e)eventLine(x,e)}
 if(!ids.length)section.append(el('small','Aucune tendance marquée avec 5 observations par groupe.'));
 const remaining=events.filter(e=>!shown.has(e.pid));for(const e of remaining.slice(0,4)){const x=tile(e.pid,e.name,e.played?'#facc15':'#fb923c');eventLine(x,e)}
 if(remaining.length>4){const btn=el('button','Tous les changements ('+events.length+') ›');btn.onclick=()=>{impactView='events';render()};section.append(btn)}
 const nav=el('div','','impact-windows');for(const [view,label] of [['peers','Impact coéquipiers ›'],['summary','Analyse complète ›']]){const btn=el('button',label);btn.onclick=()=>{impactView=view;render()};nav.append(btn)}section.append(nav);
 }
 if(impactView==='events'){section.append(el('h3','Changements récents'));for(const e of events){const x=card(e.name+' · '+(e.played?'Retour observé le '+date(rows[e.played-1]):e.missed+' matchs sans jouer'),e.missed+' matchs sans apparition · '+e.played+' depuis le retour','#facc15',e.pid,'timeline');if(e.played){const v=delta(rows.slice(0,e.played),rows.slice(e.played,e.played+e.missed),r=>score(r)[0]);x.append(el('small','Buts / match : '+fmt(v.y.value)+' → '+fmt(v.x.value)+' · recul insuffisant'))}}if(!events.length)section.append(el('p','Aucun changement récent détecté.'))}
 if(impactView==='peers'){const signals=[];for(const [pid,name] of options){const [a,b]=split(pid,20);if(a.length<5||b.length<5)continue;for(const [peer,pname] of options){if(peer===pid)continue;const aa=a.filter(r=>state(r,peer)==='with'),bb=b.filter(r=>state(r,peer)==='with');for(const [label,key,threshold] of [['Minutes','minutes_played',20],['Note','rating_title',.5],['Occasions créées','chances_created',1]]){const v=delta(aa,bb,r=>r.map.get(peer)?.[key]??null);if(v.ok&&Math.abs(v.d)>=threshold)signals.push({pid,name,peer,pname,label,v,rank:Math.abs(v.d)/threshold})}}}signals.sort((a,b)=>b.rank-a.rank);const used=new Set();for(const s of signals){const k=s.pid+'|'+s.peer;if(used.has(k)||used.size>=8)continue;used.add(k);const x=card(s.pname+' · '+s.label+' '+signed(s.v.d),'Avec / sans '+s.name+' : '+fmt(s.v.x.value)+' / '+fmt(s.v.y.value)+' ('+s.v.x.n+'/'+s.v.y.n+')',s.v.d>0?'#22d3ee':'#fb923c',s.pid,'individual');x.querySelector('button').onclick=()=>{impactPlayer=s.pid;impactPeer=s.peer;impactView='individual';period='20';render()}}if(!used.size)section.append(el('p','Aucune variation individuelle marquée avec une couverture suffisante.'))}
 section.append(el('small','Écarts descriptifs, non causaux. L5/L10/L20 se chevauchent. Aucun ajustement du niveau adverse. Sans apparition ne signifie pas blessure.'));return;
 }
 if(impactView==='summary'){
 const metrics=[['win','Δ Victoires',r=>score(r)[0]>score(r)[1]?100:0,15,' pts'],['points','Δ Points / m.',r=>score(r)[0]>score(r)[1]?3:score(r)[0]===score(r)[1]?1:0,.3,''],['goals','Δ Buts / m.',r=>score(r)[0],.3,''],['xg','Δ xG / m.',r=>stat(r,'expected_goals'),.3,''],['shots','Δ Tirs cadrés',r=>stat(r,'ShotsOnTarget'),1,'']];
 const records=options.map(([pid,name])=>{const a=rows.filter(r=>state(r,pid)==='with'),b=rows.filter(r=>state(r,pid)==='without'),rec={pid,name,with:a.length,without:b.length,unknown:rows.length-a.length-b.length};for(const [k,l,fn] of metrics){const x=aggregate(a,fn),y=aggregate(b,fn);rec[k]={value:x.value===null||y.value===null?null:x.value-y.value,n1:x.n,n2:y.n}}return rec});
 const section=el('section','','pp-panel');section.append(el('h3','Synthèse effectif · '+g[impactSide].name),el('small',matches.length+' matchs · écarts avec moins sans · seuil descriptif : 5 observations par groupe'));const scroll=el('div','','player-scroll'),t=el('table','','history-table player-table');scroll.append(t);section.append(scroll);body.append(section);
 function draw(){t.replaceChildren();const h=el('tr','');for(const [k,l] of [['name','Joueur'],['with','Avec'],['without','Sans'],['unknown','?'],...metrics.map(m=>m.slice(0,2))]){const th=el('th',''),btn=el('button',l+(impactSort===k?(impactDir===1?' ↑':' ↓'):' ↕'));btn.onclick=()=>{if(impactSort===k)impactDir*=-1;else{impactSort=k;impactDir=k==='name'?1:-1}draw()};th.append(btn);h.append(th)}t.append(h);const val=r=>typeof r[impactSort]==='object'?r[impactSort].value:r[impactSort];const reliable=r=>typeof r[impactSort]==='object'?r[impactSort].n1>=5&&r[impactSort].n2>=5:true;const sorted=[...records].sort((a,b)=>{if(reliable(a)!==reliable(b))return reliable(a)?-1:1;const x=val(a),y=val(b);if(x===null||y===null)return x===y?0:x===null?1:-1;return impactDir*(typeof x==='string'?x.localeCompare(y,'fr'):x-y)});for(const r of sorted){const tr=el('tr',''),td=el('td',''),btn=el('button',r.name);btn.onclick=()=>{impactPlayer=r.pid;impactView='collective';render()};td.append(btn);tr.append(td);for(const k of ['with','without','unknown'])tr.append(el('td',String(r[k])));for(const [k,l,fn,threshold,suffix] of metrics){const v=r[k],cell=el('td',v.value===null?'—':(v.value>0?'+':'')+fmt(v.value)+suffix);cell.title='Avec : '+v.n1+' observations · Sans : '+v.n2;cell.style.color=v.value===null||v.n1<5||v.n2<5?'#94a3b8':v.value>=threshold?'#22d3ee':v.value<=-threshold?'#fb923c':'#facc15';tr.append(cell)}t.append(tr)}}draw();body.append(el('small','Cyan : écart positif marqué · Jaune : faible · Orange : négatif marqué · Gris : données insuffisantes. Seuils visuels : 15 points de victoire, 0,3 point/but/xG ou 1 tir cadré par match. Aucun lien causal démontré.'));return;
 }
 function comparison(title,metrics,a,b){const section=el('section','','pp-panel');section.append(el('h3',title));const t=el('table','','history-table player-table'),h=el('tr','');for(const l of ['Indicateur','Avec','Sans','Écart'])h.append(el('th',l));t.append(h);for(const [label,fn,suffix=''] of metrics){const x=aggregate(a,fn),y=aggregate(b,fn),tr=el('tr',''),delta=x.value===null||y.value===null?null:x.value-y.value;tr.append(el('td',label));for(const v of [x,y]){const cell=el('td',fmt(v.value)+(v.value===null?'':suffix));cell.append(el('small',' ('+v.n+')'));tr.append(cell)}const cell=el('td',delta===null?'—':(delta>0?'+':'')+fmt(delta)+(suffix===' %'?' pts':suffix));cell.style.color=x.n<5||y.n<5?'#94a3b8':'#22d3ee';tr.append(cell);t.append(tr)}const bars=el('div','','impact-bars');const legend=el('div','','impact-pair');for(const [label,color] of [['Avec le joueur','#22d3ee'],['Sans le joueur','#facc15']]){const x=el('strong',label);x.style.color=color;legend.append(x)}bars.append(legend);for(const [label,fn,suffix=''] of metrics){const x=aggregate(a,fn),y=aggregate(b,fn),max=Math.max(Math.abs(x.value??0),Math.abs(y.value??0),0.00001),line=el('div','','impact-line');line.append(el('small',label));const pair=el('div','','impact-pair');for(const [v,color] of [[x,'#22d3ee'],[y,'#facc15']]){const side=el('div','','impact-half'),track=el('div','','impact-track'),fill=el('div','');fill.style.width=100*Math.abs(v.value??0)/max+'%';fill.style.background=color;track.append(fill);side.append(el('strong',fmt(v.value)+(v.value===null?'':suffix)+' ('+v.n+')'),track);pair.append(side)}line.append(pair);const delta=x.value===null||y.value===null?null:x.value-y.value;const diff=el('small',delta===null?'Écart : —':'Écart : '+(delta>0?'+':'')+fmt(delta)+(suffix===' %'?' pts':suffix)+(x.n<5||y.n<5?' · Échantillon insuffisant':''));diff.style.color=x.n<5||y.n<5?'#94a3b8':'#e2e8f0';line.append(diff);bars.append(line)}section.append(bars);const details=el('details','','pp-coverage'),scroll=el('div','','player-scroll');scroll.append(t);details.append(el('summary','Tableau détaillé et écarts'),scroll);section.append(details);body.append(section)}
 if(impactView==='collective')comparison('Impact collectif',[['Victoires',r=>score(r)[0]>score(r)[1]?100:0,' %'],['Points / match',r=>score(r)[0]>score(r)[1]?3:score(r)[0]===score(r)[1]?1:0],['Buts / match',r=>score(r)[0]],['Buts encaissés / match',r=>score(r)[1]],['xG / match',r=>stat(r,'expected_goals')],['Tirs cadrés / match',r=>stat(r,'ShotsOnTarget')]],withRows,withoutRows);
 if(impactView==='individual'){body.append(el('h3','Impact sur un coéquipier'),select([['','Sélectionner un coéquipier'],...options.filter(x=>x[0]!==impactPlayer)],impactPeer,v=>impactPeer=v,'Coéquipier'));
 if(impactPeer){const a=withRows.filter(r=>state(r,impactPeer)==='with'),b=withoutRows.filter(r=>state(r,impactPeer)==='with');const v=(r,k)=>r.map.get(impactPeer)?.[k]??null;comparison(names.get(impactPeer)+' · apparitions uniquement',[['Minutes / match',r=>v(r,'minutes_played')],['Note moyenne',r=>v(r,'rating_title')],['Buts / match',r=>v(r,'goals')],['PD / match',r=>v(r,'assists')],['B+PD /90',r=>{const s=r.map.get(impactPeer);return Number.isFinite(s.goals)&&Number.isFinite(s.assists)&&s.minutes_played>0?90*(s.goals+s.assists)/s.minutes_played:null}],['Occasions créées',r=>v(r,'chances_created')]],a,b);body.append(el('small','B+PD /90 : moyenne des ratios par apparition, non pondérée.'))}}
 if(impactView==='timeline'){
 const chronological=[...rows].reverse(),date=r=>new Date(r.m.kickoff).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}),last=rows.find(r=>state(r,impactPlayer)==='with');let streak=0;for(const r of rows){if(state(r,impactPlayer)!=='without')break;streak++}
 const panel=el('section','','pp-panel');panel.append(el('h3','Chronologie observée'));const headline=el('div','','pp-ratios');for(const [label,value] of [['Dernière apparition',last?date(last):'Non observée'],['Série sans jouer',String(streak)],['Dernier statut',rows.length?({with:'A joué',without:'Sans apparition',unknown:'Indéterminé'})[state(rows[0],impactPlayer)]:'—']]){const tile=el('div','','pp-tile');tile.append(el('strong',value),el('small',label));headline.append(tile)}panel.append(headline);
 const strip=el('div','','impact-timeline'),matchInfo=el('div','','impact-match-info');for(const r of chronological){const status=state(r,impactPlayer),opponent=r.m.home.id===id?r.m.away.name:r.m.home.name,btn=el('button','','impact-day');btn.style.borderTop='5px solid '+({with:'#22d3ee',without:'#facc15',unknown:'#94a3b8'})[status];btn.append(el('strong',date(r).slice(0,5)),el('small',opponent),el('small',r.m.score));btn.onclick=()=>{matchInfo.textContent=date(r)+' · '+opponent+' · '+r.m.score+' · '+({with:'A joué',without:'Sans apparition',unknown:'Indéterminé'})[status]+' · Minutes : '+fmt(r.map.get(impactPlayer)?.minutes_played??null)};strip.append(btn)}panel.append(strip,el('small','Cyan : apparition · Jaune : sans apparition · Gris : indéterminé'),matchInfo);
 let episodes=[];for(let i=0;i<chronological.length;i++){if(state(chronological[i],impactPlayer)!=='without')continue;const start=i;while(i+1<chronological.length&&state(chronological[i+1],impactPlayer)==='without')i++;episodes.push({start,end:i})}
 panel.append(select([['','Aucun coéquipier'],...options.filter(x=>x[0]!==impactPlayer)],impactPeer,v=>impactPeer=v,'Coéquipier à comparer'));
 const ordered=episodes.reverse();for(const [index,e] of ordered.entries()){const before=chronological[e.start-1],after=chronological[e.end+1],returned=after&&state(after,impactPlayer)==='with',block=el('section','','pp-panel impact-episode');const label=date(chronological[e.start])+' → '+date(chronological[e.end])+' · '+(e.end-e.start+1)+' matchs';block.append(el('h3',label),el('small','Retour : '+(returned?date(after):'Non confirmé dans la fenêtre')));
 const groups=[chronological.slice(Math.max(0,e.start-5),e.start),chronological.slice(e.start,e.end+1),returned?chronological.slice(e.end+1,e.end+6):[]];
 function tableFor(title,metrics,sets){block.append(el('h4',title));const table=el('table','','history-table'),head=el('tr','');for(const l of ['Indicateur','Avant','Pendant','Après','Δ Pendant'])head.append(el('th',l));table.append(head);for(const [label,fn] of metrics){const tr=el('tr','');tr.append(el('td',label));const vs=sets.map(group=>fn?aggregate(group,fn):{value:group.length,n:group.length});for(const v of vs)tr.append(el('td',fmt(v.value)+(fn?' ('+v.n+')':'')));const delta=fn&&vs[0].value!==null&&vs[1].value!==null?vs[1].value-vs[0].value:null,cell=el('td',delta===null?'—':(delta>0?'+':'')+fmt(delta));cell.style.color=vs[0].n<5||vs[1].n<5?'#94a3b8':'#22d3ee';tr.append(cell);table.append(tr)}const scroll=el('div','','player-scroll');scroll.append(table);block.append(scroll)}
 tableFor('Évolution collective',[['Matchs',null],['Points / match',r=>score(r)[0]>score(r)[1]?3:score(r)[0]===score(r)[1]?1:0],['Buts / match',r=>score(r)[0]],['xG / match',r=>stat(r,'expected_goals')]],groups);
 if(impactPeer){const v=(r,k)=>r.map.get(impactPeer)?.[k]??null;tableFor(names.get(impactPeer)+' · apparitions uniquement',[['Matchs',null],['Minutes',r=>v(r,'minutes_played')],['Note',r=>v(r,'rating_title')],['Buts',r=>v(r,'goals')],['PD',r=>v(r,'assists')],['Occasions créées',r=>v(r,'chances_created')]],groups.map(group=>group.filter(r=>state(r,impactPeer)==='with')))}
 if(index===0)panel.append(block);else{const fold=el('details','','pp-coverage');fold.append(el('summary',label),block);panel.append(fold)}}
 if(!ordered.length)panel.append(el('p','Aucune période sans apparition observée.'));panel.append(el('small','Avant/après : jusqu’à 5 matchs de l’équipe dans la fenêtre filtrée, pas nécessairement joués par le joueur. Après uniquement si retour immédiatement observé. Les écarts sur moins de 5 observations sont grisés.'));body.append(panel)}
 if(withRows.length<5||withoutRows.length<5)body.append(el('p','Échantillon insuffisant : moins de 5 matchs dans au moins un groupe.','notice'));
 const details=el('details','','pp-coverage');details.append(el('summary','Détail des matchs et statut du joueur'));const t=el('table','','history-table player-table'),h=el('tr','');for(const l of ['Date','Adversaire','Score','Statut','Minutes'])h.append(el('th',l));t.append(h);for(const r of rows){const s=state(r,impactPlayer),tr=el('tr','');for(const v of [new Date(r.m.kickoff).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}),r.m.home.id===id?r.m.away.name:r.m.home.name,r.m.score,s==='with'?'Avec':s==='without'?'Sans':'Indéterminé',fmt(r.map.get(impactPlayer)?.minutes_played??null)])tr.append(el('td',v));t.append(tr)}details.append(t);body.append(details,el('small','Sans apparition = aucune minute observée dans un fichier comprenant au moins 11 joueurs de l’équipe avec minutes positives. Ne signifie pas blessure, suspension ni absence de l’effectif. Écarts descriptifs, non causaux ; gris si moins de 5 observations dans un groupe. Les adversaires et le contexte peuvent différer.'));
 }catch(e){if(body.isConnected)body.replaceChildren(el('p','Erreur impact : '+e.message,'notice'))}
}


function statNumeric(raw){
 if(raw===null||raw===undefined||raw==='')return null;
 const match=String(raw).match(/^\s*(-?\d+(?:[.,]\d+)?)(?:\s*%|\s*\([^)]*\))?\s*$/);
 if(!match)return null;const v=Number(match[1].replace(',','.'));return Number.isFinite(v)?v:null;
}
function statMatchValue(record,key,opposite=false){
 if(key==='goals'){if(statHalf!=='All')return null;const m=/^(\d+)\s*-\s*(\d+)$/.exec(record.m.score||'');if(!m)return null;const ownHome=record.m.home.id===record.id;return Number(m[(ownHome!==opposite)?1:2])}
 if(!record.s)return null;
 const side=opposite?(record.s==='home'?'away':'home'):record.s;
 return statNumeric(record.items.find(x=>x.key===key)?.[side]);
}
function statTotalValue(record,key){
 if(key==='goals'){if(statHalf!=='All')return null;const m=/^(\d+)\s*-\s*(\d+)$/.exec(record.m.score||'');return m?Number(m[1])+Number(m[2]):null}
 if(!record.s)return null;
 const item=record.items.find(x=>x.key===key);if(!item)return null;
 const a=statNumeric(item.home),b=statNumeric(item.away);
 return a===null||b===null?null:a+b;
}
function meanValid(v){return v.length?v.reduce((s,n)=>s+n,0)/v.length:null}
function formatValid(n){return n===null?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:2})}
function renderTotalStats(g,a,b,val,root){
 if(statHalf!=='All')root.append(el('small','Totaux disponibles sur le match entier et, si renseignés, sur chaque période. Les buts par mi-temps ne sont pas déduits du score final.','notice'));
 const rows=[['Buts','goals',[.5,1.5,2.5,3.5,4.5]],['Tirs','total_shots',[19.5,21.5,23.5,25.5,27.5,29.5]],['Tirs cadrés','ShotsOnTarget',[6.5,7.5,8.5,9.5,10.5,11.5]],['Corners','corners',[6.5,7.5,8.5,9.5,10.5,11.5]],['Cartons jaunes','yellow_cards',[.5,1.5,2.5,3.5,4.5]]];
 const scroll=el('div','','ma-scroll'),table=el('table','','history-table ma-table');
 const head=el('tr','');for(const h of ['Indicateur',g.home.name,g.away.name])head.append(el('th',h));table.append(head);
 for(const [label,key,steps] of rows){
   const values=[a,b].map(group=>group.map(r=>statTotalValue(r,key)).filter(Number.isFinite));
   const th=el('tr','');th.append(el('th',label+' · moyenne'));for(const v of values)th.append(el('td',formatValid(meanValid(v))+' · n='+v.length));table.append(th);
   for(const threshold of steps){const tr=el('tr','');tr.append(el('td','+'+String(threshold).replace('.',',')));for(const v of values){const n=v.length,k=v.filter(x=>x>threshold).length,pct=n?Math.round(k/n*100):null;const td=el('td',pct===null?'—':pct+' %');td.append(el('small',n?k+'/'+n:'0/0 · non couvert'));td.style.color=n<5?'#94a3b8':pct>=75?'#22d3ee':pct>=60?'#facc15':'#fb923c';tr.append(td)}table.append(tr)}
 }
 scroll.append(table);root.append(scroll,el('small','Totaux = statistiques des deux clubs dans chaque match historique (et non addition des moyennes de deux rencontres différentes). Couverture réelle par indicateur, échantillon <5 en gris. Fréquences historiques, non probabilités.'));
}
function renderCrossStats(g,a,b,val,root){
 if(statHalf!=='All')root.append(el('small','Buts par mi-temps non disponibles depuis le score final.','notice'));
 const scroll=el('div','','ma-scroll'),table=el('table','','history-table ma-table'),head=el('tr','');
 for(const h of ['Statistique','Attaque '+g.home.name,'Défense '+g.away.name,'Croisé '+g.home.name,'Attaque '+g.away.name,'Défense '+g.home.name,'Croisé '+g.away.name,'Total'])head.append(el('th',h));table.append(head);
 for(const [label,key] of [['Buts','goals'],['Tirs','total_shots'],['Tirs cadrés','ShotsOnTarget'],['Corners','corners']]){
   const groups=[a,b],off=groups.map(rs=>rs.map(r=>statMatchValue(r,key,false)).filter(Number.isFinite)),def=groups.map(rs=>rs.map(r=>statMatchValue(r,key,true)).filter(Number.isFinite));
   const x=meanValid(off[0]),y=meanValid(def[1]),z=meanValid(off[1]),w=meanValid(def[0]);
   const crossA=x===null||y===null?null:(x+y)/2,crossB=z===null||w===null?null:(z+w)/2,total=crossA===null||crossB===null?null:crossA+crossB;
   const tr=el('tr','');tr.append(el('th',label));for(const [v,n] of [[x,off[0].length],[y,def[1].length],[crossA,Math.min(off[0].length,def[1].length)],[z,off[1].length],[w,def[0].length],[crossB,Math.min(off[1].length,def[0].length)],[total,Math.min(off[0].length,def[1].length,off[1].length,def[0].length)]]){const td=el('td',formatValid(v));td.append(el('small','n='+n));if(n<5)td.style.color='#94a3b8';tr.append(td)}table.append(tr);
 }
 scroll.append(table);root.append(scroll,el('small','Croisé A = (production A + concédé B)/2 ; croisé B = (production B + concédé A)/2. Total = A + B. Description arithmétique, pas une probabilité ni une prévision. Données manquantes exclues.'));
}
function renderPreview(g){
 const root=$('detail'),rows=standings(g),cut=Math.min(Date.parse(g.kickoff),Date.now()),league=leagueAliases[g.competition]||g.competition;
 const title=el('h2','Vue générale','history-title');root.append(title);if(history&&teamStats)root.append(crossMatchProfile(g,{period,venue,competition},{}));
 function link(label,p){const b=el('button',label);b.onclick=()=>{panel=p;render()};return b}
 function section(label,p){const box=el('section','','dash-section'),head=el('div','','dash-head');head.append(el('h3',label),link('Détails ›',p));box.append(head);root.append(box);return box}
 function sampleFor(side,scope){return selectedHistory(g,side,{competition:scope}).map(m=>{const s=/^(\d+)\s*-\s*(\d+)$/.exec(m.score);return {id:m.id,score:m.home.id===g[side].id?[+s[1],+s[2]]:[+s[2],+s[1]]}})}
 const data=Object.fromEntries([competition].map(k=>[k,['home','away'].map(s=>sampleFor(s,k))]));
 const context=section('Contexte & forme','form'),grid=el('div','','dash-grid');for(const [i,side] of ['home','away'].entries()){const t=g[side],card=el('article','','dash-card'),h=el('div','','dash-head'),idx=rows.findIndex(x=>x.id===t.id),r=rows[idx];h.append(el('strong',t.name),el('small',r&&r.p? (idx+1)+'e · '+r.pts+' pts':'Classement non établi'));card.append(h);for(const [k,label] of [[competition,'Échantillon sélectionné']]){const line=el('div','','dash-form'),s=data[k][i];line.append(el('small',label+' · '+s.length+' m.'));const chips=el('div','','dash-chips');for(const m of s.slice(0,5)){const [x,y]=m.score,v=el('span',x>y?'V':x===y?'N':'D');v.className=x>y?'dash-win':x===y?'dash-draw':'dash-loss';v.title=x+'-'+y;chips.append(v)}if(!s.length)chips.append(el('small','Non couvert'));line.append(chips);card.append(line)}const rec=recovery(t,g);card.append(el('small',rec&&rec.rest!==null?'Dernier match : '+rec.rest.toFixed(1)+' j · '+rec.counts[1]+' matchs /14 j':'Récupération non renseignée'));grid.append(card)}context.append(grid,el('small','Classement indicatif · Forme : cinq derniers résultats, plus récent à gauche.'));
 const trends=section('Tendances du match','matchanalysis');const metrics=[['Total +1,5',(x,y)=>x+y>=2,(x,y)=>x+y>=2],['Total +2,5',(x,y)=>x+y>=3,(x,y)=>x+y>=3],['Total −3,5',(x,y)=>x+y<=3,(x,y)=>x+y<=3],['BTTS oui',(x,y)=>x>0&&y>0,(x,y)=>x>0&&y>0],[g.home.name+' marque',(x,y)=>x>0,(x,y)=>y>0],[g.away.name+' marque',(x,y)=>y>0,(x,y)=>x>0],['Double chance 1X',(x,y)=>x>=y,(x,y)=>x<=y],['Double chance X2',(x,y)=>x<=y,(x,y)=>x>=y]];
 const freq=(s,fn)=>({n:s.length,k:s.filter(m=>fn(...m.score)).length});const list=metrics.map(([label,h,a])=>({label,values:[competition].flatMap(k=>[freq(data[k][0],h),freq(data[k][1],a)])}));const strength=m=>Math.min(...m.values.filter(v=>v.n>=5).map(v=>v.k/v.n),1);const qualified=list.filter(m=>m.values.slice(0,2).every(v=>v.n>=5&&v.k/v.n>=.75)).sort((a,b)=>strength(b)-strength(a)).slice(0,4);
 const table=el('table','','history-table dash-table'),head=el('tr','');for(const label of ['Indicateur',g.home.name,g.away.name])head.append(el('th',label));table.append(head);for(const m of qualified){const tr=el('tr','');tr.append(el('td',m.label));for(const v of m.values){const td=el('td',v.n?Math.round(v.k/v.n*100)+' %':'—');td.style.color=v.n<5?'#94a3b8':v.k/v.n>=.75?'#22d3ee':v.k/v.n>=.6?'#facc15':'#fb923c';td.append(el('small',v.n?v.k+'/'+v.n:'Non couvert'));tr.append(td)}table.append(tr)}if(qualified.length){const wrap=el('div','','ma-scroll');wrap.append(table);trends.append(wrap)}else trends.append(el('p','Aucune convergence ≥75 % avec cinq matchs par équipe sur le filtre actif.'));trends.append(el('small','Période, compétition et terrain filtrés · Fréquences historiques, non prédictives. La colonne adverse peut représenter les buts encaissés ou le résultat inverse.'));
 const players=section('Joueurs clés & compositions','players'),pg=el('div','','dash-grid');players.append(pg);for(const [i,side] of ['home','away'].entries()){const card=el('article','','dash-card'),t=g[side],line=lineupData?.matches?.[g.id]?.[side];card.append(el('strong',t.name),el('small',line?(line.confirmed?'Composition confirmée':'Composition prévisionnelle')+' · '+(line.formation||'—'):'Composition indisponible'));const target=el('div','Chargement des joueurs…');card.append(target);pg.append(card);const s=data[competition][i];(async()=>{try{const files=await Promise.all(s.map(m=>playerFile(m.id)));if(!target.isConnected)return;const map=new Map();for(const file of files){if(!Array.isArray(file))continue;for(const p of file){if(p.team_id!==t.id||!p.player?.id)continue;const stats=Object.fromEntries((p.stats||[]).flatMap(gr=>Object.values(gr.stats||{})).filter(x=>x.key&&typeof x.stat?.value==='number').map(x=>[x.key,x.stat.value]));if(!(stats.minutes_played>0))continue;const x=map.get(p.player.id)||{id:p.player.id,name:p.player.name,n:0,b:0,pd:0};if(Number.isFinite(stats.goals)&&Number.isFinite(stats.assists)){x.n++;x.b+=stats.goals;x.pd+=stats.assists;map.set(x.id,x)}}}target.replaceChildren();const top=[...map.values()].filter(x=>x.n>=3&&x.b+x.pd>0).sort((a,b)=>b.b+b.pd-a.b-a.pd).slice(0,2);for(const x of top){const row=el('div','','dash-head'),btn=el('button',x.name);btn.onclick=()=>{playerSide=side;playerChosen=x.id;playerView='performance';panel='players';render()};row.append(btn,el('small',x.b+' B · '+x.pd+' PD · '+x.n+' m.'));target.append(row)}if(!top.length)target.append(el('small','Pas de joueur classable sur cet échantillon.'));target.append(el('small','Filtre actif · '+files.filter(Array.isArray).length+'/'+s.length+' matchs renseignés'))}catch(e){if(target.isConnected)target.textContent='Statistiques indisponibles'}})()}players.append(el('small','Blessures et suspensions non confirmées par la source.'));players.append(link('Compositions ›','lineups'),link('Impact des joueurs ›','impact'));
}

fetch('data/history.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{history=d;render()}).catch(()=>{historyError=true;render()});

fetch('data/games.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{games=d.games;const match=games.find(x=>x.id===active);if(match)competition=match.competition;render()}).catch(()=>{$('status').textContent='Calendrier non importé — aucune donnée réelle publiée pour le moment.';$('status').className='notice'});

let btWindow='10',btScope='europe';
function renderBacktest(g){
 const root=$('detail');root.append(el('h2','Suivi & backtesting','history-title'));if(!history){root.append(el('p','Historique indisponible.'));return}
 const bar=el('div','','history-controls');bar.append(select([['5','L5'],['10','L10'],['20','L20']],btWindow,v=>btWindow=v,'Fenêtre'),select([['europe','Compétition du match'],['national','Championnat'],['all','Toutes compétitions']],btScope,v=>btScope=v,'Historique'));root.append(bar);
 const league=leagueAliases[g.competition]||g.competition,seen=new Set(),matches=history.games.filter(m=>{if(seen.has(m.id)||m.status!=='finished'||Date.parse(m.kickoff)>=Date.now()||!/^\d+\s*-\s*\d+$/.test(m.score||''))return false;seen.add(m.id);return true}).sort((a,b)=>Date.parse(a.kickoff)-Date.parse(b.kickoff));
 const score=m=>m.score.split('-').map(Number),byTeam=new Map();const metrics=[['Total +1,5',(x,y)=>x+y>=2,(x,y)=>x+y>=2],['Total +2,5',(x,y)=>x+y>=3,(x,y)=>x+y>=3],['BTTS oui',(x,y)=>x>0&&y>0,(x,y)=>x>0&&y>0],['Domicile marque',(x,y)=>x>0,(x,y)=>y>0],['Extérieur marque',(x,y)=>y>0,(x,y)=>x>0],['Double chance 1X',(x,y)=>x>=y,(x,y)=>x<=y],['Double chance X2',(x,y)=>x<=y,(x,y)=>x>=y]];
 const totals=metrics.map(x=>({label:x[0],n:0,k:0}));const events=[];let evaluated=0,eligible=0;
 for(const m of matches){if(m.competition===league){eligible++;const samples=['home','away'].map(side=>(byTeam.get(m[side].id)||[]).filter(p=>Date.parse(p.kickoff)<Date.parse(m.kickoff)&&(btScope==='all'||(btScope==='national'?nationalLeagueIds.has(p.competition):p.competition===league))).slice(-Number(btWindow)).map(p=>{const s=score(p);return p.home.id===m[side].id?s:s.reverse()}));if(samples.every(s=>s.length>=5)){evaluated++;metrics.forEach(([label,h,a],i)=>{const rates=samples.map((s,j)=>s.filter(x=>(j?a:h)(...x)).length/s.length);if(rates.every(v=>v>=.75)){const ok=h(...score(m));totals[i].n++;totals[i].k+=Number(ok);events.push({m,label,ok,rates,n:samples.map(s=>s.length)})}})}}for(const side of ['home','away']){const id=m[side].id;if(!byTeam.has(id))byTeam.set(id,[]);byTeam.get(id).push(m)}}
 const n=totals.reduce((s,x)=>s+x.n,0),k=totals.reduce((s,x)=>s+x.k,0);const grid=el('div','','dash-grid');for(const [label,value] of [['Matchs évaluables',evaluated+' / '+eligible],['Tendances vérifiées',String(n)],['Critères atteints',String(k)],['Fréquence de réussite',n?Math.round(k/n*100)+' %':'—']]){const card=el('article','','dash-card');card.append(el('small',label),el('h2',value));grid.append(card)}root.append(grid,el('small','Simulation rétrospective : uniquement les résultats antérieurs au coup d’envoi, seuil 75 % sur les deux historiques, minimum 5 matchs par équipe. Saison en cours. Les critères d’un même match sont corrélés.'));
 const table=el('table','','history-table'),head=el('tr','');for(const h of ['Indicateur','Atteints','Total','Fréquence'])head.append(el('th',h));table.append(head);for(const x of totals){const tr=el('tr','');for(const v of [x.label,x.k,x.n,x.n?Math.round(x.k/x.n*100)+' %':'—'])tr.append(el('td',String(v)));table.append(tr)}root.append(table);
 const fold=el('details','');fold.append(el('summary','Journal des tendances ('+events.length+')'));for(const x of events.reverse()){const row=el('div','','dash-card');row.append(el('strong',x.m.home.name+' – '+x.m.away.name+' · '+x.m.score),el('small',x.label+' · '+x.rates.map((v,i)=>Math.round(v*100)+' % (n='+x.n[i]+')').join(' / ')),el('span',x.ok?'Atteint':'Non atteint',x.ok?'high':'out-text'));fold.append(row)}root.append(fold,el('small','Ce backtest ne constitue pas un journal horodaté des prédictions publiées. Tirs, cotes et résultats financiers non inclus dans cette version.'));
}


let teamAlerts=[];
const alertAliases={'como':'como','como1907':'como','realbetis':'betis','betis':'betis','realbetisbalompie':'betis'};
function alertTeamKey(name){const k=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');return alertAliases[k]||k}
function renderTeamAlerts(team,root){
 const matches=teamAlerts.filter(a=>a.active===true&&alertTeamKey(a.team)===alertTeamKey(team.name));
 if(!matches.length)return;
 const list=el('div','','team-alerts');list.style.cssText='display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:6px;max-width:100%';
 const styles={positive:['#4ade80','🛡️'],negative:['#f87171','📉'],warning:['#fbbf24','⚠️'],context:['#60a5fa','🔍']};
 for(const a of matches){const [color,icon]=styles[a.polarity]||['#94a3b8','•'];const item=el('span',icon+' '+a.observation);item.style.cssText='font-size:11px;line-height:1.3;font-weight:600;white-space:normal;text-align:center;border:1px solid '+color+';border-radius:5px;padding:3px 6px;color:'+color;item.title=a.validation==='confirmed'?'Observation confirmée':'Observation manuelle à confirmer';list.append(item)}
 root.append(list);
}
fetch('data/team_alerts.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>{teamAlerts=Array.isArray(d.alerts)?d.alerts:[];render()}).catch(e=>console.warn('Observatoire indisponible',e));

function renderCompetitionProfile(g,side,root){
 if(!history||!teamStats)return;
 const id=g[side].id;
 const opts={venue:'all',period:'5'};
 const national=selectedHistory(g,side,{...opts,competition:'national'});
 const european=selectedHistory(g,side,{...opts,competition:'ucl'});
 const box=el('div','','competition-profile');box.style.cssText='font-size:12px;text-align:left;margin-top:8px;line-height:1.5';
 box.append(el('strong','Profil national / Champions League'));
 const ref=associationFor(g,side);
 if(ref){const weight=ref.rank<=5?60:ref.rank<=10?70:ref.rank<=20?80:90;box.append(el('div',ref.name+' · UEFA #'+ref.rank+' · '+ref.coefficient.toFixed(3)));box.append(el('small','Priorité C1 expérimentale : '+weight+' % (non appliquée)'))}
 else box.append(el('small','Classement UEFA indisponible pour cette équipe.'));

 box.append(el('div','L5 : national '+national.length+'/5 · C1 '+european.length+'/5'));
 const avg=(rows,key,against)=>{const values=[];for(const m of rows){const own=m.home.id===id?'home':'away',other=own==='home'?'away':'home',field=against?other:own;let v;if(key==='goals'){const a=m.score.split(/\s*-\s*/).map(Number);v=a[field==='home'?0:1]}else{const d=teamStats.matches?.[m.id];if(d?.[own+'_team']?.id!==id)continue;const raw=d.periods?.find(p=>p.period==='All')?.groups?.flatMap(x=>x.items)?.find(x=>x.key===key)?.[field];if(raw==null||!/^\d+(?:\.\d+)?$/.test(String(raw)))continue;v=Number(raw)}if(Number.isFinite(v))values.push(v)}return {n:values.length,v:values.length?values.reduce((a,b)=>a+b,0)/values.length:null}};
 for(const [key,label] of [['goals','Buts'],['total_shots','Tirs'],['ShotsOnTarget','Cadrés'],['corners','Corners'],['expected_goals','xG']]){
 for(const against of [false,true]){const a=avg(national,key,against),b=avg(european,key,against);if(!a.n&&!b.n)continue;const fmt=x=>x.n?x.v.toFixed(1)+' ('+x.n+')':'—';const delta=a.n>=5&&b.n>=5&&a.v>0?' · '+Math.round((b.v/a.v-1)*100)+' %':'';const line=el('div',label+(against?' concédés':' produits')+' : '+fmt(a)+' → '+fmt(b)+delta);if(delta&&((against&&b.v>=a.v*1.5)||(!against&&b.v<=a.v*.5)))line.style.color='#f87171';box.append(line)}
 }
 if(g.competition==='ucl'||competitionType(g)==='ucl')box.append(el('small',european.length>=5?'Référence conseillée : Champions League (filtre C1).':'C1 : échantillon insuffisant ; prudence.'));
 box.append(el('small','Référentiel UEFA provisoire · moyennes originales inchangées.'));
 root.append(box);
}

let associationReference=null;
function associationFor(g,side){
 if(!associationReference||String(g.kickoff).slice(0,10)<associationReference.reference_date)return null;
 const team=g[side],id=team.id;
 const matches=(history?.games||[]).filter(m=>Date.parse(m.kickoff)<Date.parse(g.kickoff)&&(m.home?.id===id||m.away?.id===id)&&associationReference.league_map[m.competition]).sort((a,b)=>Date.parse(b.kickoff)-Date.parse(a.kickoff));
 const code=associationReference.team_overrides[team.name.toLowerCase()]||associationReference.league_map[matches[0]?.competition];
 return associationReference.associations[code]||null;
}
fetch('data/uefa_associations.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>{associationReference=d;render()}).catch(e=>console.warn('Référentiel UEFA indisponible',e));

function standings(g){
 const cutoff=Math.min(Date.parse(g.kickoff),Date.now()),map=new Map(),seen=new Set();
 const aliases=leagueAliases;
 for(const m of [...games,...(history?.games||[])]){
 if(seen.has(m.id)||m.status!=='finished'||!(Date.parse(m.kickoff)<cutoff)||!(m.competition===g.competition||m.competition===aliases[g.competition]))continue;
 const score=/^(\d+)\s*-\s*(\d+)$/.exec(m.score||'');if(!score)continue;seen.add(m.id);
 for(const [side,x,y] of [['home',+score[1],+score[2]],['away',+score[2],+score[1]]]){
 const t=m[side];if(!t?.id)continue;const r=map.get(t.id)||{id:t.id,name:t.name,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0};r.p++;r.gf+=x;r.ga+=y;r.w+=Number(x>y);r.d+=Number(x===y);r.l+=Number(x<y);r.pts+=x>y?3:x===y?1:0;map.set(t.id,r);
 }}
 return [...map.values()].sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.name.localeCompare(b.name));
}
function renderStandings(g){
 const root=$('detail');root.append(el('h2','Classement historique','history-title'));const rows=standings(g);if(!rows.length){root.append(el('p','Aucun résultat disponible avant cette rencontre.','notice'));return}
 const table=el('table','','history-table'),head=el('tr','');for(const h of ['#','Équipe','J','V','N','D','BP','BC','Pts'])head.append(el('th',h));table.append(head);
 rows.forEach((r,i)=>{const tr=el('tr','');for(const v of [i+1,r.name,r.p,r.w,r.d,r.l,r.gf,r.ga,r.pts])tr.append(el('td',String(v)));table.append(tr)});root.append(table,el('small','Classement indicatif calculé sur les résultats disponibles avant le match.'));
}

 // Betclic product snapshot; no API credential or raw bookmaker feed in the browser.
 let betclicLocalSnapshot=null,betclicSiteSnapshot=null,betclicSiteState='idle',betclicSiteChecked=0,betclicOnly=false;
 function hasBetclicOdds(g){const e=betclicSiteSnapshot?.games?.[g.id];return !!(e&&Date.parse(e.capturedAt)<Date.parse(g.kickoff)&&Math.abs(Date.parse(e.kickoff)-Date.parse(g.kickoff))<=900000&&e.markets?.some(m=>m.selections?.length));}
 $('betclic-only').onclick=()=>{betclicOnly=!betclicOnly;render()};
 const betclicLabels={MATCH_RESULT:'Résultat 1N2',DOUBLE_CHANCE:'Double chance',OVER_UNDER:'Total de buts',BOTH_TEAMS_TO_SCORE:'Les deux équipes marquent',HOME_OVER_UNDER:'Buts domicile',AWAY_OVER_UNDER:'Buts extérieur',SHOTS_OVER_UNDER:'Total tirs',HOME_SHOTS_OVER_UNDER:'Tirs domicile',AWAY_SHOTS_OVER_UNDER:'Tirs extérieur',SHOTS_ON_TARGET_OVER_UNDER:'Total tirs cadrés',HOME_SHOTS_ON_TARGET_OVER_UNDER:'Tirs cadrés domicile',AWAY_SHOTS_ON_TARGET_OVER_UNDER:'Tirs cadrés extérieur'};
 async function loadBetclicSite(){
  if(betclicSiteState==='loading'||Date.now()-betclicSiteChecked<60000)return;
  betclicSiteState='loading';betclicSiteChecked=Date.now();
  try{
   const r=await fetch('https://raw.githubusercontent.com/youennpennec-ops/soccer-analytics/main/data/betclic_display.json',{cache:'no-store'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const v=await r.json();if(v.schema_version!==1||!v.games||typeof v.games!=='object'||Array.isArray(v.games))throw Error('Format non reconnu');
   betclicSiteSnapshot=v;betclicSiteState='ready';
  }catch(e){betclicSiteState='unavailable';console.warn('Betclic indisponible',e)}
  if(!active||panel==='odds')render();
 }
 function betclicShotRows(g){
  const read=(m,team)=>{
   const d=teamStats?.matches?.[m.id],side=d?.home_team?.id===team?'home':d?.away_team?.id===team?'away':null;
   if(!side)return null;
   const items=d.periods?.find(p=>p.period==='All')?.groups?.flatMap(x=>x.items)||[];
   const other=side==='home'?'away':'home',num=(k,s)=>{const v=items.find(i=>i.key===k)?.[s];return v!=null&&/^\s*\d+(?:\.\d+)?\s*$/.test(String(v))?Number(v):null};
   return {shots:[num('total_shots',side),num('total_shots',other)],target:[num('ShotsOnTarget',side),num('ShotsOnTarget',other)]};
  };
  return Object.fromEntries(['home','away'].map(side=>[side,{
   all:selectedHistory(g,side,{competition:'all',venue:'all',period:'20'}).map(m=>read(m,g[side].id)),
   venue:selectedHistory(g,side,{competition:'all',venue:'match',period:'10'}).map(m=>read(m,g[side].id))
  }]));
 }
 function betclicShotRate(rows,side,cat,line,outcome){
  if(!Number.isFinite(line)||!['OVER','UNDER'].includes(outcome))return '—';
  const values=rows.map(r=>{
   if(!r)return null;
   const pair=cat.includes('ON_TARGET')?r.target:r.shots;
   if(cat.startsWith('HOME_'))return pair[side==='home'?0:1];
   if(cat.startsWith('AWAY_'))return pair[side==='away'?0:1];
   return pair.every(Number.isFinite)?pair[0]+pair[1]:null;
  }).filter(Number.isFinite);
  if(!values.length)return '—';
  const hits=values.filter(v=>outcome==='OVER'?v>line:v<line).length,ties=values.filter(v=>v===line).length;
  return hits+'/'+values.length+(ties?' ('+ties+' = seuil)':'');
 }
 function renderBetclicSnapshot(g,root){
  const section=el('section','','pp-panel');
  section.append(el('h2','Cotes Betclic'));
  const info=el('p','Source : PulseScore · Cotes avant-match, non actualisées en direct.','notice');section.append(info);
  const output=el('div',''),status=el('p','','notice'),refresh=el('button','Actualiser');
  refresh.onclick=()=>{betclicSiteChecked=0;loadBetclicSite();status.textContent='Chargement…'};
  const details=el('details',''),summary=el('summary','Importer une capture manuellement (secours)');
  const file=document.createElement('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Importer la capture Betclic');
  details.append(summary,file);
  section.append(refresh,status,output,details);root.append(section);
  function draw(){
   output.replaceChildren();
   const local=betclicLocalSnapshot?.games?.[g.id],site=betclicSiteSnapshot?.games?.[g.id];
   const entry=local&&(!site||Date.parse(local.capturedAt)>Date.parse(site.capturedAt))?local:site;
   if(!entry){status.textContent=betclicSiteState==='loading'?'Chargement des cotes…':betclicSiteState==='unavailable'?'Capture automatique indisponible.':'Aucune cote associée à cette rencontre. Seuls les matchs identifiés avant leur coup d’envoi disposent d’une capture. Utilise le filtre Cotes Betclic disponibles dans Rencontres.';return;}
   const capture=Date.parse(entry.capturedAt),kickoff=Date.parse(g.kickoff);
   if(!Number.isFinite(capture)||!Number.isFinite(kickoff)||capture>=kickoff||capture>Date.now()+60000||Math.abs(Date.parse(entry.kickoff)-kickoff)>900000){status.textContent='Capture non valide ou horaire du match modifié.';return;}
   const old=Date.now()-capture>86400000||Date.now()>=kickoff;
   status.textContent='Capture : '+new Date(capture).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+(old?' · Historique / à vérifier':' · Avant-match')+(entry===local?' · Import manuel':' · Import automatique');
   const groups=new Map(), shotRows=(entry.markets||[]).some(m=>m.canonicalMarket?.includes('SHOTS'))&&history&&teamStats?betclicShotRows(g):null;
   for(const m of entry.markets||[]){
    if(m.period!=='FULL_TIME')continue;
    const label=betclicLabels[m.canonicalMarket]||m.rawName||m.canonicalMarket||'Autre';
    if(!groups.has(label))groups.set(label,{rows:[],shots:m.canonicalMarket?.includes('SHOTS')});
    for(const s of m.selections||[]){
     const odds=Number(s.odds);if(!Number.isFinite(odds)||odds<=1)continue;
     const row=[s.rawName||s.canonicalOutcome||'—',s.line??m.line??'—',odds.toFixed(2),(100/odds).toFixed(1)+' %'];
     if(groups.get(label).shots){const line=Number(s.line??m.line),get=(side,scope,n)=>shotRows?betclicShotRate(shotRows[side][scope].slice(0,n),side,m.canonicalMarket,line,s.canonicalOutcome):'—';
      row.push(get('home','all',10)+' · '+get('home','all',20),get('away','all',10)+' · '+get('away','all',20),get('home','venue',10),get('away','venue',10));}
     groups.get(label).rows.push(row);
    }
   }
   for(const [label,{rows,shots}] of groups){if(!rows.length)continue;
    const scroll=el('div','','player-scroll'),table=el('table','','history-table'),header=el('tr','');
    for(const h of ['Sélection','Palier','Cote','Prob. implicite*',...(shots?['Dom. L10 · L20','Ext. L10 · L20','Domicile L10','Extérieur L10']:[])])header.append(el('th',h));table.append(header);
    for(const row of rows){const tr=el('tr','');for(const v of row)tr.append(el('td',String(v)));table.append(tr)}
    output.append(el('h3',label));scroll.append(table);output.append(scroll);
   }
   if(!output.childNodes.length)output.append(el('p','Aucun marché disponible.','notice'));
   else output.append(el('small','* 1 / cote, marge du bookmaker non retirée. Ce n’est pas une probabilité issue du modèle. Tirs : passages stricts/nombre de matchs documentés, toutes compétitions, puis domicile/extérieur. Le seuil exact est indiqué séparément (remboursement éventuel selon le marché).'));
  }
  file.onchange=async()=>{try{const f=file.files[0];if(!f)return;if(f.size>100*1024*1024)throw Error('Fichier trop volumineux');const data=JSON.parse(await f.text());if(!data.games||typeof data.games!=='object'||Array.isArray(data.games))throw Error('Format non reconnu');betclicLocalSnapshot=data;draw();}catch(e){status.textContent='Import impossible : '+e.message;}};
  if(betclicSiteState==='idle'||Date.now()-betclicSiteChecked>=60000)loadBetclicSite();
  draw();
 }

loadBetclicSite();
