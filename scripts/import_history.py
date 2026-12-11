import json, os, time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError
from import_games import records, normalize

KEY=os.environ["PITCHAPI_KEY"]
BASE="https://api.pitchapi.dev"
SEASON="2026/2027"
CALENDAR_SEASON="2026"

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
        seasons={str(s) for s in l.get("seasons",[])}
        selected=SEASON if SEASON in seasons else CALENDAR_SEASON if CALENDAR_SEASON in seasons else None
        if selected is None:
            skipped.append({"id":lid,"reason":"season_not_listed"})
            continue
        try:
            raw=get("/v1/leagues/"+lid+"/matches?"+urlencode({"season":selected,"status":"played"}))
        except HTTPError as e:
            if e.code not in (403,404): raise
            skipped.append({"id":lid,"reason":str(e.code)})
            continue
        count=0
        for m in records(raw):
            if m.get("status")!="finished": continue
            if not any((m.get(s+"_team") or {}).get("id") in clubs for s in ("home","away")): continue
            if not m.get('date') or not m.get('time_utc'):
                print('Skipped history missing kickoff:',lid,m.get('id'))
                continue
            g=normalize(m,lid)
            g["season"]=selected
            if g["score"] is None: continue
            games[g["id"]]=g
            count+=1
        if count: covered[lid]={"name":l.get("name",lid),"matches":count,"season":selected}
    aliases = {"ucl":"l_0bfbkO","uel":"l_38d9HA","uecl":"l_2WZ2tt","fr1":"l_3FJFUl","fr2":"l_0275VP","en1":"l_4WFCIZ","en2":"l_4DWyTT","de1":"l_1Isor4","de2":"l_3hvsne","it1":"l_0ALvwF","it2":"l_0jy5yE","es1":"l_0ErfuF","es2":"l_3kyHLd","nl1":"l_4H43wr","pt1":"l_4QexZg","be1":"l_2L6d1F","at1":"l_3zsMpo","tr1":"l_0S1uaf","ch1":"l_4d6Bwl","gr1":"l_3xwVF2","sc1":"l_1LMdEO","dk1":"l_49Zmno","cz1":"l_0F4I4F","hr1":"l_2tFk9k","rs1":"l_2xBPKk"}
    added = 0
    for g in calendar:
        if g.get("status") != "finished" or not g.get("score") or g["competition"] not in aliases:
            continue
        if g["id"] not in games:
            games[g["id"]] = dict(g, competition=aliases[g["competition"]], season=SEASON)
            added += 1
    print("Finished calendar matches added to history:", added)
    for code, lid in aliases.items():
        subset = [g for g in games.values() if g["competition"] == lid]
        covered[lid] = {"name": catalog.get(lid, {}).get("name", code), "matches": len(subset), "season": SEASON}
        print("History coverage:", code, len(subset))
    if not games: raise ValueError("No history records; inspect season schema")
    out={"season":SEASON,"calendar_season":CALENDAR_SEASON,"games":sorted(games.values(),key=lambda g:g["kickoff"]),"competitions":covered,"skipped":skipped}
    Path("data/history.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
    print("Clubs:",len(clubs),"Catalog:",len(catalog),"Competitions with matches:",len(covered),"Unique matches:",len(games),"Skipped:",len(skipped))
    counts={c:sum(c in (g["home"]["id"],g["away"]["id"]) for g in games.values()) for c in clubs}
    print("Calendar-year competitions:",[(v["name"],v["matches"]) for v in covered.values() if v["season"]==CALENDAR_SEASON])
    for g in calendar:
        for side in ("home","away"):
            t=g[side]
            if "viking" in t["name"].lower(): print("Viking coverage:",t["name"],counts[t["id"]])
    print("History coverage min/max:",min(counts.values()),max(counts.values()))
    print("Clubs with >=5/10/20 matches:",*[sum(n>=k for n in counts.values()) for k in (5,10,20)])

if __name__=="__main__": main()
