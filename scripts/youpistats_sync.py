"""Incremental, opt-in PitchAPI sync; never reimport the archive or publish raw responses."""
import json, os, re, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError

ALIASES = {"ucl":"l_0bfbkO","uel":"l_38d9HA","uecl":"l_2WZ2tt","fr1":"l_3FJFUl","fr2":"l_0275VP","en1":"l_4WFCIZ","en2":"l_4DWyTT","de1":"l_1Isor4","de2":"l_3hvsne","it1":"l_0ALvwF","it2":"l_0jy5yE","es1":"l_0ErfuF","es2":"l_3kyHLd","nl1":"l_4H43wr","pt1":"l_4QexZg","be1":"l_2L6d1F","at1":"l_3zsMpo","tr1":"l_0S1uaf","ch1":"l_4d6Bwl","gr1":"l_3xwVF2","sc1":"l_1LMdEO","dk1":"l_49Zmno","cz1":"l_0F4I4F","hr1":"l_2tFk9k","rs1":"l_2xBPKk"}
def dt(value):
    return datetime.fromisoformat(value.replace("Z","+00:00"))
def budget(name, ceiling):
    value=os.getenv(name,"0")
    if not value.isdecimal() or int(value)>ceiling:
        if value=="": return 0
        raise ValueError(f"{name}: expected 0..{ceiling}")
    return int(value)
def read(name):
    return json.loads(Path("data",name).read_text())
def write(name,data):
    p=Path("data",name); tmp=p.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    tmp.replace(p)
def stat_updates(calendar,history,stats,limit,get,now):
    rows={g["id"]:g for g in history["games"]}
    cached=dict(stats["matches"]); missing=set(stats.get("missing",[]))
    candidates={}
    for g in calendar["games"]:
        lid=ALIASES.get(g.get("competition"))
        if lid and g.get("status")=="finished" and re.fullmatch(r"\d+\s*-\s*\d+",str(g.get("score",""))) and dt(g["kickoff"])<now:
            if g["id"] not in rows:
                candidates[g["id"]]=dict(g,competition=lid,season=history["season"])
    # Do not retry known unavailable matches automatically. Full manual import remains available.
    for mid,g in rows.items():
        if mid not in cached and mid not in missing and g.get("status")=="finished":
            candidates[mid]=g
    calls=0
    for mid,g in sorted(candidates.items(),key=lambda x:x[1]["kickoff"],reverse=True):
        if mid in cached or mid in missing:
            rows[mid]=g
            continue
        if calls>=limit: break
        calls+=1
        try: data=get("/v1/matches/"+mid+"/stats").get("data")
        except HTTPError as e:
            if e.code!=404: raise
            data=None
        if data: cached[mid]=data
        else: missing.add(mid)
        rows[mid]=g
    if calls==0 and len(rows)==len(history["games"]): return None
    h=dict(history,games=sorted(rows.values(),key=lambda g:g["kickoff"]))
    coverage={m:dict(v) for m,v in h.get("competitions",{}).items()}
    for lid in ALIASES.values():
        count=sum(g.get("competition")==lid for g in rows.values())
        if count: coverage[lid]=dict(coverage.get(lid,{}),matches=count,season=history["season"])
    h["competitions"]=coverage
    return h,dict(stats,matches=cached,missing=sorted(missing),updated_at=now.isoformat()),calls
def confirmed(entry):
    return all(isinstance(entry.get(s),dict) and entry[s].get("confirmed") is True for s in ("home","away"))
def lineup_updates(calendar,old,limit,get,now):
    matches=dict(old.get("matches",{})); calls=0
    candidates=[]
    for g in calendar["games"]:
        if g.get("status") not in ("not_started","live"): continue
        mins=(dt(g["kickoff"])-now).total_seconds()/60
        if -15<=mins<=90 and not confirmed(matches.get(g["id"],{})): candidates.append((abs(mins),g))
    for _,g in sorted(candidates,key=lambda x:x[0])[:limit]:
        calls+=1; mid=g["id"]
        try: payload=get("/v1/matches/"+mid+"/lineups").get("data")
        except HTTPError as e:
            if e.code!=404: raise
            continue
        if not isinstance(payload,dict): continue
        sides=dict(matches.get(mid,{}))
        for side in ("home","away"):
            a=payload.get(side)
            if not isinstance(a,dict): continue
            if sides.get(side,{}).get("confirmed") is True and a.get("confirmed") is not True: continue
            b={k:a.get(k) for k in ("formation","confirmed","lineup_type")}
            b["coach"]={"name":(a.get("coach") or {}).get("name")}
            for group in ("starters","subs"):
                b[group]=[{k:p.get(k) for k in ("player_id","name","shirt_number","is_captain","pitch_x","pitch_y","position_id")} for p in (a.get(group) or []) if isinstance(p,dict)]
            if b["starters"]: sides[side]=b
        if sides: matches[mid]=sides
    return (dict(old,matches=matches,updated_at=now.isoformat()),calls) if matches!=old.get("matches",{}) else None
def main():
    mode=sys.argv[1]
    if mode=="stats": limit=budget("YOUPI_PITCH_STATS_MAX",100)
    elif mode=="lineups": limit=budget("YOUPI_PITCH_LINEUPS_MAX",20) if os.getenv("YOUPI_PITCH_LINEUPS_PUBLISH")=="true" else 0
    else: raise ValueError("Invalid mode")
    if not limit:
        print("Skipped: no explicit request budget / publication authorization"); return
    from import_history import get
    now=datetime.now(timezone.utc); calendar=read("games.json")
    if mode=="stats":
        result=stat_updates(calendar,read("history.json"),read("team_stats.json"),limit,get,now)
        if result:
            h,t,calls=result;write("history.json",h);write("team_stats.json",t);print("Requests:",calls)
    else:
        result=lineup_updates(calendar,read("lineups.json"),limit,get,now)
        if result:
            d,calls=result;write("lineups.json",d);print("Requests:",calls)
if __name__=="__main__": main()
