import os, json, re, urllib.request, urllib.error
from pathlib import Path
from urllib.parse import quote

BASE='https://api.pitchapi.dev/v1'
SEASON='2026/2027'
key=os.environ.get('PITCHAPI_KEY') or os.environ.get('PITCH_KEY')
if not key and Path('.env').exists():
    for line in Path('.env').read_text(encoding='utf-8-sig').splitlines():
        name, sep, value=line.partition('=')
        if sep and name.strip() in ('PITCHAPI_KEY','PITCH_KEY'):
            key=value.strip().strip('\"\''); break
if not key:
    raise SystemExit('Configurer PITCHAPI_KEY dans .env ou dans les variables environnement.')
report=[]
def get(path):
    entry={'endpoint':path}
    try:
        req=urllib.request.Request(BASE+path,headers={'X-API-KEY':key,'Accept':'application/json'})
        with urllib.request.urlopen(req,timeout=45) as r:
            entry['http']=r.status
            entry['quota_headers']={k:v for k,v in r.headers.items() if 'ratelimit' in k.lower() or 'quota' in k.lower()}
            obj=json.load(r)
            entry['response']=obj
    except urllib.error.HTTPError as e:
        entry['http']=e.code
        try: entry['response']=json.loads(e.read())
        except Exception: pass
    except Exception as e:
        entry['error']=type(e).__name__
    report.append(entry)
    print(path, entry.get('http',entry.get('error')))
    return entry.get('response') if entry.get('http')==200 else None

def records(obj,prefix):
    if isinstance(obj,dict):
        if isinstance(obj.get('id'),str) and obj['id'].startswith(prefix): yield obj
        for v in obj.values(): yield from records(v,prefix)
    elif isinstance(obj,list):
        for v in obj: yield from records(v,prefix)

def main():
    leagues=list(records(get('/leagues'),'l_'))
    candidates=[x for x in leagues if 'champions league' in str(x.get('name','')).lower()]
    print('Competitions candidates:',[(x['id'],x.get('name')) for x in candidates])
    league_id=os.environ.get('PITCH_LEAGUE_ID')
    if not league_id:
        exact=[x for x in candidates if str(x.get('name','')).lower() in ('champions league','uefa champions league')]
        if len(exact)!=1:
            print('Selection ambigue: definir PITCH_LEAGUE_ID apres verification du catalogue.'); return
        league_id=exact[0]['id']
    get('/leagues/'+quote(league_id,safe=''))
    root='/leagues/'+quote(league_id,safe='')+'/matches?season='+quote(SEASON,safe='')
    calendar=get(root+'&status=all')
    played=list(records(get(root+'&status=played'),'m_'))
    print('Matchs joues identifies:',len({m['id'] for m in played}))
    print('Matchs calendrier identifies:',len({m['id'] for m in records(calendar,'m_')}))
    if not played: print('Aucun match identifie: verifier structure et saison.'); return
    mid=os.environ.get('PITCH_MATCH_ID') or played[0]['id']
    path='/matches/'+quote(mid,safe='')
    for suffix in ('','/stats','/h2h','/players','/players/halves','/lineups','/advanced','/advanced/players','/advanced/network','/shots','/heatmaps'):
        get(path+suffix)
    print('Match teste:',mid)

if __name__=='__main__':
    try: main()
    finally:
        # Rapport local uniquement; ne jamais publier les reponses brutes sans verifier les droits.
        output=Path('pitchapi_report.json')
        content=json.dumps({'season':SEASON,'requests_attempted':len(report),'results':report},ensure_ascii=False,indent=2)
        output.write_text(content.replace(key,'[REDACTED]'),encoding='utf-8')
        print('Rapport local:',output,'| Requetes tentees:',len(report))
