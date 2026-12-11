/* Vue quotidienne, sans cotes. */
let crossView='matches';
let crossMode=false,crossScope='ucl',crossType='all',crossKind='all',crossMin='75',crossN='5',crossPeriod='10',crossVenue='all',crossSort='strength';
function renderCrossDay(){
 const root=$('analysis');root.replaceChildren();$('tabs').hidden=crossMode;$('toggle').hidden=crossMode;
 if(!crossMode)return;
 root.append(el('h2','Analyse croisée','history-title'));
 const bar=el('div','','history-controls');
 const ctl=(options,value,set,label)=>select(options,value,set,label);
 bar.append(ctl([['5','L5'],['10','L10'],['20','L20'],['season','Saison']],crossPeriod,v=>crossPeriod=v,'Période'),ctl([['all','Global'],['match','Domicile / Extérieur']],crossVenue,v=>crossVenue=v,'Lieu'),ctl([['all','Toutes compétitions'],['national','Championnat'],['europe','Europe'],['cup','Coupe nationale'],['ucl','Champions League'],['uel','Europa League'],['uecl','Conference League']],crossScope,v=>crossScope=v,'Compétition historique'),ctl([['all','Toutes statistiques'],...CrossEngine.metrics.map(m=>[m[0],m[1]])],crossType,v=>crossType=v,'Statistique'),ctl([['all','Équipes et totaux'],['team','Équipes'],['total','Totaux']],crossKind,v=>crossKind=v,'Type'),ctl(['60','75','80','85','90','95','100'].map(v=>[v,v+' %']),crossMin,v=>crossMin=v,'Fréquence minimale'),ctl(['1','5','10','15','20'].map(v=>[v,'n ≥ '+v]),crossN,v=>crossN=v,'Échantillon minimal'),ctl([['strength','Fréquence décroissante'],['sample','Échantillon décroissant'],['time','Heure du match'],['count','Nombre de critères']],crossSort,v=>crossSort=v,'Tri'));
 root.append(bar);
 const nav=el('div','','history-controls cross-nav');for(const [id,name] of [['matches','Rencontres'],['stats','Indicateurs'],['freq','Fréquences']]){const b=el('button',name);b.setAttribute('aria-selected',String(crossView===id));b.onclick=()=>{crossView=id;render()};nav.append(b)}root.append(nav);
 if(!history||!teamStats){root.append(el('p','Historique ou statistiques indisponibles.'));return}
 const date=$('date').value;if(!date){root.append(el('p','Sélectionner une date pour analyser les rencontres.'));return}
 const matches=[...new Map(games.filter(g=>day(g.kickoff)===date).map(g=>[g.id,g])).values()];
 const scopes=[...new Set([crossScope,'all','national','europe','ucl'])],opts={period:crossPeriod,venue:crossVenue};
 const result=matches.map(g=>{const data=Object.fromEntries(scopes.map(s=>[s,CrossEngine.analyze(g,s,opts,selectedHistory,teamStats)]));const rows=data[crossScope].filter(x=>(crossType==='all'||x.key===crossType)&&(crossKind==='all'||(crossKind==='total')===(x.side==='total'))&&x.minN>=Number(crossN)&&x.strength!==null&&x.strength>=Number(crossMin)).sort((a,b)=>crossSort==='sample'?b.minN-a.minN||b.strength-a.strength:b.strength-a.strength||b.minN-a.minN||b.threshold-a.threshold);return {g,data,rows}});
 result.sort((a,b)=>crossSort==='count'?b.rows.length-a.rows.length:crossSort==='time'?Date.parse(a.g.kickoff)-Date.parse(b.g.kickoff):crossSort==='sample'?(b.rows[0]?.minN??-1)-(a.rows[0]?.minN??-1):(b.rows[0]?.strength??-1)-(a.rows[0]?.strength??-1));
 root.append(el('small',matches.length+' rencontres · '+result.reduce((n,x)=>n+x.rows.length,0)+' critères concordants · fréquence minimale des deux historiques, non prédictive. n < 10 : échantillon limité.'));
 const fmt=v=>v===null?'—':v.toLocaleString('fr-FR',{maximumFractionDigits:2}),freq=v=>v.n?fmt(v.p)+' % · '+v.k+'/'+v.n:'— · 0/0';
 const label=(x,g)=>x.side==='total'?'Total match':g[x.side].name;
 const title=(x,g)=>label(x,g)+' · '+x.label+' +'+fmt(x.threshold);
 const groupRows=rows=>{const groups=new Map();for(const x of rows){const k=x.key+'|'+x.side;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}return [...groups.values()].map(rs=>rs.sort((a,b)=>b.threshold-a.threshold))};
 function rate(v,name){const wrap=el('div','','cross-rate'),line=el('div','','cross-rate-line');line.append(el('span',name),el('strong',freq(v)));const track=el('div','','cross-track'),fill=el('div','','cross-fill');fill.style.width=(v.p??0)+'%';fill.style.background=v.n<10?'#94a3b8':v.p>=75?'#22d3ee':v.p>=60?'#facc15':'#fb923c';track.append(fill);wrap.append(line,track);return wrap}
 function names(x,g){return x.side==='total'?[g.home.name+' · total',g.away.name+' · total']:[g[x.side].name+' · produit',g[x.side==='home'?'away':'home'].name+' · concédé']}
 function detail(x,g,data){const fold=el('details','','cross-row'),s=el('summary','');s.append(el('strong',title(x,g)),el('span',freq(x.a)),el('span',freq(x.b)));fold.append(s);const n=names(x,g);fold.append(rate(x.a,n[0]),rate(x.b,n[1]));const t=el('table','','history-table'),h=el('tr','');for(const v of ['Compétition','A','B','Moy. A','Moy. B','Croisée'])h.append(el('th',v));t.append(h);for(const scope of scopes){const v=data[scope].find(y=>y.key===x.key&&y.side===x.side&&y.threshold===x.threshold);if(!v)continue;const tr=el('tr','');for(const z of [{all:'Toutes',national:'Championnat',europe:'Europe',cup:'Coupe',ucl:'LDC',uel:'Europa',uecl:'Conference'}[scope],freq(v.a),freq(v.b),fmt(v.a.mean),fmt(v.b.mean),fmt(v.cross)])tr.append(el('td',z));t.append(tr)}const scroll=el('div','','ma-scroll');scroll.append(t);fold.append(scroll);return fold}
 function header(g){const h=el('div','','cross-match-head');h.append(logo(g.home));const b=el('button',g.home.name+' – '+g.away.name);b.onclick=()=>openMatch(g.id);h.append(b,logo(g.away));return h}
 function preview(x,g,data){const box=el('div','','cross-preview'),n=names(x,g);box.append(el('strong',title(x,g)),rate(x.a,n[0]),rate(x.b,n[1]));const means=el('div','','cross-means');for(const [name,v] of [['Moy. A',x.a.mean],['Moy. B',x.b.mean],['Croisée',x.cross]]){const cell=el('div','');cell.append(el('small',name),el('strong',fmt(v)));means.append(cell)}box.append(means);const compare=el('div','','cross-compare');for(const scope of ['all','national','europe']){const v=data[scope].find(y=>y.key===x.key&&y.side===x.side&&y.threshold===x.threshold);compare.append(el('small',({all:'Toutes',national:'Championnat',europe:'Europe'})[scope]+' : '+(v?.strength==null?'—':fmt(v.strength)+' %')+(v&&v.minN<10?' · n='+v.minN:'')))}box.append(compare);return box}
 function grouped(rows,g,data){const more=el('details','','cross-more');more.append(el('summary','Tous les critères ('+rows.length+')'));for(const rs of groupRows(rows)){const group=el('details','','cross-group');group.append(el('summary',label(rs[0],g)+' · '+rs[0].label+' ('+rs.length+' paliers)'));for(const x of rs)group.append(detail(x,g,data));more.append(group)}return more}
 if(crossView==='matches'){
 const overview=el('details','','cross-overview');overview.append(el('summary',matches.length+' rencontres · '+result.reduce((n,x)=>n+x.rows.length,0)+' critères · classement'));const max=Math.max(1,...result.map(x=>x.rows.length));for(const {g,rows} of [...result].sort((a,b)=>b.rows.length-a.rows.length)){const line=el('div','','cross-ranking'),track=el('div','','cross-track'),fill=el('div','','cross-fill');fill.style.width=rows.length/max*100+'%';fill.style.background='#22d3ee';track.append(fill);line.append(el('span',g.home.name+' – '+g.away.name),track,el('strong',String(rows.length)));overview.append(line)}root.append(overview);const cards=el('div','','match-sheet-grid');cards.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:12px;align-items:start';root.append(cards);
 for(const {g,data,rows} of result){const card=el('section','','dash-card cross-card cross-compact');card.append(header(g),el('small',new Date(g.kickoff).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'})+' · '+rows.length+' critères','cross-count'));
 card.append(crossMatchProfile(g,opts,data));
 if(rows.length){const candidates=groupRows(rows).map(rs=>rs[0]).sort((a,b)=>b.strength-a.strength||b.minN-a.minN);const chosen=[],seen=new Set();for(const x of candidates){if(!seen.has(x.key)){chosen.push(x);seen.add(x.key)}}for(const x of candidates){if(chosen.length>=4)break;if(!chosen.includes(x))chosen.push(x)}
 const table=el('table','','cross-mini'),h=el('tr','');for(const v of ['Indicateur','A','B','Moy.'])h.append(el('th',v));table.append(h);for(const x of chosen.slice(0,4)){const tr=el('tr',''),n=names(x,g),td=el('td',''),b=el('button',title(x,g));b.onclick=()=>{const d=detail(x,g,data);d.open=true;const old=card.querySelector('.cross-inline');if(old)old.remove();const wrap=el('div','','cross-inline');wrap.append(d);card.append(wrap)};td.append(b);tr.append(td);for(const [i,v] of [x.a,x.b].entries()){const cell=el('td',fmt(v.p)+' %');cell.title=n[i]+' · '+v.k+'/'+v.n;cell.style.color=v.n<10?'#94a3b8':v.p>=75?'#22d3ee':'#facc15';cell.append(el('small',v.k+'/'+v.n));tr.append(cell)}tr.append(el('td',fmt(x.cross)));table.append(tr)}card.append(table,grouped(rows,g,data))}else card.append(el('small','Aucun critère répondant aux filtres.'));cards.append(card)}
 }
 else {const flat=result.flatMap(({g,data,rows})=>groupRows(rows).map(rs=>({g,data,rs,x:[...rs].sort((a,b)=>b.strength-a.strength||b.minN-a.minN||b.threshold-a.threshold)[0]})));const groups=new Map();for(const item of flat){const key=crossView==='stats'?item.x.label:String(item.x.strength>=100?100:item.x.strength>=95?95:item.x.strength>=90?90:item.x.strength>=85?85:item.x.strength>=80?80:item.x.strength>=75?75:60);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item)}for(const [key,items] of [...groups].sort((a,b)=>crossView==='freq'?Number(b[0])-Number(a[0]):a[0].localeCompare(b[0]))){const card=el('section','','dash-card cross-card cross-wide');card.append(el('h3',key+(crossView==='freq'?' % minimum':'')+' · '+items.length+' groupes'));for(const {g,data,rs,x} of items.sort((a,b)=>crossSort==='time'?Date.parse(a.g.kickoff)-Date.parse(b.g.kickoff):crossSort==='sample'?b.x.minN-a.x.minN:b.x.strength-a.x.strength)){const fold=el('details','','cross-group');fold.append(el('summary',g.home.name+' – '+g.away.name+' · '+title(x,g)+' · '+fmt(x.strength)+' %'));fold.append(header(g),preview(x,g,data));for(const row of rs)fold.append(detail(row,g,data));card.append(fold)}root.append(card)}if(!flat.length)root.append(el('p','Aucun critère répondant aux filtres.'))}
}

function crossMatchProfile(g,opts,data){
 const box=el('div','','match-sheet-profile');box.style.cssText='display:grid;gap:8px;margin:10px 0';
 const teams=el('div','');teams.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px';
 const scope=opts.competition??g.competition,window=opts.period??'5',place=opts.venue??'all';const label=({all:'Toutes compétitions',ucl:'C1',uel:'C3',uecl:'C4',europe:'Europe',national:'Championnat',cup:'Coupe nationale'})[scope]||(typeof leagueNames!=='undefined'?leagueNames[scope]:null)||scope;const profileLabel=label+' · '+(window==='season'?'Saison':'L'+window);const samples=['home','away'].map(side=>selectedHistory(g,side,{period:window,venue:place,competition:scope}));
 const fmt=v=>v==null?'—':v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});
 for(const [i,side] of ['home','away'].entries()){
 const team=g[side],ref=associationFor(g,side),cell=el('div','');cell.style.cssText='padding:8px;border:1px solid #334155;border-radius:8px;min-width:0';
 cell.append(el('strong',team.name),el('div',ref?ref.name+' · UEFA #'+ref.rank:'UEFA : non renseigné'));
 if(ref&&scope==='ucl')cell.append(el('small','Priorité C1 proposée : '+(ref.rank<=5?60:ref.rank<=10?70:ref.rank<=20?80:90)+' %'));
 const form=el('div','');form.style.cssText='display:flex;gap:4px;margin:6px 0';
 for(const m of samples[i]){const p=CrossEngine.pair(m,'goals',teamStats),own=m.home.id===team.id?p[0]:p[1],opp=m.home.id===team.id?p[1]:p[0],v=own>opp?'V':own<opp?'D':'N';const b=el('span',v);b.style.cssText='padding:3px 7px;border-radius:4px;color:white;background:'+(v==='V'?'#15803d':v==='D'?'#b91c1c':'#64748b');form.append(b)}
 cell.append(form,el('small',profileLabel+' · '+samples[i].length+(window==='season'?' matchs':'/'+window)));renderTeamAlerts(team,cell);teams.append(cell)}
 box.append(matchContextProfile(g,window,place));
 box.append(teams);
 const abs=el('details','','dash-card');abs.style.cssText='padding:10px;border:1px solid #334155;border-radius:8px';abs.open=true;abs.append(el('summary','Absences et compositions · non vérifiées'));const absGrid=el('div','');absGrid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px';for(const side of ['home','away']){const c=el('div','','dash-card');c.append(el('strong',g[side].name),el('p','Blessures et suspensions : données non vérifiées'),el('small','Composition et impact : non évalués'));absGrid.append(c)}abs.append(absGrid);box.append(abs);
 const grid=el('div','');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px';
 const resultStats=samples.map((ms,i)=>{let n=0,w=0,d=0;for(const m of ms){const p=CrossEngine.pair(m,'goals',teamStats);if(p.some(v=>v==null||!Number.isFinite(v)))continue;const own=m.home.id===g[['home','away'][i]].id?0:1;n++;if(p[own]>p[1-own])w++;else if(p[own]===p[1-own])d++}return {n,w,d}});
 for(const [label,kind] of [['Favoris','w'],['Double chance','wd']]){const card=el('article','','dash-card');card.style.cssText='padding:10px;border:1px solid #334155;border-radius:8px';card.append(el('strong',label));const row=el('div','');row.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px';resultStats.forEach((v,i)=>{const c=el('div',''),k=v.w+(kind==='wd'?v.d:0);c.style.textAlign=i?'right':'left';const value=el('strong',v.n?Math.round(k/v.n*100)+' %':'—');value.style.cssText='display:block;font-size:22px;color:'+(i?'#facc15':'#22d3ee');c.append(el('small',g[['home','away'][i]].name),value,el('small',k+'/'+v.n+' matchs'));row.append(c)});card.append(row,el('small',kind==='w'?'Fréquence de victoires · historique':'Fréquence sans défaite · historique'));grid.append(card)}
 for(const [key,label] of [['goals','Buts'],['ShotsOnTarget','Tirs cadrés'],['total_shots','Tirs'],['corners','Corners']]){
 const stats=samples.map((ms,i)=>[false,true].map(against=>CrossEngine.summarize(ms.map(m=>{const p=CrossEngine.pair(m,key,teamStats),own=m.home.id===g[['home','away'][i]].id?0:1;return p[against?1-own:own]}),0)));
 const cross=(a,b)=>a.mean==null||b.mean==null?null:(a.mean+b.mean)/2;
 const x=cross(stats[0][0],stats[1][1]),y=cross(stats[1][0],stats[0][1]);
 const card=el('article','','dash-card');card.style.cssText='padding:10px;border:1px solid #334155;border-radius:8px;display:grid;gap:6px;min-width:0';
 card.append(el('strong',label));
 const row=el('div','');row.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px';
 for(const [j,v] of [x,y].entries()){const col=el('div','');col.style.textAlign=j?'right':'left';const n=el('strong',fmt(v));n.style.cssText='font-size:22px;color:'+(j?'#facc15':'#22d3ee');const name=el('strong',g[['home','away'][j]].name);name.style.cssText='display:block;font-size:12px;overflow-wrap:anywhere';const coverage=el('small',stats[j][0].n+' matchs');coverage.title='Calcul croisé : '+stats[j][0].n+' matchs offensifs / '+stats[1-j][1].n+' adverses';coverage.style.display='block';const detail=el('small','Pour : '+fmt(stats[j][0].mean)+' / Contre : '+fmt(stats[j][1].mean));detail.style.display='block';col.append(name,n,coverage,detail);row.append(col)}card.append(row);
 if(x!==null&&y!==null&&x+y>0){const bar=el('div','');bar.style.cssText='display:flex;height:6px;gap:2px;overflow:hidden;border-radius:4px';for(const [j,v] of [x,y].entries()){const part=el('div','');part.style.cssText='flex:'+v+';background:'+(j?'#ca8a04':'#0891b2');bar.append(part)}card.append(bar)}
 card.append(el('strong','Total croisé : '+fmt(x===null||y===null?null:x+y)));grid.append(card)
 }const yellow=el('article','','dash-card');yellow.append(el('strong','Cartons jaunes'),el('p','Couverture à vérifier'),el('small','Arbitre : non vérifié'));grid.append(yellow);box.append(grid);
 const comparison=el('section','','dash-section');comparison.append(el('h3','Comparaison des contextes de compétition'));
 const table=el('table','','cross-mini'),head=el('tr','');for(const h of ['Contexte','Matchs','Buts','Tirs','Cadrés','Corners'])head.append(el('th',h));table.append(head);
 for(const [scope,title] of [[g.competition,'Même compétition (prioritaire)'],['europe','Europe (ensemble)'],['national','Championnat national'],['all','Toutes compétitions']]){
 const ms=['home','away'].map(side=>selectedHistory(g,side,{period:window,venue:place,competition:scope}));const tr=el('tr','');tr.append(el('td',title),el('td',ms.map(x=>x.length).join(' / ')));
 for(const key of ['goals','total_shots','ShotsOnTarget','corners']){
 const stats=ms.map((rows,j)=>[false,true].map(against=>CrossEngine.summarize(rows.map(m=>{const p=CrossEngine.pair(m,key,teamStats),own=m.home.id===g[['home','away'][j]].id?0:1;return p[against?1-own:own]}),0)));
 const cross=(a,b)=>a.mean==null||b.mean==null?null:(a.mean+b.mean)/2;const x=cross(stats[0][0],stats[1][1]),y=cross(stats[1][0],stats[0][1]);const td=el('td','');td.style.whiteSpace='nowrap';td.title='Valeurs disponibles : '+stats[0][0].n+'/'+stats[1][1].n+' ; '+stats[1][0].n+'/'+stats[0][1].n;const left=el('span',fmt(x)),right=el('span',fmt(y));left.style.color='#22d3ee';right.style.color='#facc15';td.append(left,el('span',' / '),right);tr.append(td);
 }table.append(tr)}
 const scroll=el('div','');scroll.style.overflowX='auto';scroll.append(table);comparison.append(scroll,el('small','Moyennes croisées : domicile / extérieur. Effectifs détaillés au survol.'));box.append(comparison);
 if(samples.some(ms=>ms.length<10))box.append(el('small','Attention : moins de 10 matchs dans au moins un historique.','notice'));
 const warnings=(data.all||[]).filter(x=>x.minN>=5&&x.strength>=75).map(x=>({x,y:(data.ucl||[]).find(y=>y.key===x.key&&y.side===x.side&&y.threshold===x.threshold)})).filter(({y})=>y&&y.minN>=5&&y.strength<75).sort((a,b)=>(b.x.strength-b.y.strength)-(a.x.strength-a.y.strength));
 for(const {x,y} of warnings.slice(0,3)){const line=el('small','⚠ '+(x.side==='total'?'Total':g[x.side].name)+' · '+x.label+' +'+fmt(x.threshold)+' : '+fmt(x.strength)+' % → '+fmt(y.strength)+' % en C1');line.style.color='#fbbf24';box.append(line)}
 box.append(el('small','Fréquences descriptives : minimum des deux historiques. Pondération UEFA non appliquée.'));
 return box;
}

