import json, os, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError
from import_games import records, normalize

KEY=os.environ["PITCHAPI_KEY"]
BASE="https://api.pitchapi.dev"
SEASON="2026/2027"

def get(path):
    time.sleep(.15)
    with urlopen(Request(BASE+path,headers={"X-API-KEY":KEY,"Accept":"application/json"}),timeout=45) as r:
        return json.load(r)

def leagues(obj):
    if isinstance(obj,dict):
        if str(obj.get("id","")).startswith("l_"):
            yield obj
        else:
            for v in obj.values(): yield from leagues(v)
    elif isinstance(obj,list):
        for v in obj: yield from leagues(v)

def main():
    calendar=json.loads(Path("data/games.json").read_text())["games"]
    clubs={g[s]["id"] for g in calendar for s in ("home","away")}
    if not clubs or None in clubs: raise ValueError("Invalid club IDs")
    catalog={l["id"]:l for l in leagues(get("/v1/leagues"))}
    if not catalog: raise ValueError("Empty league catalog")
    games={}
    covered={}
    skipped=[]
    for lid,l in catalog.items():
        seasons=l.get("seasons",[])
        # Restrict to the same split-year season; calendar-year leagues need a separate policy.
        if SEASON not in seasons:
            skipped.append({"id":lid,"reason":"season_not_listed"})
            continue
        try:
            raw=get("/v1/leagues/"+lid+"/matches?"+urlencode({"season":SEASON,"status":"played"}))
        except HTTPError as e:
            if e.code not in (403,404): raise
            skipped.append({"id":lid,"reason":str(e.code)})
            continue
        count=0
        for m in records(raw):
            if m.get("status")!="finished": continue
            if not any((m.get(s+"_team") or {}).get("id") in clubs for s in ("home","away")): continue
            g=normalize(m,lid)
            if g["score"] is None: continue
            games[g["id"]]=g
            count+=1
        if count: covered[lid]={"name":l.get("name",lid),"matches":count}
    if not games: raise ValueError("No history records; inspect season schema")
    out={"season":SEASON,"games":sorted(games.values(),key=lambda g:g["kickoff"]),"competitions":covered,"skipped":skipped}
    Path("data/history.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
    print("Clubs:",len(clubs),"Catalog:",len(catalog),"Competitions with matches:",len(covered),"Unique matches:",len(games),"Skipped:",len(skipped))
    counts={c:sum(c in (g["home"]["id"],g["away"]["id"]) for g in games.values()) for c in clubs}
    print("History coverage min/max:",min(counts.values()),max(counts.values()))
    print("Clubs with >=5/10/20 matches:",*[sum(n>=k for n in counts.values()) for k in (5,10,20)])

if __name__=="__main__": main()
