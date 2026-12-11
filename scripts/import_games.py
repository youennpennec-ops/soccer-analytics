"""Import calendar locally. Do not publish provider data without permission."""
import json, os, re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode

COMPETITIONS = {"ucl": {"id": "l_0bfbkO", "season": "2026/2027"}}

def records(obj):
    if isinstance(obj, dict):
        if str(obj.get("id", "")).startswith("m_"):
            yield obj
        else:
            for v in obj.values():
                yield from records(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from records(v)

def pick(obj, *keys):
    for k in keys:
        if obj.get(k) is not None:
            return obj[k]
    return None

def team(m, side):
    t = pick(m, side, side+"_team", side+"Team")
    if not isinstance(t, dict):
        raise ValueError("Missing team object: "+side)
    name = pick(t, "name", "short_name", "shortName")
    if not isinstance(name, str) or not name:
        raise ValueError("Missing team name")
    logo = pick(t, "image", "logo", "image_url", "logo_url")
    return {"id": t.get("id"), "name": name, "logo": logo if isinstance(logo,str) and logo.startswith("https://") else None}

def normalize(m, competition):
    date, time = m.get("date"), m.get("time_utc")
    if not isinstance(date,str) or not isinstance(time,str):
        raise ValueError("Missing UTC date or time")
    dt = datetime.fromisoformat((time if "T" in time else date+"T"+time).replace("Z","+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    dt = dt.astimezone(timezone.utc)
    status = m.get("status")
    if not isinstance(status,str):
        raise ValueError("Missing status")
    h, a = m.get("score_home"), m.get("score_away")
    score = f"{h} - {a}" if type(h) is int and type(a) is int else m.get("score")
    if isinstance(score,dict):
        h = pick(score,"home","home_score","homeScore")
        a = pick(score,"away","away_score","awayScore")
        score = f"{h} - {a}" if type(h) is int and type(a) is int else None
    elif not isinstance(score,str):
        score = None
    return {"id":m["id"],"competition":competition,"kickoff":dt.isoformat(),"status":status,"home":team(m,"home"),"away":team(m,"away"),"score":score}

def main():
    key=os.environ["PITCHAPI_KEY"]
    if not key: raise SystemExit("Missing API key")
    with urlopen(Request("https://api.pitchapi.dev/v1/leagues",headers={"X-API-KEY":key,"Accept":"application/json"}),timeout=45) as r:
        catalog=json.load(r)
    def league_records(obj):
        if isinstance(obj,dict):
            if str(obj.get("id","")).startswith("l_"): yield obj
            else:
                for v in obj.values(): yield from league_records(v)
        elif isinstance(obj,list):
            for v in obj: yield from league_records(v)
    print("CATALOG ROOT:", list(catalog.keys()) if isinstance(catalog, dict) else type(catalog).__name__)
    for league in league_records(catalog):
        print("LEAGUE CATALOG:", json.dumps({k:v for k,v in league.items() if k not in ("image","image_url","logo","logo_url")}, ensure_ascii=False))
    competitions=dict(COMPETITIONS)
    for code,names in {"uel":{"europa league","uefa europa league"},"uecl":{"conference league","uefa conference league","uefa europa conference league"}}.items():
        candidates=[l for l in league_records(catalog) if str(l.get("name","")).strip().lower() in names and "2026/2027" in [str(v) for v in l.get("seasons",[])]]
        if len(candidates)!=1: raise ValueError(f"{code}: expected one league, found {len(candidates)}")
        competitions[code]={"id":candidates[0]["id"],"season":"2026/2027"}
    domestic = {"fr1":"l_3FJFUl","fr2":"l_0275VP","en1":"l_4WFCIZ","en2":"l_4DWyTT","de1":"l_1Isor4","de2":"l_3hvsne","it1":"l_0ALvwF","it2":"l_0jy5yE","es1":"l_0ErfuF","es2":"l_3kyHLd","nl1":"l_4H43wr","pt1":"l_4QexZg","be1":"l_2L6d1F","at1":"l_3zsMpo","tr1":"l_0S1uaf","ch1":"l_4d6Bwl","gr1":"l_3xwVF2","sc1":"l_1LMdEO","dk1":"l_49Zmno","cz1":"l_0F4I4F","hr1":"l_2tFk9k","rs1":"l_2xBPKk"}
    by_id = {l["id"]: l for l in league_records(catalog)}
    for code, lid in domestic.items():
        league = by_id.get(lid)
        if not league or "2026/2027" not in league.get("seasons", []):
            raise ValueError(f"Missing expected league or season: {code} {lid}")
        competitions[code] = {"id": lid, "season": "2026/2027"}
        print("Resolved:", code, league["name"], league.get("country_code"), lid)
    games={}
    previous=Path("data/games.json")
    if previous.exists():
        games={g["id"]:g for g in json.loads(previous.read_text(encoding="utf-8"))["games"] if g["competition"] not in competitions}
    for code,c in competitions.items():
        url="https://api.pitchapi.dev/v1/leagues/"+c["id"]+"/matches?"+urlencode({"season":c["season"],"status":"all"})
        with urlopen(Request(url,headers={"X-API-KEY":key,"Accept":"application/json"}),timeout=45) as r:
            raw=json.load(r)
        matches=list(records(raw))
        if not matches: raise SystemExit("No match records found: "+code)
        print("Calendar count:", code, len(matches))
        # Only field names and counts are logged; no raw provider data.
        print("Match schema:", sorted(matches[0].keys()))
        for field in ("home","away","home_team","away_team","homeTeam","awayTeam","score"):
            if isinstance(matches[0].get(field),dict):
                print(field,"fields:",sorted(matches[0][field].keys()))
        skipped = 0
        for m in matches:
            if not isinstance(m.get("date"), str) or not m.get("date") or not isinstance(m.get("time_utc"), str) or not m.get("time_utc"):
                print("Skipped missing kickoff:", code, m.get("id"), "date:", m.get("date"), "time:", m.get("time_utc"))
                skipped += 1
                continue
            g=normalize(m,code)
            games[g["id"]]=g
        if skipped == len(matches):
            raise ValueError("No valid kickoff records: "+code)
        print("Accepted calendar:", code, len(matches)-skipped, "skipped:", skipped)
    out=Path("data/games.json")
    out.parent.mkdir(exist_ok=True)
    tmp=out.with_suffix(".tmp")
    tmp.write_text(json.dumps({"games":sorted(games.values(),key=lambda g:g["kickoff"])},ensure_ascii=False),encoding="utf-8")
    tmp.replace(out)
    print("Validated calendar records:",len(games))

if __name__=="__main__":
    main()