function matchContextProfile(g,window,place){
 const box=el('section','','dash-card');box.style.cssText='padding:10px;border:1px solid #334155;border-radius:8px;display:grid;gap:6px';
 box.append(el('strong','Profil du match'));
 const ms=['home','away'].map(side=>selectedHistory(g,side,{period:window,venue:place,competition:g.competition}));
 const metrics=['goals','total_shots','ShotsOnTarget','corners'].map(key=>{
 const st=ms.map((rows,j)=>[false,true].map(against=>CrossEngine.summarize(rows.map(m=>{const p=CrossEngine.pair(m,key,teamStats),own=m.home.id===g[['home','away'][j]].id?0:1;return p[against?1-own:own]}),0)));
 const cross=(a,b)=>a.mean==null||b.mean==null?null:(a.mean+b.mean)/2;
 return {x:cross(st[0][0],st[1][1]),y:cross(st[1][0],st[0][1]),n:Math.min(...st.flat().map(x=>x.n))};
 });
 const tags=el('div','');tags.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
 const tag=(label,color)=>{const t=el('span',label);t.style.cssText='padding:4px 8px;border:1px solid '+color+';border-radius:6px;color:'+color;tags.append(t)};
 const [goals,shots,sot,corners]=metrics;
 const total=m=>m.x==null||m.y==null?null:m.x+m.y;
 if(Math.min(...ms.map(x=>x.length))<5)tag('Historique insuffisant','#facc15');
 else {
 if(goals.n>=5&&total(goals)!==null){if(Math.abs(goals.x-goals.y)<=0.5)tag('Profil équilibré','#94a3b8');if(total(goals)>=3)tag('Volume de buts élevé','#22d3ee');else if(total(goals)<=2)tag('Volume de buts faible','#94a3b8')}
 if(shots.n>=5&&total(shots)>=28)tag('Volume de tirs élevé','#22d3ee');
 if(sot.n>=5&&total(sot)>=10)tag('Volume de tirs cadrés élevé','#22d3ee');
 if(corners.n>=5&&total(corners)>=10)tag('Volume de corners élevé','#22d3ee');
 if(!tags.children.length)tag('Aucun profil marqué','#94a3b8');
 }
 box.append(tags,el('small','Même compétition : '+ms.map(x=>x.length).join(' / ')+' matchs. Seuils descriptifs expérimentaux, non prédictifs.'));
 return box;
}

