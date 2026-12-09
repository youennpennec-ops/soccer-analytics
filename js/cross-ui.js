/* Vue quotidienne, sans cotes. */
let crossMode=false,crossScope='all',crossType='all',crossKind='all',crossMin='75',crossN='5',crossPeriod='10',crossVenue='all',crossSort='strength';
function renderCrossDay(){
 const root=$('analysis');root.replaceChildren();$('tabs').hidden=crossMode;$('toggle').hidden=crossMode;
 if(!crossMode)return;
 root.append(el('h2','Analyse croisée','history-title'));
 const bar=el('div','','history-controls');
 const ctl=(options,value,set,label)=>select(options,value,set,label);
 bar.append(ctl([['5','L5'],['10','L10'],['20','L20'],['season','Saison']],crossPeriod,v=>crossPeriod=v,'Période'),ctl([['all','Global'],['match','Domicile / Extérieur']],crossVenue,v=>crossVenue=v,'Lieu'),ctl([['all','Toutes compétitions'],['national','Championnat'],['europe','Europe'],['cup','Coupe nationale'],['ucl','Champions League'],['uel','Europa League'],['uecl','Conference League']],crossScope,v=>crossScope=v,'Compétition historique'),ctl([['all','Toutes statistiques'],...CrossEngine.metrics.map(m=>[m[0],m[1]])],crossType,v=>crossType=v,'Statistique'),ctl([['all','Équipes et totaux'],['team','Équipes'],['total','Totaux']],crossKind,v=>crossKind=v,'Type'),ctl(['60','75','80','85','90','95','100'].map(v=>[v,v+' %']),crossMin,v=>crossMin=v,'Fréquence minimale'),ctl(['1','5','10','15','20'].map(v=>[v,'n ≥ '+v]),crossN,v=>crossN=v,'Échantillon minimal'),ctl([['strength','Fréquence décroissante'],['sample','Échantillon décroissant'],['time','Heure du match']],crossSort,v=>crossSort=v,'Tri'));
 root.append(bar);
 if(!history||!teamStats){root.append(el('p','Historique ou statistiques indisponibles.'));return}
 const date=$('date').value;if(!date){root.append(el('p','Sélectionner une date pour analyser les rencontres.'));return}
 const matches=[...new Map(games.filter(g=>day(g.kickoff)===date).map(g=>[g.id,g])).values()];
 const scopes=[...new Set([crossScope,'all','national','europe'])],opts={period:crossPeriod,venue:crossVenue};
 const result=matches.map(g=>{const data=Object.fromEntries(scopes.map(s=>[s,CrossEngine.analyze(g,s,opts,selectedHistory,teamStats)]));const rows=data[crossScope].filter(x=>(crossType==='all'||x.key===crossType)&&(crossKind==='all'||(crossKind==='total')===(x.side==='total'))&&x.minN>=Number(crossN)&&x.strength!==null&&x.strength>=Number(crossMin)).sort((a,b)=>crossSort==='sample'?b.minN-a.minN||b.strength-a.strength:b.strength-a.strength||b.minN-a.minN||b.threshold-a.threshold);return {g,data,rows}});
 result.sort((a,b)=>crossSort==='time'?Date.parse(a.g.kickoff)-Date.parse(b.g.kickoff):crossSort==='sample'?(b.rows[0]?.minN??-1)-(a.rows[0]?.minN??-1):(b.rows[0]?.strength??-1)-(a.rows[0]?.strength??-1));
 root.append(el('small',matches.length+' rencontres · '+result.reduce((n,x)=>n+x.rows.length,0)+' critères concordants · fréquence minimale des deux historiques, non prédictive. n < 10 : échantillon limité.'));
 const fmt=v=>v===null?'—':v.toLocaleString('fr-FR',{maximumFractionDigits:2}),freq=v=>v.n?fmt(v.p)+' % · '+v.k+'/'+v.n:'— · 0/0';
 const label=x=>x.side==='total'?'Total match':x.side==='home'?'Domicile':'Extérieur';
 for(const {g,data,rows} of result){const card=el('section','','dash-card cross-card'),head=el('div','','dash-head'),btn=el('button',g.home.name+' – '+g.away.name);btn.onclick=()=>openMatch(g.id);head.append(btn,el('small',new Date(g.kickoff).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'})+' · '+rows.length+' critères'));card.append(head);
 if(!rows.length)card.append(el('small','Aucun critère répondant aux filtres.'));
 const list=el('div','','cross-list');for(const x of rows){const fold=el('details','','cross-row'),title=el('summary',''),name=el('strong',label(x)+' · '+x.label+' +'+fmt(x.threshold)),a=el('span',freq(x.a)),b=el('span',freq(x.b));a.style.color=x.a.n<10?'#94a3b8':'#22d3ee';b.style.color=x.b.n<10?'#94a3b8':'#facc15';title.append(name,a,b);fold.append(title);
 const detail=el('div','','cross-detail');detail.append(el('small',x.side==='total'?'Historique total domicile / historique total extérieur':'Production équipe / concédé adverse'));
 const t=el('table','','history-table'),h=el('tr','');for(const s of ['Compétition','Fréquence A','Fréquence B','Moy. A','Moy. B','Croisée'])h.append(el('th',s));t.append(h);
 for(const scope of scopes){const v=data[scope].find(y=>y.key===x.key&&y.side===x.side&&y.threshold===x.threshold);if(!v)continue;const tr=el('tr','');for(const z of [{all:'Toutes',national:'Championnat',europe:'Europe',cup:'Coupe',ucl:'LDC',uel:'Europa',uecl:'Conference'}[scope],freq(v.a),freq(v.b),fmt(v.a.mean),fmt(v.b.mean),fmt(v.cross)])tr.append(el('td',z));t.append(tr)}const scroll=el('div','','ma-scroll');scroll.append(t);detail.append(scroll);fold.append(detail);list.append(fold)}
 if(rows.length){card.append(el('small','Production / concédé adverse (totaux : historique de chaque équipe)'));const more=el('details','');more.append(el('summary','Tous les critères ('+rows.length+')'),list);card.append(more);const best=rows[0];card.append(el('small','Premier critère : '+label(best)+' · '+best.label+' +'+fmt(best.threshold)+' · '+freq(best.a)+' / '+freq(best.b)))}
 root.append(card)}
}
