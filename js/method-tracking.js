(() => {
  'use strict';
  const root = document.getElementById('methodTracking');
  if (!root) return;
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const decimal = (n, digits = 2) => Number(n).toLocaleString('fr-FR', {minimumFractionDigits:digits, maximumFractionDigits:digits});
  const dateLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', {day:'numeric', month:'long', year:'numeric', timeZone:'Europe/Paris'});
  const summarize = spots => {
    const won = spots.filter(s=>s.result==='won').length;
    const lost = spots.filter(s=>s.result==='lost').length;
    return {won, lost, settled:won+lost, pending:spots.filter(s=>s.result==='pending').length, total:spots.length};
  };
  const statsText = s => s.settled ? s.won+'/'+s.settled+' ('+decimal(100*s.won/s.settled,0)+' %)' : '—';
  function draw(data) {
    if (!Array.isArray(data.spots)) throw Error('Format du suivi invalide');
    const spots = [...data.spots].sort((a,b)=>b.date.localeCompare(a.date)||a.match.localeCompare(b.match));
    if(new Set(spots.map(s=>s.id)).size!==spots.length) throw Error('Entrées dupliquées');
    root.replaceChildren(node('h2','Suivi de la méthode – Tirs et tirs cadrés'));
    const summary=node('div',undefined,'method-summary');
    const totals=summarize(spots);
    const played=summarize(spots.filter(s=>s.played===true));
    for(const [label,value] of [['Sélections enregistrées',totals.total],['Résultats validés',totals.won],['Résultats non validés',totals.lost],['Réussite des sélections suivies',statsText(totals)],['Paris confirmés et réglés',statsText(played)],['En attente',totals.pending],['Journées suivies',new Set(spots.map(s=>s.date)).size]]) {
      const card=node('div',undefined,'method-stat');card.append(node('small',label),node('strong',String(value)));summary.append(card);
    }
    root.append(summary,node('p','Les résultats des sélections suivies incluent les observations sans pari confirmé. Le bilan des paris confirmés est distinct. Cet échantillon ne valide pas à lui seul la méthode.', 'method-note'));
    const markets=node('div',undefined,'method-summary');
    for(const market of [...new Set(spots.map(s=>s.market))]) {
      const v=summarize(spots.filter(s=>s.market===market));const card=node('div',undefined,'method-stat');card.append(node('small',market),node('strong',statsText(v)));markets.append(card);
    }
    root.append(markets);
    if(Array.isArray(data.tickets)&&data.tickets.length){
      const section=node('section',undefined,'method-day');
      section.append(node('h3','Tickets réellement joués — suivi distinct'),node('small','Ces tickets ne modifient pas le bilan des observations de la méthode.'));
      for(const ticket of [...data.tickets].sort((a,b)=>b.date.localeCompare(a.date))){
        const card=node('article',undefined,'method-card');
        card.append(node('strong',dateLabel(ticket.date)+' · '+ticket.type+' · Cote '+decimal(ticket.odds)),node('p',({won:'Gagné',lost:'Perdu',pending:'En attente',void:'Annulé'})[ticket.result]||'Non renseigné'));
        for(const s of ticket.selections||[]){card.append(node('p',s.time+' · '+s.match+' — '+s.selection+' · '+decimal(s.odds)));if(Number.isFinite(s.signal))card.append(node('small','Signal avant-match : '+s.signal+'/100 · Fréquence minimale : '+s.minFrequency+' %'));}
        section.append(card);
      }root.append(section);
    }
    const tools=node('div',undefined,'method-controls');
    const filter=node('select');filter.setAttribute('aria-label','Filtrer les journées du suivi');
    for(const [value,label] of [['all','Toutes les journées'],...[...new Set(spots.map(s=>s.date))].map(d=>[d,dateLabel(d)])]) {
      const opt=node('option',label);opt.value=value;filter.append(opt);
    }
    tools.append(node('span','Historique'),filter);root.append(tools);
    const history=node('div');root.append(history);
    const renderHistory=()=>{
      history.replaceChildren();
      for(const date of [...new Set(spots.map(s=>s.date))].filter(d=>filter.value==='all'||filter.value===d)){
        const daySpots=spots.filter(s=>s.date===date);const day=node('section',undefined,'method-day');
        day.append(node('h3',dateLabel(date)+' · '+statsText(summarize(daySpots))+' validées'));
        const grid=node('div',undefined,'method-grid');
        for(const s of daySpots) {
          const article=node('article',undefined,'method-card');
          const header=node('div',undefined,'method-head');
          const status=node('span',({won:'✓ Gagné',lost:'✕ Perdu',pending:'… En attente',void:'Annulé'})[s.result]||'Non renseigné','method-status '+s.result);
          if(s.played!==true) status.textContent=({won:'✓ Validé',lost:'✕ Non validé',pending:'… En attente',void:'Annulé'})[s.result]||'Non renseigné';
          header.append(node('strong',s.match),status);article.append(header,node('p',s.selection+' · Cote '+decimal(s.odds),'method-selection'));
          article.append(node('small',s.played===true?'Pari confirmé':s.played===false?'Observation non jouée':'Pari non confirmé'));
          if(s.analysis) {
            const a=s.analysis;article.append(node('small','Signal avant-match : '+a.signal+'/100 · Fréquence minimale observée : '+a.minFrequency+' % (indicateurs historiques, pas des probabilités).'));
            const details=node('details');const sum=node('summary','Historique avant-match');details.append(sum);
            const table=node('table',undefined,'method-table');const tr=node('tr');
            for(const h of ['Échantillon','L10','L20 disponible','Dom./Ext.'])tr.append(node('th',h));const thead=node('thead');thead.append(tr);table.append(thead);
            const tbody=node('tbody');
            for(const row of a.series){const r=node('tr');r.append(node('td',row.label));for(const key of ['l10','l20','venue'])r.append(node('td',row[key]?.join('/')||'—'));tbody.append(r);}
            table.append(tbody);const scroll=node('div',undefined,'method-table-wrap');scroll.append(table);details.append(scroll);article.append(details);
          }
          article.append(node('small',s.resultSource+(s.score?' · Score final : '+s.score:'')+(Number.isFinite(s.actualValue)?' · Statistique finale : '+s.actualValue:' · Nombre exact non relevé')));
          grid.append(article);
        }
        day.append(grid);history.append(day);
      }
    };
    filter.addEventListener('change',renderHistory);renderHistory();
  }
  async function load() {
    try {
      const response=await fetch('data/method_tracking.json',{cache:'no-store'});
      if(!response.ok) throw Error('HTTP '+response.status);
      draw(await response.json());
    } catch (error) {
      root.replaceChildren(node('h2','Suivi de la méthode – Tirs et tirs cadrés'),node('p','Historique indisponible. Réessayer pour actualiser les données.'));
      const retry=node('button','Actualiser');retry.addEventListener('click',load);root.append(retry);
    }
  }
  load();
})();