function calendarProfile(g,window='10',place='all'){
 if(!history||!teamStats)return {labels:['pending'],counts:[]};
  const ms=['home','away'].map(side=>selectedHistory(g,side,{period:window,venue:place,competition:g.competition}));
 const metrics=['goals','total_shots','ShotsOnTarget','corners'].map(key=>{
 const st=ms.map((rows,j)=>[false,true].map(against=>CrossEngine.summarize(rows.map(m=>{const p=CrossEngine.pair(m,key,teamStats),own=m.home.id===g[['home','away'][j]].id?0:1;return p[against?1-own:own]}),0)));
 const cross=(a,b)=>a.mean==null||b.mean==null?null:(a.mean+b.mean)/2;
 return {x:cross(st[0][0],st[1][1]),y:cross(st[1][0],st[0][1]),n:Math.min(...st.flat().map(x=>x.n))};
 });

 const labels=[],[goals,shots,sot,corners]=metrics;let favorite=null;
 const total=m=>m.x==null||m.y==null?null:m.x+m.y;
 if(Math.min(...ms.map(x=>x.length))<5)labels.push('insufficient');
 else {
 if(goals.n>=5&&total(goals)!==null){if(Math.abs(goals.x-goals.y)<=0.5)labels.push('balanced');if(total(goals)>=3)labels.push('goals');else if(total(goals)<=2)labels.push('closed')}
 if(shots.n>=5&&total(shots)>=28)labels.push('shots');
 if(sot.n>=5&&total(sot)>=10)labels.push('sot');
 if(corners.n>=5&&total(corners)>=10)labels.push('corners');
 if(goals.n>=5&&sot.n>=5&&total(goals)!==null&&total(sot)!==null){const dir=Math.sign(goals.x-goals.y);const gd=Math.abs(goals.x-goals.y),sd=dir*(sot.x-sot.y);if(dir&&gd>=0.75&&sd>=1.5){favorite=g[dir>0?'home':'away'].name;labels.push('favorite');if(gd>=1.25&&sd>=2.5)labels.push('strongfavorite')}}
 if(!labels.length)labels.push('neutral');
 }
 return {labels,favorite,counts:ms.map(x=>x.length)};
}
const calendarProfileNames={pending:'Chargement',insufficient:'Historique insuffisant',balanced:'Équilibré',goals:'Buts élevés',closed:'Buts faibles',shots:'Tirs élevés',sot:'Cadrés élevés',corners:'Corners élevés',favorite:'Favori statistique',strongfavorite:'Grand favori statistique',neutral:'Sans profil marqué'};
